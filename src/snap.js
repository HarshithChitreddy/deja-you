// Everything that talks to Snapchat. Outside Snapchat it falls back to this device.
// Any call may fail or never answer, so nothing here is allowed to hold up the game or another call.
import snapchat from '@snap/web-lens-api';
let ready = false, settled = false;
const has = (c, v) => ready && !snapchat.isStub && snapchat.isSupported(c, v);
const quiet = p => Promise.resolve(p).catch(() => null);
const wait = ms => new Promise(r => setTimeout(r, ms));
const limit = (p, ms) => Promise.race([p, wait(ms).then(() => { throw new Error('timeout'); })]);

export async function start() {
  try { await snapchat.init(); ready = true; } catch { /* plays fine without it */ }
  settled = true; if (owed) submit(owed);
}

export async function myBitmoji() {
  if (!has('bitmoji')) return null;
  for (let i = 0; i < 2; i++) {
    try {
      const { url } = await limit(snapchat.bitmoji.get3DAvatar(), 8000);
      return await limit(fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), 15000);
    } catch { /* try once more */ }
  }
  return null;
}

// Friends watch from the top edge of the photo. A short list is filled up with stock Bitmojis.
export async function crowd(count, add) {
  let list = [];
  if (has('bitmoji', 2)) list = (await quiet(limit(snapchat.bitmoji.getFriendAvatars({ count }), 6000)))?.avatars ?? [];
  if (list.length < count && has('bitmoji', 3)) list = list.concat((await quiet(limit(snapchat.bitmoji.getNpcAvatars({ count: count - list.length, seed: 'deja-you' }), 6000)))?.avatars ?? []);
  for (const a of list) quiet((async () => {
    const { url } = await snapchat.bitmoji.get2DAvatar({ avatar: a.avatar });
    const img = new Image(); img.src = url; await img.decode(); add(img);
  })());
}

// ---------- saved scores ----------
// Nothing is written until the old save has been read, so a bad connection can never wipe it.
const KEY = 'deja-you';
let known = false;
export const isLoaded = () => known;
const tidy = v => ({ top: Array.isArray(v?.top) ? v.top.filter(Number.isInteger).slice(0, 5) : [], mute: !!v?.mute });
export async function load(got) {
  if (!has('storage')) { let v = null; try { v = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode */ } known = true; return got(tidy(v)); }
  for (let i = 0; i < 5; i++) {
    const r = await quiet(limit(snapchat.storage.get(KEY), 8000));
    if (r && typeof r.found === 'boolean') { known = true; return got(tidy(r.found ? r.value : null)); }
    await wait(2000 * (i + 1));
  }
}
export function save(data) {
  if (!known) return;
  if (has('storage')) quiet(snapchat.storage.set(KEY, data));
  else try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode */ }
}

// ---------- leaderboard ----------
let sent = Promise.resolve(), owed = 0;
export const hasBoard = () => has('leaderboards');
export function submit(score) {
  if (score <= 0) return;
  if (!settled) { owed = Math.max(owed, score); return; }
  owed = 0; if (hasBoard()) sent = quiet(snapchat.leaderboards.submitScore({ score }));
}
export async function showBoard() { await quiet(limit(sent, 1500)); await limit(snapchat.leaderboards.show(), 3000); }
export const buzz = style => { if (has('haptics')) quiet(snapchat.haptics.impact(style)); };
