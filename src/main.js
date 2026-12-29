import * as G from './game.js';
import * as Snap from './snap.js';
import * as Sound from './sound.js';
import { bake, CELL_W, CELL_H, FRAMES, IDLE, DIRS } from './avatar.js';

const INK = '#2b1326', BLUE = '#2f47e8', TABLE = '#ff5d4b', PAPER = '#fffaf0', FLOOR = '#ffd79a', SUN = '#ffc21a';
const $ = id => document.getElementById(id), cv = $('stage'), c = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = '"Bagel Fat One", system-ui, sans-serif';

let loadingMe = null, mine = false, mode = "title", g = G.create(), data = { top: [], mute: false }, faces = [], art = null;
let view = { s: 1, x: 0, y: 0, w: 0, h: 0, strip: 70, rim: 12 };
let mix = 1, rings = [], hop = [0, 0, 0], lean = 0, leanNow = 0, squash = 0, wasMoving = false, stillFor = 0, puffAt = 0, diedAt = 0, fliers = [], pop = 0, bits = [], words = [], glare = 0, shake = 0, cheer = 0, clock = 0, chain = 0, tip = '', tipLeft = 0, taught = new Set();

// ---------- pictures ----------
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function tinted(src, colour, amount) {
  const o = canvas(src.width, src.height), x = o.getContext('2d'); x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-atop'; x.globalAlpha = amount; x.fillStyle = colour; x.fillRect(0, 0, o.width, o.height); return o;
}
function sticker(src, r) {           // a white cut-out edge, so you always stand out from the copies
  const o = canvas(src.width, src.height), x = o.getContext('2d'), white = tinted(src, '#fff', 1);
  for (let i = 0; i < 12; i++) x.drawImage(white, Math.cos(i * Math.PI / 6) * r, Math.sin(i * Math.PI / 6) * r);
  x.drawImage(src, 0, 0); return o;
}
function dress({ sheet, hero }) {
  art = { me: sticker(sheet, 4), past: tinted(sheet, BLUE, 0.74), hero: sticker(hero, 6), heroPast: tinted(hero, BLUE, 0.8) };
}
const picture = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };

// ---------- layout ----------
function fit() {
  const w = innerWidth, h = innerHeight, r = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(w * r); cv.height = Math.round(h * r); c.setTransform(r, 0, 0, r, 0, 0);
  const pad = getComputedStyle($('safe')), above = parseFloat(pad.paddingTop), foot = parseFloat(pad.paddingBottom) + 12;
  const rim = 12, strip = 70, tight = h - above - foot - strip - rim - 58 < G.H * (w - 2 * rim - 14) / G.W;    // short phone: smaller friends, bigger arena
  const top = above + (tight ? 34 : 58), s = Math.min((w - 2 * rim - 14) / G.W, (h - top - foot - strip - rim) / G.H, 1.7);
  const fw = G.W * s, fh = G.H * s, spare = h - top - foot - fh - strip - rim;
  view = { s, tight, rim, strip, w, h, r, x: (w - fw) / 2, y: top + rim + spare * 0.4, fw, fh };
  const st = document.documentElement.style;
  st.setProperty('--x', view.x + 'px'); st.setProperty('--y', view.y + 'px'); st.setProperty('--w', fw + 'px'); st.setProperty('--h', fh + 'px'); st.setProperty('--strip', strip + 'px');
}

