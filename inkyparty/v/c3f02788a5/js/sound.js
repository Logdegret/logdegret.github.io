// Sound effects. A recording in the audio folder is used if there is one; otherwise the sound is made here in code.
let ac, out, nz, master; const ready = [], samples = new Map(), lastPlay = new Map();
export const saved = (k, d) => { let v = d; try { const s = parseFloat(localStorage.getItem('cast-' + k)); if (s >= 0 && s <= 1) v = s } catch {} return { get value() { return v }, set value(x) { v = Math.min(1, Math.max(0, x)); try { localStorage.setItem('cast-' + k, v) } catch {} } } };
const vol = saved('sound', .75); export const volume = { get: () => vol.value, set(v) { vol.value = v; if (master) master.gain.setTargetAtTime(v ** 1.6, ac.currentTime, .03) } };
// audio/list.json names every file: { "splash": ["audio/splash.wav", "audio/splash-2.wav"], ... }
export const files = fetch(new URL('audio/list.json', document.baseURI)).then(r => r.ok ? r.json() : {}).catch(() => ({}));
export const onAudio = f => ac ? f(ac) : ready.push(f);
// what a recording may be called, and the longest it may play in seconds
const MAX = { tick: 1, go: 2, join: 2, good: 2, bad: 2, fanfare: 6, clap: 4, cheer: 5, hit: 1.2, bounce: 1, whoosh: 1, pop: 1.5, puff: 1, thud: 1.5, clink: 1.2, click: .6, splash: 2.5, bigsplash: 4, skid: 1.5, pins: 3.5, gutter: 2, putt: 1, cup: 1.8, chop: .6, sizzle: 1.5, bell: 2, snap: 1, engine: 999 };
async function loadSamples() {
  const all = await files; for (const k in MAX) for (const url of all[k] || []) fetch(url).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer() }).then(b => ac.decodeAudioData(b)).then(b => {
    // skip the silence before the sound and even out the loudness
    const d = b.getChannelData(0); let top = 0; for (let i = 0; i < d.length; i++) top = Math.max(top, Math.abs(d[i])); if (top < .001) return; let i = 0; while (Math.abs(d[i]) < top * .06) i++;
    if (!samples.has(k)) samples.set(k, []); samples.get(k).push({ b: k === 'engine' ? seamless(b) : b, from: k === 'engine' ? 0 : Math.max(0, i / b.sampleRate - .004), gain: .8 / top });
  }).catch(e => console.warn('This sound did not load:', url, e));
}
// blends the end of a recording into its start, so it can repeat without a click
function seamless(b) { const n = Math.min(Math.floor(b.sampleRate * .25), b.length >> 2), o = ac.createBuffer(b.numberOfChannels, b.length - n, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) { const a = b.getChannelData(c), d = o.getChannelData(c); d.set(a.subarray(0, d.length)); for (let i = 0; i < n; i++) { const u = i / n; d[i] = a[i] * Math.sqrt(u) + a[d.length + i] * Math.sqrt(1 - u) } } return o }
// plays a recording and says whether there is one. gap: seconds before it may start again
export function play(k, v = 1, rate = 1, gap = .03) {
  const l = samples.get(k); if (!l?.length) return false; if (!live()) return true; const t = ac.currentTime; if (t - (lastPlay.get(k) ?? -9) < gap) return true; lastPlay.set(k, t);
  const o = l[Math.floor(Math.random() * l.length)], s = ac.createBufferSource(), g = ac.createGain(), len = Math.min(MAX[k], o.b.duration - o.from); s.buffer = o.b; s.playbackRate.value = rate * (.96 + Math.random() * .08); g.gain.value = v * o.gain;
  if (len === MAX[k]) { g.gain.setValueAtTime(v * o.gain, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len) } s.connect(g).connect(out); s.start(t, o.from); s.stop(t + len + .02); return true;
} const live = () => ac && ac.state === 'running';
export const audio = () => live() ? { ac, out } : null;   // for games that schedule their own sound
// Browsers keep sound off until the first click or key press. Everything is made ready before that, so it starts at once.
export const blocked = () => !!ac && ac.state !== 'running';
export function unlock() { if (!ac) { try { ac = new AudioContext() } catch { return } ac.onstatechange = () => dispatchEvent(new Event('cast-sound')); out = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .6; master = ac.createGain(); master.gain.value = vol.value ** 1.6; out.connect(g).connect(master).connect(ac.destination); loadSamples(); ready.splice(0).forEach(f => f(ac)); nz = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } if (ac.state === 'suspended') ac.resume().catch(() => {}) }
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
// a recording takes the place of the made sound of the same name; the number is its loudness
const LOUD = { tick: () => .4, go: () => .7, join: () => .6, good: () => .6, bad: () => .6, win: () => .8, clap: n => .5 + Math.min(.3, (n ?? 1) * .15), hit: p => .55 + (p ?? .5) * .45, bounce: () => .5, whoosh: () => .45, pop: () => 1, puff: () => .4, thud: v => .3 + (v ?? .5), clink: v => .25 + (v ?? .3), click: () => .4, splash: () => .6, skid: v => v * 4 };
for (const k in LOUD) { const made = snd[k]; snd[k] = v => { if (k === 'clap' && v >= 1) play('cheer', .5, 1, 2); if (!play(k === 'win' ? 'fanfare' : k, LOUD[k](v), 1, k === 'clap' ? 1 : k === 'skid' ? .3 : .03)) made(v) } }
export function engine() {   // one car's motor: call set(revs 0..1, volume)
  if (!live()) return { set() {}, stop() {} };
  const rec = samples.get('engine')?.[0]; if (rec) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = rec.b; s.loop = true; g.gain.value = 0; s.connect(g).connect(out); s.start(0, Math.random() * rec.b.duration); return { set(r, v) { const t = ac.currentTime; s.playbackRate.setTargetAtTime(.75 + r * 1.35, t, .08); g.gain.setTargetAtTime(v * rec.gain * 1.6, t, .08) }, stop() { g.gain.setTargetAtTime(0, ac.currentTime, .1); s.stop(ac.currentTime + .5) } } }
  const a = ac.createOscillator(), b = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g).connect(out); a.start(); b.start();
  return { set(r, v) { const t = ac.currentTime; a.frequency.setTargetAtTime(48 + r * 165, t, .06); b.frequency.setTargetAtTime((48 + r * 165) / 2.01, t, .06); f.frequency.setTargetAtTime(260 + r * 1500, t, .08); g.gain.setTargetAtTime(v, t, .08) }, stop() { g.gain.setTargetAtTime(0, ac.currentTime, .1); a.stop(ac.currentTime + .5); b.stop(ac.currentTime + .5) } };
}
