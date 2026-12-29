// Turns a Bitmoji GLB into flat sprite sheets: 8 directions x 8 running frames, plus one big portrait.
// Every Bitmoji shares the same skeleton, so one hand-made run cycle fits them all.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const CELL_W = 136, CELL_H = 168, FRAMES = 8, IDLE = 8, COLS = 9, DIRS = 8, HERO_W = 420, HERO_H = 620;

const X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);

function makeRig(scene) {
  const bones = {}, rest = new Map();
  scene.traverse(o => { if (o.name) bones[o.name] ??= o; rest.set(o, [o.quaternion.clone(), o.position.clone(), o.scale.clone()]); });
  const q = new T.Quaternion(), p = new T.Quaternion();
  return {
    bones,
    reset() { for (const [o, [r, t, s]] of rest) { o.quaternion.copy(r); o.position.copy(t); o.scale.copy(s); } scene.updateMatrixWorld(true); },
    // Turn a joint around an axis of the character, whatever way the joint itself points.
    turn(name, axis, angle) {
      const b = bones[name]; if (!b) return;
      b.parent.getWorldQuaternion(p);
      q.setFromAxisAngle(axis, angle);
      b.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p));
      b.updateMatrixWorld(true);
    },
  };
}

// A bigger head keeps the face readable when the runner is thumb-sized.
const bigHead = (rig, k) => { rig.bones.C_head_bind_JNT?.scale.multiplyScalar(k); };

function runPose(rig, phase) {
  rig.reset(); bigHead(rig, 1.9);
  const s = Math.sin(phase), c = Math.cos(phase), up = v => Math.max(0, v);
  rig.turn('C_spine0001_bind_JNT', X, 0.16);
  rig.turn('L_armUpper0001_bind_JNT', Z, -1.12); rig.turn('R_armUpper0001_bind_JNT', Z, 1.12);
  rig.turn('L_armUpper0001_bind_JNT', X, s * 0.95); rig.turn('R_armUpper0001_bind_JNT', X, -s * 0.95);
  rig.turn('L_armLower0001_bind_JNT', X, -1.25); rig.turn('R_armLower0001_bind_JNT', X, -1.25);
  rig.turn('L_legUpper0001_bind_JNT', X, -s * 0.85 - 0.12); rig.turn('R_legUpper0001_bind_JNT', X, s * 0.85 - 0.12);
  rig.turn('L_legLower0001_bind_JNT', X, 0.25 + up(c) * 1.25); rig.turn('R_legLower0001_bind_JNT', X, 0.25 + up(-c) * 1.25);
  if (rig.bones.ROOT) rig.bones.ROOT.position.y += Math.abs(c) * 0.045;
}

function idlePose(rig) {
  rig.reset(); bigHead(rig, 1.9);
  rig.turn('L_armUpper0001_bind_JNT', Z, -1.05); rig.turn('R_armUpper0001_bind_JNT', Z, 1.05);
  rig.turn('L_armLower0001_bind_JNT', X, -0.35); rig.turn('R_armLower0001_bind_JNT', X, -0.35);
  rig.turn('L_legUpper0001_bind_JNT', Z, 0.09); rig.turn('R_legUpper0001_bind_JNT', Z, -0.09);
}

function heroPose(rig) {
  rig.reset(); bigHead(rig, 1.3);
  rig.turn('L_armUpper0001_bind_JNT', Z, 0.75); rig.turn('L_armLower0001_bind_JNT', Z, 0.75);
  rig.turn('R_armUpper0001_bind_JNT', Z, 1.05); rig.turn('R_armLower0001_bind_JNT', Z, -1.0);
  rig.turn('L_legUpper0001_bind_JNT', Z, 0.12); rig.turn('R_legUpper0001_bind_JNT', Z, -0.12);
  rig.turn('C_head_bind_JNT', Z, -0.12);
}

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export async function bake(glb, pause = () => new Promise(r => setTimeout(r))) {
  const gltf = await new GLTFLoader().parseAsync(glb, '');
  const el = canvas(CELL_W, CELL_H);
  const gl = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true, preserveDrawingBuffer: true });
  try {
    gl.setClearColor(0, 0);
    const scene = new T.Scene(), turntable = new T.Group();
    turntable.add(gltf.scene); scene.add(turntable);
    gltf.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; for (const m of [].concat(o.material)) { m.metalness = 0; m.metalnessMap = null; } } });
    scene.add(new T.HemisphereLight(0xffffff, 0xffc9b0, 2.3));
    const sun = new T.DirectionalLight(0xffffff, 1.9); sun.position.set(-1.5, 3, 2.5); scene.add(sun);
    const rig = makeRig(gltf.scene); rig.reset();
    const tall = new T.Box3().setFromObject(gltf.scene).max.y || 1.4;

    const cam = new T.OrthographicCamera(); const aim = new T.Vector3(0, tall * 0.6, 0);
    const frame = (h, aspect, pitch) => {
      cam.top = h / 2; cam.bottom = -h / 2; cam.right = h * aspect / 2; cam.left = -cam.right; cam.near = 0.1; cam.far = 20;
      cam.position.set(0, aim.y + Math.sin(pitch) * 6, Math.cos(pitch) * 6); cam.lookAt(aim); cam.updateProjectionMatrix();
    };

    const sheet = canvas(CELL_W * COLS, CELL_H * DIRS), g = sheet.getContext('2d');
    gl.setSize(CELL_W, CELL_H, false); frame(tall * 1.36, CELL_W / CELL_H, 0.42);
    for (let f = 0; f < COLS; f++) {
      turntable.rotation.set(0, 0, 0); if (f === IDLE) idlePose(rig); else runPose(rig, f / FRAMES * Math.PI * 2);
      for (let d = 0; d < DIRS; d++) {
        // direction 0 runs right, then clockwise on screen: 2 is towards the viewer
        turntable.rotation.y = Math.PI / 2 - d * Math.PI / 4;
        gl.render(scene, cam);
        g.drawImage(el, f * CELL_W, d * CELL_H);
      }
      await pause();
    }

    const hero = canvas(HERO_W, HERO_H);
    turntable.rotation.set(0, 0, 0); heroPose(rig); turntable.rotation.y = -0.18;
    gl.setSize(HERO_W, HERO_H, false); frame(tall * 1.3, HERO_W / HERO_H, 0.06); gl.render(scene, cam);
    hero.getContext('2d').drawImage(el, 0, 0);
    return { sheet, hero };
  } finally { gl.dispose(); gl.forceContextLoss(); }
}
