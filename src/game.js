// The rules of Déjà You. No drawing and no browser calls, so it can be tested on its own.
// Runs in fixed steps, so a 60 Hz and a 120 Hz phone play the same game.
export const W = 340, H = 510, STEP = 1 / 60;
export const EDGE = 20, TOP = 76, SPEED = 800, LEAD = 170, PACE = 3, HIT_X = 22, HIT_Y = 40, GRAB = 32, REACH = 46, WAKE = 1.0;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// How close two standing bodies are: below 1 they clearly overlap on screen. Bodies are taller than wide,
// so someone right above or below you touches you from further away than someone beside you.
export const gap = (a, b) => Math.hypot((a.x - b.x) / HIT_X, (a.y - b.y) / HIT_Y);
// Things on the floor count as touched by any part of your body, not only your feet.
const touches = (me, p) => Math.hypot(p.x - me.x, p.y - clamp(p.y, me.y - REACH, me.y)) < GRAB;
export const photoTime = n => Math.max(3.4, 7.5 - n * 0.12);
export const pastSpeed = n => Math.min(320, 160 + n * 3);      // copies walk your path at their own steady speed
export const freezeTime = n => Math.max(1.6, 2.9 - n * 0.03);

export function create(random = Math.random) {
  const g = {
    t: 0, score: 0, photos: 0, smashed: 0, over: false, killer: null, frozen: 0, frozenFor: 1,
    me: { x: W / 2, y: H * 0.62, dir: 2, run: 0, moving: false }, aim: { x: W / 2, y: H * 0.62 },
    path: [], past: [], photo: null, camera: null, nextCamera: 3, cameraGap: 3, events: [], started: false, closeAt: -9,
  };
  g.path.push({ x: g.me.x, y: g.me.y });
  g.photo = placePhoto(g, random, { x: W / 2, y: H * 0.26 });
  g.random = random;
  return g;
}

function spot(g, random, far) {
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < 24; i++) {
    const p = { x: EDGE + 14 + random() * (W - 2 * EDGE - 28), y: TOP + 6 + random() * (H - TOP - EDGE - 20) };
    const room = Math.min(120, ...g.past.map(o => dist(o, p))) - (g.camera && dist(g.camera, p) < 75 ? 999 : 0);
    const score = Math.min(far, dist(p, g.me)) * 2 + room;
    if (score > bestScore) { best = p; bestScore = score; }
  }
  return best;
}
const placePhoto = (g, random, at) => ({ ...(at || spot(g, random, 170)), left: photoTime(g.photos), of: photoTime(g.photos) });

// Drag: moves the point you are running towards.
export function drag(g, dx, dy) {
  g.aim.x = clamp(g.aim.x + dx, EDGE, W - EDGE);
  g.aim.y = clamp(g.aim.y + dy, TOP, H - EDGE);
  const d = dist(g.aim, g.me);                 // even a wild flick stays close enough to control
  if (d > LEAD) { g.aim.x = g.me.x + (g.aim.x - g.me.x) * LEAD / d; g.aim.y = g.me.y + (g.aim.y - g.me.y) * LEAD / d; }
}
// After a pause, everything waits for your next move.
export function rest(g) { letGo(g); g.started = false; }
export function letGo(g) { g.aim.x = g.me.x; g.aim.y = g.me.y; }

const face = (o, dx, dy) => { if (dx || dy) o.dir = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8; };

// Same route, evenly spaced points, so a copy never jerks or races.
function even(path) {
  const out = [path[0]]; let from = path[0], need = PACE;
  for (const to of path.slice(1)) {
    let d = dist(from, to);
    while (d >= need) { from = { x: from.x + (to.x - from.x) * need / d, y: from.y + (to.y - from.y) * need / d }; out.push(from); d = dist(from, to); need = PACE; }
    need -= d; from = to;
  }
  out.push(path.at(-1)); return out;
}

