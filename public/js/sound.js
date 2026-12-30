// Small paper sounds made in the browser, so there are no audio files to load.
let on_ = true, ctx;
export const on = () => on_;
export const set = v => { on_ = v; };
function audio() { if (!on_) return null; try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } }
function rustle(when, len, freq, vol) {
  const a = audio(); if (!a) return;
  const n = Math.floor(a.sampleRate * len), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = vol;
  s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + when);
}
function note(freq, when, len) { const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + when; o.type = 'triangle'; o.frequency.value = freq; g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len); }
// a small tap you can feel, on phones that support it
const buzz = p => { try { navigator.vibrate?.(p); } catch { /* not allowed here */ } };
export const flick = () => { buzz(8); rustle(0, 0.09, 2600, 0.35); };
export const riffle = () => { for (let i = 0; i < 9; i++) rustle(i * 0.045, 0.05, 2000 + i * 120, 0.22); };
export const good = () => { note(523, 0, 0.5); note(784, 0.09, 0.6); };
export const no = () => { buzz([25, 40, 25]); note(185, 0, 0.3); };