// ---------- drawing ----------
const round = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const text = (s, x, y, size, col, align = 'center') => { c.font = `${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); };

function table() {
  c.fillStyle = TABLE; c.fillRect(-20, -20, view.w + 40, view.h + 40);
  c.fillStyle = '#ea3f30'; c.globalAlpha = 0.42; const n = 46;       // checked tablecloth
  for (let y = 0; y < view.h + n; y += n * 2) c.fillRect(-20, y, view.w + 40, n);
  for (let x = view.w / 2 % (n * 2) - n * 2; x < view.w + n; x += n * 2) c.fillRect(x, -20, n, view.h + 40); c.globalAlpha = 1;
}
function crowdFaces() {
  faces.forEach((img, i) => {
    const gap = Math.min(58, view.fw / Math.max(1, faces.length)), size = Math.min(view.tight ? 40 : 62, gap * 1.3), x = view.x + view.fw / 2 + (i - (faces.length - 1) / 2) * gap;
    const hop = calm ? 0 : Math.abs(Math.sin(clock * (cheer > 0 ? 11 : 2.2) + i * 1.3)) * (cheer > 0 ? 13 : 3);
    c.drawImage(img, x - size / 2, view.y - view.rim - size * 0.8 - hop, size, size);
  });
}
function frame() {
  const { x, y, fw, fh, rim, strip } = view;
  c.fillStyle = 'rgba(80,10,20,.28)'; round(x - rim + 5, y - rim + 9, fw + 2 * rim, fh + rim + strip, 8); c.fill();
  c.fillStyle = PAPER; round(x - rim, y - rim, fw + 2 * rim, fh + rim + strip, 6); c.fill();
}
function room() {                        // the studio inside the photo, in arena units
  c.fillStyle = FLOOR; c.fillRect(0, 0, G.W, G.H);
  if (mode !== 'title' && mode !== 'over') { c.fillStyle = '#8fd0f5'; c.fillRect(0, 0, G.W, 58); c.fillStyle = PAPER; c.fillRect(0, 52, G.W, 7); }   // back wall: where the floor ends, so do you
  const mid = G.H * (mode === 'title' || mode === 'over' ? 0.5 : 0.56);
  c.fillStyle = '#ffe3b5'; c.beginPath(); c.ellipse(G.W / 2, mid, 152, 196, 0, 0, 7); c.fill();
  c.strokeStyle = '#ffcb80'; c.lineWidth = 3; c.beginPath(); c.ellipse(G.W / 2, mid, 126, 168, 0, 0, 7); c.stroke();
}
function runner(sheet, o, alpha = 1, frameNo = null) {
  const at = o.px == null || mode !== 'play' ? o : { x: o.px + (o.x - o.px) * mix, y: o.py + (o.y - o.py) * mix };
  const mineNow = o === g.me && frameNo === null, idle = o.moving === false;
  const f = frameNo ?? (idle ? IDLE : Math.floor(o.run / 14) % FRAMES), dir = idle && mineNow && stillFor > 0.5 ? 2 : o.dir % DIRS, h = 108, w = h * CELL_W / CELL_H;
  if (frameNo === null) { const mine = o === g.me; c.globalAlpha = (mine ? 1 : 0.5) * alpha; c.fillStyle = mine ? '#fff' : BLUE; c.beginPath(); c.ellipse(at.x, at.y + 9, mine ? 15 : 12, mine ? 11 : 9, 0, 0, 7); c.fill(); if (mine) { c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); } }
  c.globalAlpha = alpha; c.save(); c.translate(at.x, at.y + 12);
  if (mineNow && !calm) {                 // breathing, a ready hop, and a squash when you start or stop
    const b = idle ? Math.sin(clock * 5) * 0.022 : 0, ready = idle && !g.started && mode === 'play' ? Math.max(0, Math.sin(clock * 7)) * Math.max(0, Math.sin(clock * 1.75)) * 12 : 0, q = squash * Math.sin(squash * 9) * 0.16;
    c.translate(0, -ready); c.scale(1 - b + q, 1 + b - q);
  }
  c.drawImage(sheet, f * CELL_W, dir * CELL_H, CELL_W, CELL_H, -w / 2, -h * 0.905, w, h); c.restore(); c.globalAlpha = 1;
}
function instant(x, y, w, tilt, fill) {  // a small instant photo
  c.save(); c.translate(x, y); c.rotate(tilt);
  c.fillStyle = 'rgba(43,19,38,.2)'; round(-w / 2 + 2, -w * 0.6 + 3, w, w * 1.2, 3); c.fill();
  c.fillStyle = '#fff'; round(-w / 2, -w * 0.6, w, w * 1.2, 3); c.fill();
  c.fillStyle = fill; c.fillRect(-w * 0.4, -w * 0.5, w * 0.8, w * 0.78); c.restore();
}
function photoItem(p) {
  const k = Math.max(0, p.left / p.of), hurry = k < 0.35, bob = calm ? 0 : Math.sin(clock * 4) * 2;
  c.lineWidth = 5; c.strokeStyle = 'rgba(43,19,38,.13)'; c.beginPath(); c.arc(p.x, p.y, 25, 0, 7); c.stroke();
  c.strokeStyle = hurry ? '#e3262e' : INK; c.lineCap = 'round'; c.beginPath(); c.arc(p.x, p.y, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.stroke();
  instant(p.x, p.y + bob, 25, Math.sin(clock * 2) * 0.12, TABLE);
  c.fillStyle = SUN; c.beginPath(); c.arc(p.x, p.y + bob - 3, 5, 0, 7); c.fill();
}
function cameraItem(p) {
  const pop = 1 + (calm ? 0 : Math.sin(clock * 7) * 0.07);
  c.save(); c.translate(p.x, p.y); c.fillStyle = SUN; c.globalAlpha = 0.45;
  c.rotate(clock * 0.8); for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.beginPath(); c.moveTo(0, 0); c.lineTo(-6, -36); c.lineTo(6, -36); c.fill(); }
  c.rotate(-clock * 0.8); c.globalAlpha = 1; c.scale(pop, pop);
  c.fillStyle = INK; round(-22, -14, 44, 31, 7); c.fill(); round(-9, -20, 18, 10, 3); c.fill();
  c.fillStyle = SUN; c.fillRect(-22, -5, 44, 5); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 3, 11, 0, 7); c.fill();
  c.fillStyle = BLUE; c.beginPath(); c.arc(0, 3, 7.5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-3, 0, 2.3, 0, 7); c.fill(); c.fillRect(12, -11, 6, 4);
  c.restore();
}
function drawArena() {
  c.save(); c.beginPath(); c.rect(view.x, view.y, view.fw, view.fh); c.clip(); c.translate(view.x, view.y); c.scale(view.s, view.s);
  room();
  if (mode === 'title' || mode === 'over') {
    if (art) {
      const h = mode === 'over' ? 300 : 372, w = h * art.hero.width / art.hero.height, sway = calm ? 0 : Math.sin(clock * 1.6) * 4, y = G.H - h + 14;
      const big = (img, x, k, n, tilt) => {      // standing on its feet, so it can lean, hop and squash
        const j = calm ? 0 : hop[n], up = Math.sin(Math.min(1, (1 - j) * 1.6) * Math.PI) * (j > 0 ? 34 : 0), b = calm ? 0 : Math.sin(clock * 2.4 + n * 2) * 0.008;
        c.save(); c.translate(x, y + 12 + h - (n ? 38 : 0) - up); c.rotate(tilt + (j > 0 ? Math.sin(j * 18) * 0.07 * j : 0)); c.scale(k * (1 - b), k * (1 + b + (j > 0 ? Math.sin(j * 12) * 0.05 * j : 0))); c.drawImage(img, -w / 2, -h, w, h); c.restore();
      };
      c.globalAlpha = 0.92; big(art.heroPast, G.W / 2 - 92 - sway, 0.92, 1, leanNow * 0.05); big(art.heroPast, G.W / 2 + 94 + sway, 0.92, 2, leanNow * 0.05);
      c.globalAlpha = 1; big(art.hero, G.W / 2 + leanNow * 10, 1, 0, leanNow * 0.12);
    }
  } else if (art) {
    for (const p of g.past) if (p.wake > 0 && !g.frozen) {   // show where a new copy is about to walk
      c.globalAlpha = Math.min(1, p.wake) * 0.6; c.strokeStyle = BLUE; c.lineWidth = 4; c.lineCap = 'round'; c.setLineDash([1, 10]);
      c.beginPath(); p.path.forEach((q, i) => i ? c.lineTo(q.x, q.y + 10) : c.moveTo(q.x, q.y + 10)); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    }
    const everyone = [...g.past, g.me].sort((a, b) => a.y - b.y);       // whoever stands lower is in front
    for (const o of everyone) {
      if (o === g.me) { runner(art.me, g.me); continue; }
      if (g.frozen) {
        const late = g.frozen < 0.8 && !calm ? Math.sin(clock * 50) * 1.6 : 0;
        instant(o.x + late, o.y - 24, 66, ((o.n * 37) % 11 - 5) * 0.03, '#bfe6ff');
        c.save(); c.beginPath(); c.rect(o.x - 26.4 + late, o.y - 57, 52.8, 51.5); c.clip(); runner(art.past, { ...o, px: null, x: o.x + late, y: o.y + 14 }, 1, 2); c.restore();
      } else runner(art.past, o, p_alpha(o));
    }
    if (mode !== 'ending') photoItem(g.photo);    // never hidden behind a copy
    if (g.camera) cameraItem(g.camera);
    if (mode === 'ending' && g.killer) { c.strokeStyle = '#e3262e'; c.lineWidth = 6; c.beginPath(); c.ellipse((g.me.x + g.killer.x) / 2, (g.me.y + g.killer.y) / 2 - 30, 58, 72, 0, 0, 7); c.stroke(); }
  }
  for (const b of bits) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.globalAlpha = Math.min(1, b.left * 2.5); c.fillStyle = b.col; c.fillRect(-b.r, -b.r * 0.7, b.r * 2, b.r * 1.4); c.restore(); }
  if (glare > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(calm ? 0.35 : 0.9, glare)})`; c.fillRect(0, 0, G.W, G.H); }
  for (const w of words) { c.globalAlpha = Math.min(1, w.left * 2.5); c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.font = `${w.size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(w.s, w.x, w.y); text(w.s, w.x, w.y, w.size, w.col); c.globalAlpha = 1; }
  c.restore();
}
const p_alpha = o => o.wake > 0 ? 0.25 + 0.25 * Math.abs(Math.sin(clock * 12)) : 0.94;
function caption() {
  if (mode !== 'play' && mode !== 'ending') return;         // the buttons sit here on every other screen
  const y = view.y + view.fh + view.strip / 2 + 1, L = view.x + 4, R = view.x + view.fw - 4;
  const shown = String(g.score - fliers.length); c.font = `46px ${FONT}`; const wide = c.measureText(shown).width, from = L + wide + 18;
  c.save(); c.translate(L + wide / 2, y); c.scale(1 + pop * 0.35, 1 + pop * 0.35); text(shown, 0, 0, 46, pop > 0.05 ? BLUE : INK); c.restore();
  if (g.frozen) {
    const w = R - from; c.fillStyle = '#e8dccb'; round(from, y - 9, w, 18, 9); c.fill();
    c.fillStyle = BLUE; round(from, y - 9, Math.max(18, w * g.frozen / g.frozenFor), 18, 9); c.fill();
  } else if (tipLeft > 0 && mode === 'play') {
    let lines, size = 18;
    do { size--; c.font = `${size}px ${FONT}`; lines = [[]]; for (const word of tip.split(' ')) { const l = lines.at(-1); if (l.length && c.measureText([...l, word].join(' ')).width > R - from) lines.push([word]); else l.push(word); } } while (lines.length > 2 && size > 10);
    lines.forEach((l, i) => text(l.join(' '), R, y + (i - (lines.length - 1) / 2) * (size + 3), size, INK, 'right'));
  } else {
    const n = g.nextCamera - g.photos, all = g.cameraGap, size = 11;       // photos left until the next camera
    for (let i = 0; i < all; i++) { c.fillStyle = i < all - n || g.camera ? SUN : '#e8dccb'; round(R - (all - i) * (size + 6) + 6, y - size * 0.65, size, size * 1.3, 3); c.fill(); }
  }
}
function draw() {
  c.save();
  if (shake > 0 && !calm) c.translate((Math.random() - 0.5) * shake * 16, (Math.random() - 0.5) * shake * 16);
  table(); crowdFaces(); frame(); drawArena(); caption();
  for (const f of fliers) { const k = f.t * f.t * (3 - 2 * f.t), tx = view.x + 22, ty = view.y + view.fh + view.strip / 2; instant(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k - Math.sin(k * Math.PI) * 40, 27 * view.s * (1 - k * 0.35), k * 5, TABLE); }
  for (const r of rings) { c.globalAlpha = (1 - r.t) * 0.8; c.strokeStyle = '#fff'; c.lineWidth = 5 * (1 - r.t) + 1; c.beginPath(); c.arc(r.x, r.y, (14 + r.t * 40) * r.big, 0, 7); c.stroke(); c.globalAlpha = 1; }
  if (hold && mode === 'play') { c.globalAlpha = 0.5; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(hold.x, hold.y, 30, 0, 7); c.stroke(); c.globalAlpha = 0.18; c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1; }
  c.restore();
}

// ---------- moments ----------
const burst = (x, y, n, cols, v = 150) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = v * (0.4 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, a, spin: (Math.random() - 0.5) * 14, r: 2.5 + Math.random() * 3.5, col: cols[i % cols.length], left: 0.7 }); } };
const say = (s, x, y, col = INK, size = 22) => words.push({ s, x: Math.max(40, Math.min(G.W - 40, x)), y: Math.max(24, y), col, size, left: size > 30 ? 1.3 : 0.8 });
const teach = (id, s, secs = 4) => { if (!taught.has(id)) { taught.add(id); tip = s; tipLeft = secs; } };

function happen(e) {
  if (e.type === 'photo') { Sound.photo(g.photos); Snap.buzz('light'); fliers.push({ x: view.x + e.x * view.s, y: view.y + e.y * view.s, t: 0 }); burst(e.x, e.y, 8, ['#fff', SUN, TABLE]); cheer = 0.7; if (g.photos === 1) teach('copy', 'The blue one is you, a moment ago. Don’t touch!', 4.5); }
  if (e.type === 'missed') { Sound.missed(); say('Too slow!', e.x, e.y, '#c81c28'); teach('slow', 'Too slow! Missed photos chase you too', 3.5); }
  if (e.type === 'close') { say('Close!', e.x, e.y - 100, '#c81c28', 20); Snap.buzz('soft'); }
  if (e.type === 'camera') teach('camera', 'Grab the camera!', 5);
  if (e.type === 'flash') { Sound.flash(); Snap.buzz('heavy'); glare = 1; chain = 0; cheer = g.frozen; say('Smash them!', G.W / 2, 27, BLUE, 34); tipLeft = 0; }
  if (e.type === 'smash') { Sound.smash(chain++); Snap.buzz('medium'); pop = 1; burst(e.x, e.y - 15, 14, ['#fff', '#fff', BLUE, '#bfe6ff'], 210); say('+1', e.x, e.y - 74, BLUE, 26); shake = Math.max(shake, 0.25); }
  if (e.type === 'thaw') Sound.thaw();
  if (e.type === 'over') { Sound.over(); Snap.buzz('heavy'); shake = 1; glare = 0.5; words = []; say('Bump!', e.x, Math.max(44, e.y - 118), '#c81c28', 32); burst(e.x, e.y - 40, 24, ['#fff', BLUE, SUN, TABLE], 260); finish(e.ago); }
}

// ---------- screens ----------
// One bar of buttons, always in the same place. Snapchat brings its own close button and leaderboard panel.
const LABEL = { title: 'Play', over: 'Play again', pause: 'Keep going' };
function screen(name) {
  mode = name; for (const id of ['title', 'over', 'pause']) $(id).hidden = id !== name;
  $('bar').hidden = !LABEL[name]; $('go').textContent = LABEL[name] || ''; $('trophy').hidden = !Snap.hasBoard() || name === 'pause';
  const best = data.top[0]; $('tag').textContent = best ? `Your best is ${best}. Can you outrun yourself?` : 'Every photo brings back an old you. Don’t bump into yourself.';
}
async function play() {
  Sound.wake();
  if (loadingMe) { const b = $('go'), was = b.textContent; if (b.ariaBusy === 'true') return; b.ariaBusy = 'true'; b.textContent = 'Getting you ready'; await Promise.race([loadingMe, new Promise(r => setTimeout(r, 2500))]); b.textContent = was; b.ariaBusy = 'false'; if (mode !== 'title' && mode !== 'over') return; }
  rings = []; squash = 0; g = G.create(); fliers = []; pop = 0; bits = []; words = []; shake = glare = cheer = 0; hold = null; tipLeft = 0;
  screen('play'); $('live').textContent = ''; taught.delete('move'); teach('move', 'Drag your finger anywhere to run', 60);
}
function finish(ago) {
  const best = data.top[0] || 0, score = g.score;
  if (score > 0) { data.top = [...data.top, score].sort((a, b) => b - a).slice(0, 5); Snap.save(data); Snap.submit(score); }
  mode = 'ending'; hold = null; diedAt = performance.now();
  showOver = () => {
    if (mode !== 'ending') return;
    words = [];
    $('ago').textContent = `from ${ago} ${ago === 1 ? 'second' : 'seconds'} ago`;
    $('final').textContent = score; $('best').textContent = !Snap.isLoaded() || !(score || best) ? '' : score > best ? 'Your new best!' : `Your best is ${best}`;
    $('live').textContent = `Game over. Score ${score}.`; screen('over');
  };
  setTimeout(showOver, calm ? 300 : 800);
}
let showOver = () => {};
let opening = false;
async function board() {
  if (opening) return; opening = true; $('trophy').ariaBusy = 'true'; const here = mode;
  try { await Snap.showBoard(); } catch { if (mode === here) say('Scores are busy, try again', G.W / 2, 40, INK, 20); }
  opening = false; $('trophy').ariaBusy = 'false';
}
function mute(m) { data.mute = m; Sound.setMuted(m); $('sound').setAttribute('aria-pressed', String(!m)); $('waves').style.display = m ? 'none' : ''; $('cross').style.display = m ? '' : 'none'; }
const resume = () => { Sound.wake(); G.rest(g); tip = 'Drag to carry on'; tipLeft = 60; screen('play'); };
$('go').onclick = () => mode === 'pause' ? resume() : play();
$('trophy').onclick = board;
addEventListener('contextmenu', e => e.preventDefault());
for (const b of document.querySelectorAll('button')) {
  b.addEventListener('pointerdown', () => { b.classList.add('down'); Snap.buzz('light'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('down'));
  b.addEventListener('click', () => { Sound.wake(); Sound.click(); });
}
let touchedMute = false;
$('sound').onclick = () => { touchedMute = true; mute(!data.mute); Sound.wake(); Snap.save(data); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { Sound.sleep(); hold = null; fingers.clear(); G.letGo(g); if (mode === 'play') screen('pause'); } });

// ---------- touch and keys ----------
// You move exactly when your finger moves, from anywhere on the screen. Touching or tapping alone does nothing.
const fingers = new Map(); const keys = new Set(); let hold = null;
const arena = f => [(f.x - view.x) / view.s, (f.y - view.y) / view.s];
const ring = (x, y, big = 1) => rings.push({ x, y, t: 0, big });
const steered = () => { if (tip.startsWith('Drag')) tipLeft = Math.min(tipLeft, 1.2); };
cv.addEventListener('pointerdown', e => {
  const f = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now(), moved: false };
  fingers.set(f.id, f); try { cv.setPointerCapture(f.id); } catch { /* fine */ }
  if (mode === 'ending') { if (performance.now() - diedAt > 350) showOver(); return; }
  if (mode === 'title' || mode === 'over') { poke(f); return; }
  if (mode === 'play') { hold = f; ring(f.x, f.y, 0.6); }
});
cv.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  if (!f.moved && Math.hypot(e.clientX - f.sx, e.clientY - f.sy) < 7) return;
  if (!f.moved && f === hold && mode === 'play') { f.moved = true; G.letGo(g); }
  f.moved = true; f.x = e.clientX; f.y = e.clientY;
  if (mode === 'title' || mode === 'over') lean = Math.max(-1, Math.min(1, (f.x - view.w / 2) / (view.fw / 2)));
  if (f === hold && mode === 'play') { G.drag(g, dx / view.s * 1.2, dy / view.s * 1.2); steered(); }
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => {
  const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(f.id);
  if (mode === 'title' || mode === 'over') lean = 0;
  if (f === hold) {
    hold = [...fingers.values()].at(-1) ?? null;
  }
});
function poke(f) {                   // everyone on the title screen reacts
  Sound.wake(); Snap.buzz('light'); ring(f.x, f.y);
  const [x, y] = arena(f);
  if (y < -10) { cheer = 0.9; Sound.boing(4); return; }
  const who = y < G.H * 0.3 ? 3 : x < G.W * 0.3 ? 1 : x > G.W * 0.72 ? 2 : 0;
  if (who === 3) hop[0] = hop[1] = hop[2] = 1; else hop[who] = 1;
  Sound.boing(who); burst(x, y, 6, who === 0 ? ['#fff', SUN] : [BLUE, '#fff']);
}
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
addEventListener('keydown', e => { if (ARROWS[e.key] && mode === 'play') { keys.add(e.key); e.preventDefault(); } });
addEventListener('keyup', e => { if (keys.delete(e.key) && !keys.size) G.letGo(g); });
addEventListener('blur', () => { keys.clear(); G.letGo(g); });
addEventListener('resize', fit);

// ---------- the loop ----------
let last = 0, owed = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; clock += dt;
  if (mode === 'play') {
    owed += dt;
    while (owed >= G.STEP && mode === 'play') {
      owed -= G.STEP;
      if (keys.size) { let x = 0, y = 0; for (const k of keys) { x += ARROWS[k][0]; y += ARROWS[k][1]; } const n = Math.hypot(x, y); G.letGo(g); if (n) { G.drag(g, x / n * 9, y / n * 9); tipLeft = tip.startsWith('Drag') ? Math.min(tipLeft, 1.2) : tipLeft; } }
      for (const o of [g.me, ...g.past]) { o.px = o.x; o.py = o.y; }
      G.step(g);
      if (g.me.moving !== wasMoving) { wasMoving = g.me.moving; squash = 1; }
      stillFor = g.me.moving ? 0 : stillFor + G.STEP;
      if (g.me.moving && g.me.run - puffAt > 34) { puffAt = g.me.run; bits.push({ x: g.me.x, y: g.me.y + 12, vx: (Math.random() - 0.5) * 40, vy: -30, a: 0, spin: 3, r: 3.5, col: '#fff', left: 0.3 }); }
      if (g.me.run < puffAt) puffAt = 0;
      for (const e of g.events.splice(0)) happen(e);
    }
    tipLeft -= dt;
  } else owed = 0;
  leanNow += (lean - leanNow) * Math.min(1, dt * 10); hop = hop.map(h => Math.max(0, h - dt * 1.7)); squash = Math.max(0, squash - dt * 3.5);
  for (const r of rings) r.t += dt * 2.6; rings = rings.filter(r => r.t < 1);
  if (mode !== 'pause') {
    glare = Math.max(0, glare - dt * 3.4); shake = Math.max(0, shake - dt * 2.4); cheer -= dt; pop = Math.max(0, pop - dt * 4);
    for (const f of fliers) f.t += dt / 0.38; if (fliers.some(f => f.t >= 1)) { pop = 1; fliers = fliers.filter(f => f.t < 1); }
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 420 * dt; b.a += b.spin * dt; b.left -= dt; } bits = bits.filter(b => b.left > 0);
    for (const w of words) { if (w.size < 30) w.y -= 36 * dt; w.left -= dt; } words = words.filter(w => w.left > 0);
  }
  mix = Math.min(1, owed / G.STEP); draw();
}

// Play with the stand-in straight away; your own Bitmoji steps in as soon as it has loaded.
(async () => {
  fit(); mute(false); requestAnimationFrame(tick);
  document.fonts?.load?.(`20px ${FONT}`);
  try { const [sheet, hero] = await Promise.all([picture('./a/sheet.webp'), picture('./a/hero.webp')]); if (!art) dress({ sheet, hero }); } catch (e) { console.warn('stand-in missing', e); }
  let done; loadingMe = new Promise(r => { done = r; }); const finished = () => { loadingMe = null; done(); };
  setTimeout(() => { if (!mine) finished(); }, 6000);
  await Snap.start(); if (mode !== 'play') screen(mode);
  Snap.load(old => {                 // whenever it arrives, join it with runs played meanwhile
    const early = data.top; data.top = [...old.top, ...early].sort((a, b) => b - a).slice(0, 5);
    if (!touchedMute) mute(old.mute); if (early.length || touchedMute) Snap.save(data); if (mode === 'title') screen('title');
  });
  Snap.crowd(6, img => faces.push(img));
  const glb = await Snap.myBitmoji();
  if (glb) try {                     // heavy work and the costume change only happen between runs
    const between = async () => { do await new Promise(r => setTimeout(r)); while (mode === 'play' || mode === 'ending'); };
    await between(); const look = await bake(glb, between); await between(); dress(look); mine = true;
  } catch (e) { console.warn('using the stand-in', e.message); }
  finished();
})();
window.__dejaYou = { get g() { return g; }, get mode() { return mode; }, get mix() { return mix; }, get faces() { return faces.length; }, get mine() { return mine; } };