function addPast(g, missed) {
  let path = g.path;
  // Dawdling: the copy steps out of the missed photo and walks to you, never out of thin air on top of you.
  if (missed && dist(path[0], g.me) < 110) path = [{ x: missed.x, y: missed.y }, { x: g.me.x, y: g.me.y }];
  if (path.length < 2) path = [path[0], { x: g.me.x, y: g.me.y }];
  path = even(path);
  g.past.push({ path, at: 0, way: 1, x: path[0].x, y: path[0].y, dir: g.me.dir, run: 0, wake: WAKE, grace: 0.6, born: g.t, n: g.photos });
  g.path = [{ x: g.me.x, y: g.me.y }];
}

export function step(g) {
  if (g.over) return;
  const { me, aim } = g;
  const dx = aim.x - me.x, dy = aim.y - me.y, d = Math.hypot(dx, dy), go = Math.min(d, SPEED * STEP);
  me.moving = d > 0.4;
  if (me.moving) {
    me.x += dx / d * go; me.y += dy / d * go; me.run += go;
    if (d > 2) face(me, dx, dy);
    g.started = true;
    g.path.push({ x: me.x, y: me.y });
  }
  if (!g.started) return;          // the clock waits for the first move
  g.t += STEP;

  if (g.frozen > 0) { g.frozen -= STEP; if (g.frozen <= 0) { g.frozen = 0; g.nextCamera = g.photos + g.cameraGap; g.events.push({ type: 'thaw' }); for (const p of g.past) p.wake = Math.max(p.wake, 0.45); } }

  for (const p of g.past) {
    if (g.frozen) continue;
    if (p.wake > 0) {
      if (p.wake <= STEP && p.grace > 0 && gap(p, me) < 1.15) p.grace -= STEP; else p.wake -= STEP;   // room to step away first
      continue;
    }
    p.at += p.way * pastSpeed(g.photos) * STEP / PACE;
    const end = p.path.length - 1;
    if (p.at >= end) { p.at = end; p.way = -1; } else if (p.at <= 0) { p.at = 0; p.way = 1; }
    const i = Math.floor(p.at), f = p.at - i, a = p.path[i], b = p.path[Math.min(end, i + 1)];
    const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
    const mx = x - p.x, my = y - p.y; p.run += Math.hypot(mx, my);
    if (Math.hypot(mx, my) > 0.1) face(p, mx, my);
    p.x = x; p.y = y;
  }

  if (g.frozen) {
    g.past = g.past.filter(p => {
      if (gap(p, me) > 1.8) return true;
      g.score++; g.smashed++; g.events.push({ type: 'smash', x: p.x, y: p.y }); return false;
    });
  } else {
    const hit = g.past.find(p => p.wake <= 0 && gap(p, me) < 1);
    const near = g.past.find(p => p.wake <= 0 && gap(p, me) < 1.35);
    if (!hit && near && g.t - g.closeAt > 2.5) { g.closeAt = g.t; g.events.push({ type: 'close', x: me.x, y: me.y }); }
    if (hit) { g.over = true; g.killer = hit; g.events.push({ type: 'over', x: (hit.x + me.x) / 2, y: (hit.y + me.y) / 2, ago: Math.max(1, Math.round(g.t - hit.born)) }); return; }
  }

  if (g.camera && touches(me, g.camera)) {
    g.camera = null; g.cameraGap = Math.min(8, 5 + Math.floor(g.photos / 15)); g.nextCamera = Infinity; g.frozen = g.frozenFor = freezeTime(g.photos);
    g.events.push({ type: 'flash', x: me.x, y: me.y });
  }

  const ph = g.photo;
  if (touches(me, ph)) {
    g.score++; g.photos++;
    g.events.push({ type: 'photo', x: ph.x, y: ph.y });
    addPast(g);
    if (g.photos >= g.nextCamera && !g.camera) { g.camera = spot(g, g.random, 120); g.events.push({ type: 'camera' }); }
    g.photo = placePhoto(g, g.random);
  } else if (!g.frozen && (ph.left -= STEP) <= 0) {
    g.events.push({ type: 'missed', x: ph.x, y: ph.y });
    addPast(g, ph);
    g.photo = placePhoto(g, g.random);
  }
}
