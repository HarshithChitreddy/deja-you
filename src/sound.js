let ac = null, out = null, muted = false;
export function wake() {
  try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); } if (ac.state !== 'running') ac.resume(); } catch { ac = null; }
}
export const setMuted = m => { muted = m; };
export const sleep = () => ac?.suspend?.();
function tone(f, at, len, type = 'triangle', vol = 0.3, to = f) {
  if (!ac || muted) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
function hiss(at, len, freq, vol) {
  if (!ac || muted) return; const n = Math.ceil(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(out); s.start(ac.currentTime + at);
}
const NOTES = [523, 587, 659, 784, 880, 1047];
export const photo = n => { hiss(0, 0.04, 3500, 0.7); hiss(0.07, 0.05, 2200, 0.6); tone(NOTES[(n - 1) % 6], 0.02, 0.22); };
export const click = () => { tone(660, 0, 0.07, 'triangle', 0.25, 880); hiss(0, 0.02, 3000, 0.3); };
export const boing = k => tone(260 + k * 70, 0, 0.24, 'sine', 0.35, 620 + k * 90);
export const flash = () => { tone(300, 0, 0.5, 'sine', 0.3, 2400); hiss(0, 0.35, 5000, 0.8); };
export const smash = k => { hiss(0, 0.14, 1400, 1.2); tone(NOTES[Math.min(5, k)] * 1.5, 0, 0.16, 'square', 0.1); };
export const thaw = () => tone(700, 0, 0.3, 'sine', 0.2, 260);
export const missed = () => tone(330, 0, 0.3, 'triangle', 0.25, 160);
export const over = () => { hiss(0, 0.3, 500, 1.6); tone(392, 0.08, 0.2, 'triangle', 0.3, 330); tone(294, 0.28, 0.5, 'triangle', 0.3, 147); };
