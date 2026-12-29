import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../src/game.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const run = (g, n) => { for (let i = 0; i < n; i++) G.step(g); };
const goTo = (g, p) => { for (let i = 0; i < 400 && !g.over; i++) { g.aim = { x: p.x, y: p.y }; const n = g.photos; G.step(g); if (g.photos > n) return; } };

test('nothing happens until the first move', () => { const g = G.create(rng(1)); run(g, 600); assert.equal(g.t, 0); assert.equal(g.past.length, 0); });
test('a photo scores and brings back your exact path', () => {
  const g = G.create(rng(2)), from = { ...g.me }; goTo(g, g.photo);
  assert.equal(g.score, 1); assert.equal(g.past.length, 1);
  const p = g.past[0]; assert.ok(Math.hypot(p.x - from.x, p.y - from.y) < 6);
  assert.ok(Math.hypot(p.path.at(-1).x - g.me.x, p.path.at(-1).y - g.me.y) < 1);
});
test('a past you is harmless while appearing, then ends the run', () => {
  const g = G.create(rng(3)); goTo(g, g.photo); const p = g.past[0];
  g.me.x = p.x; g.me.y = p.y; G.letGo(g); run(g, 20); assert.equal(g.over, false);
  g.photo = { x: 1, y: 1, left: 99, of: 99 }; run(g, 600); assert.equal(g.over, true); assert.ok(g.events.some(e => e.type === 'over' && e.ago >= 1));
});
test('a missed photo never drops a copy on you', () => { for (const pre of [4, 40]) { const g = G.create(rng(4)); G.drag(g, pre, 0); while (!g.past.length) G.step(g); assert.ok(Math.hypot(g.past[0].x - g.me.x, g.past[0].y - g.me.y) > 90); } });
test('without a drag you stay exactly where you are', () => { const g = G.create(rng(7)); g.started = true; g.photo = { x: -900, y: -900, left: 999, of: 999 }; const x = g.me.x, y = g.me.y; run(g, 300); assert.equal(g.me.x, x); assert.equal(g.me.y, y); });
test('standing still is punished', () => { const g = G.create(rng(4)); G.drag(g, 5, 0); run(g, 60 * 40); assert.equal(g.over, true); assert.equal(g.score, 0); });
test('the camera freezes, and frozen copies smash for points', () => {
  const g = G.create(rng(5)); goTo(g, g.photo); const p = g.past[0]; p.wake = 0;
  g.camera = { x: g.me.x, y: g.me.y }; G.step(g); assert.ok(g.frozen > 0);
  const s = g.score; g.photo = { x: -500, y: -500, left: 99, of: 99 }; goTo(g, p); assert.equal(g.score, s + 1); assert.equal(g.past.length, 0); assert.equal(g.over, false);
});
test('you can never leave the arena', () => { const g = G.create(rng(6)); G.drag(g, 9999, -9999); run(g, 300); assert.ok(g.me.x <= G.W - G.EDGE + .01 && g.me.y >= G.TOP - .01); });

