// Every sound is made here in code, so there are no audio files to load.
let ac, out, nz; const live = () => ac && ac.state === 'running';
export const audio = () => live() ? { ac, out } : null;   // for games that schedule their own sound
export function unlock() { if (!ac) { try { ac = new AudioContext() } catch { return } out = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .6; out.connect(g).connect(ac.destination); nz = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } if (ac.state === 'suspended') ac.resume().catch(() => {}) }
export function noise(dur, vol, type, f0, f1 = f0, q = 1, at = 0, attack = .002) {
  if (!live()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nz; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .05);
}
export function tone(f, dur, vol, type = 'sine', at = 0, f1 = f) { if (!live()) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05) }
export const snd = {
  tick: () => tone(1100, .05, .12), go: () => { tone(880, .5, .2, 'triangle'); tone(1320, .5, .1) }, join: () => { tone(523, .18, .16, 'triangle'); tone(784, .3, .16, 'triangle', .1) },
  good: () => [659, 880].forEach((f, i) => tone(f, .35, .16, 'triangle', i * .09)), bad: () => tone(200, .3, .18, 'triangle', 0, 130),
  win: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, .6, .16, 'triangle', i * .12); tone(f / 2, .6, .08, 'sine', i * .12) }),
  clap: (n = 1) => { for (let i = 0; i < 70 * n; i++) noise(.03, .05 + Math.random() * .06, 'bandpass', 900 + Math.random() * 1400, 900, 1.2, Math.random() * (1 + n) * (.3 + Math.random() * .7)) },
  hit: (p = .5) => { noise(.05, .5 + p * .4, 'bandpass', 900 + p * 500, 500, 1.5); tone(330 + p * 120, .09, .5, 'triangle', 0, 170) }, bounce: () => { noise(.04, .2, 'lowpass', 700, 300); tone(170, .07, .3, 'sine', 0, 95) }, whoosh: () => noise(.22, .16, 'bandpass', 500, 1600, 1.2, 0, .08),
  pop: () => { noise(.09, 1, 'highpass', 700, 300); noise(.25, .5, 'lowpass', 1800, 200) }, puff: () => noise(.13, .1, 'bandpass', 1400, 2200, .8, 0, .04), thud: (v = .5) => { noise(.16, v, 'lowpass', 420, 90); tone(75, .16, v, 'sine', 0, 40) }, clink: (v = .3) => { tone(2300 + Math.random() * 900, .11, v * .5); tone(4100 + Math.random() * 900, .07, v * .3) }, click: () => noise(.02, .3, 'highpass', 2500), splash: () => noise(.3, .2, 'bandpass', 900, 400, .7, 0, .03),
  skid: v => noise(.12, v, 'bandpass', 1500, 1200, 3, 0, .03),
};
export function engine() {   // one car's motor: call set(revs 0..1, volume)
  if (!live()) return { set() {}, stop() {} }; const a = ac.createOscillator(), b = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g).connect(out); a.start(); b.start();
  return { set(r, v) { const t = ac.currentTime; a.frequency.setTargetAtTime(48 + r * 165, t, .06); b.frequency.setTargetAtTime((48 + r * 165) / 2.01, t, .06); f.frequency.setTargetAtTime(260 + r * 1500, t, .08); g.gain.setTargetAtTime(v, t, .08) }, stop() { g.gain.setTargetAtTime(0, ac.currentTime, .1); a.stop(ac.currentTime + .5); b.stop(ac.currentTime + .5) } };
}