// A simple player with human-like delay, to check the difficulty curve.
export function bot(seed, delay, look) {
  const g = G.create(rng(seed)), r = rng(seed + 99); let k = 0, seen = [];
  while (!g.over && g.t < 600) {
    if (k++ % delay === 0) {
      seen = g.past.filter(p => p.wake < 0.3).map(p => ({ x: p.x, y: p.y, vx: p.x - (p.lx ?? p.x), vy: p.y - (p.ly ?? p.y) }));
      g.past.forEach(p => { p.lx = p.x; p.ly = p.y; });
      const goal = g.frozen && g.past.length ? g.past.reduce((a, b) => Math.hypot(a.x - g.me.x, a.y - g.me.y) < Math.hypot(b.x - g.me.x, b.y - g.me.y) ? a : b) : g.camera && g.past.length > 3 ? g.camera : g.photo;
      let best = null, bv = 1e9;
      for (let i = 0; i < 17; i++) {
        const a = i * Math.PI / 8, m = i === 16 ? 0 : 60, q = { x: Math.max(20, Math.min(320, g.me.x + Math.cos(a) * m)), y: Math.max(76, Math.min(490, g.me.y + Math.sin(a) * m)) };
        let v = Math.hypot(q.x - goal.x, q.y - goal.y) + r() * 25;
        if (!g.frozen) for (const s of seen) for (const f of [0, .5, 1]) { const e = Math.hypot(g.me.x + (q.x - g.me.x) * f - s.x - s.vx * f * 12 / delay, (g.me.y + (q.y - g.me.y) * f - s.y - s.vy * f * 12 / delay) * 0.55); if (e < look) v += (look - e) * 9; }
        if (v < bv) { bv = v; best = q; }
      }
      g.aim = best;
    }
    g.events.length = 0; G.step(g);
  }
  return g;
}
test('difficulty: new players last a bit, good ones much longer, nobody forever', () => {
  const many = (d, l) => { const a = Array.from({ length: 60 }, (_, i) => bot(i * 77 + 11, d, l)).sort((x, y) => x.score - y.score); return { low: a[6].score, mid: a[30].score, high: a[54].score, secs: Math.round(a[30].t), longest: Math.round(Math.max(...a.map(g => g.t))) }; };
  const slow = many(22, 34), ok = many(12, 42), fast = many(5, 50);
  console.log('slow', slow, 'ok', ok, 'fast', fast);
  assert.ok(slow.mid >= 4 && ok.mid > slow.mid && fast.mid > ok.mid && fast.longest < 600);
});
test('a photo never appears on top of the camera', () => { for (let s = 1; s < 80; s++) { const g = G.create(rng(s * 31)); g.photos = 2; goTo(g, g.photo); assert.ok(g.camera); assert.ok(Math.hypot(g.camera.x - g.photo.x, g.camera.y - g.photo.y) >= 75); } });
test('a photo at body height is collected, and one out of reach is not', () => { for (const [dy, n] of [[-60, 1], [-95, 0], [25, 1]]) { const g = G.create(rng(9)); g.started = true; g.photo = { x: g.me.x, y: g.me.y + dy, left: 9, of: 9 }; G.step(g); assert.equal(g.photos, n); } });
test('after a pause the copies wait for your first move', () => { const g = G.create(rng(8)); goTo(g, g.photo); run(g, 90); G.rest(g); const t = g.t, x = g.past[0].x; run(g, 300); assert.equal(g.t, t); assert.equal(g.past[0].x, x); G.drag(g, 9, 0); run(g, 5); assert.ok(g.t > t); });
test('the next camera only starts charging once the copies are awake again', () => { const g = G.create(rng(12)); g.started = true; g.camera = { x: g.me.x, y: g.me.y }; G.step(g); assert.ok(g.frozen > 0); g.photos += 20; g.past = []; const n = g.photos; while (g.frozen) { g.photo = { x: -900, y: -900, left: 9, of: 9 }; G.step(g); } assert.equal(g.camera, null); assert.equal(g.nextCamera, n + g.cameraGap); });
const beside = (dx, dy, wake = 0, grace = 0) => { const g = G.create(rng(3)); g.started = true; g.photo = { x: -900, y: -900, left: 999, of: 999 }; const x = g.me.x + dx, y = g.me.y + dy; g.past = [{ path: [{ x, y }, { x, y }], at: 0, way: 1, x, y, dir: 0, run: 0, wake, grace, born: 0, n: 1 }]; return g; };
test('bodies that clearly overlap bump, whichever side they come from', () => {
  for (const [dx, dy, out] of [[0, 0, 1], [18, 0, 1], [-18, 0, 1], [0, 34, 1], [0, -34, 1], [12, 28, 1], [30, 0, 0], [0, 50, 0], [0, -50, 0], [20, 30, 0]]) { const g = beside(dx, dy); G.step(g); assert.equal(g.over, !!out, `${dx},${dy}`); }
});
test('you can never run through a copy, from any direction or speed', () => { for (const v of [1, 4, 9, 170]) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, g = beside(0, 0), c = { ...g.past[0] }; g.me.x += Math.cos(a) * 100; g.me.y += Math.sin(a) * 100; for (let k = 0; k < 250 && !g.over; k++) { g.aim = { x: g.me.x - Math.cos(a) * v, y: g.me.y - Math.sin(a) * v }; G.step(g); } assert.ok(g.over, `speed ${v} angle ${i}`); } });
test('a copy that appears on you warns first, but not for long', () => { const g = beside(0, 0, 1, 0.6); let n = 0; while (!g.over) { G.step(g); n++; } assert.ok(n / 60 > 1.4 && n / 60 < 1.8, String(n / 60)); });
