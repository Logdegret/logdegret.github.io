// Rhythm's songs, instruments, note charts and timing maths. Nothing here touches the page, so node can test it.
// Every song is original and every sound is calculated here.
export const SR = 44100;
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hz = m => 440 * 2 ** ((m - 69) / 12);
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ns = () => rand() * 2 - 1;

// ---------- small signal tools ----------
function biquad(x, type, f, q = .707) {
  const w = TAU * Math.min(f, SR * .45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al; let b0, b1, b2;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2 } else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2 } else { b0 = al; b1 = 0; b2 = -al }
  const a1 = -2 * c / a0, a2 = (1 - al) / a0; b0 /= a0; b1 /= a0; b2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y } return x;
}
const buf = s => new Float32Array(Math.ceil(s * SR)), fill = (s, f) => { const x = buf(s); for (let i = 0; i < x.length; i++) x[i] = f(i / SR, i); return x };
const norm = (x, p = .9) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= p / m; return x };
const fadeEnd = (x, s) => { const n = Math.min(x.length, Math.ceil(s * SR)); for (let i = 0; i < n; i++) { const k = i / n; x[x.length - 1 - i] *= k * k * (3 - 2 * k) } return x };
const mix = (...l) => { const o = new Float32Array(Math.max(...l.map(([x]) => x.length))); for (const [x, g, at = 0] of l) { const s = Math.round(at * SR); for (let i = 0; i < x.length && i + s < o.length; i++) o[i + s] += x[i] * g } return o };
const saw = (p, d) => { let v = 2 * p - 1; if (p < d) { const t = p / d; v -= t + t - t * t - 1 } else if (p > 1 - d) { const t = (p - 1) / d; v -= t * t + t + t + 1 } return v };   // band-limited
// a plucked string: a burst of noise going round a delay line that slowly loses its brightness
function string(f, dur, { t60 = 3, damp = .5, bright = .6, pick = .18 } = {}) {
  const x = buf(dur), D = SR / f - damp, L = Math.floor(D - .3), fr = D - L, c = (1 - fr) / (1 + fr), line = new Float32Array(L), g = 10 ** (-3 / (f * t60)); let lp = 0, m = 0;
  for (let i = 0; i < L; i++) { lp += (ns() - lp) * bright; line[i] = lp; m += lp } m /= L; const pk = Math.max(1, Math.round(L * pick)), src = line.slice(); for (let i = 0; i < L; i++) line[i] = src[i] - m - (src[(i + L - pk) % L] - m) * .8;
  let p = 0, last = 0, ax = 0, ay = 0; for (let i = 0; i < x.length; i++) { const v = line[p], s = g * ((1 - damp) * v + damp * last); last = v; const y = c * s + ax - c * ay; ax = s; ay = y; line[p] = y; p = (p + 1) % L; x[i] = v } return x;
}
// several slightly detuned sawtooths through a filter that opens and closes
function saws(f, dur, { voices = [-.06, .05], sub = 0, open = 3000, close = 900, sweep = 5, q = .8, a = .006, r = .06, vib = 0, drive = 1, sus = 1 }) {
  const x = buf(dur + r), ph = voices.map(() => rand()); let sp = 0, z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, bend = vib ? 1 + Math.sin(t * TAU * 5.3) * vib * clamp((t - .22) * 4, 0, 1) : 1; let v = 0;
    for (let k = 0; k < ph.length; k++) { const d = f * 2 ** (voices[k] / 12) * bend / SR; v += saw(ph[k], d); ph[k] += d; if (ph[k] >= 1) ph[k]-- } v /= Math.sqrt(ph.length);
    if (sub) { v += Math.sin(sp * TAU) * sub; sp += f / SR }
    const fc = close + (open - close) * Math.exp(-t * sweep), g = Math.tan(Math.PI * Math.min(fc, 16000) / SR), k = 1 / q, h = 1 / (1 + g * (g + k)), v3 = v - z2, b = h * (z1 + g * v3), l = z2 + g * b; z1 = 2 * b - z1; z2 = 2 * l - z2;
    x[i] = Math.tanh(l * drive) * Math.min(1, t / a) * (sus + (1 - sus) * Math.exp(-t * 4));
  } return fadeEnd(x, r);
}
const metal = (s, dec, lo) => biquad(fill(s, t => { let v = 0; for (const f of [3170, 4530, 5410, 6890, 8210, 9730]) v += Math.sin(t * f * TAU + Math.sin(t * f * 1.483 * TAU) * 1.6); return (v * .16 + ns() * .55) * Math.exp(-t * dec) * Math.min(1, t * 1500) }), 'hp', lo);

// ---------- instruments: [volume, left-right, echo of the hall, sound(note, seconds)] ----------
export const INST = {
  kick: [0.8, 0, .03, () => { let p = 0; return norm(fill(.42, t => { p += (46 + 120 * Math.exp(-t * 34)) / SR; return Math.tanh(1.7 * Math.sin(p * TAU) * Math.exp(-t * 7.5)) + ns() * .25 * Math.exp(-t * 320) })) }],
  softkick: [0.7, 0, .05, () => { let p = 0; return norm(fill(.34, t => { p += (52 + 60 * Math.exp(-t * 30)) / SR; return Math.sin(p * TAU) * Math.exp(-t * 10) * Math.min(1, t * 500) })) }],
  snare: [1, .05, .2, () => norm(mix([fill(.3, t => (Math.sin(t * 188 * TAU) + .6 * Math.sin(t * 331 * TAU)) * Math.exp(-t * 22)), .7], [biquad(fill(.32, t => ns() * (Math.exp(-t * 15) + .7 * Math.exp(-t * 70))), 'hp', 1300), .75]))],
  clap: [0.72, -.05, .28, () => norm(biquad(fill(.32, t => ns() * ((t < .03 ? Math.exp(-(t % .01) * 260) : 0) + (t >= .027 ? Math.exp(-(t - .027) * 19) : 0))), 'bp', 1450, 1.1))],
  rim: [0.72, .12, .22, () => norm(fill(.09, t => (Math.sin(t * 1720 * TAU) * .6 + Math.sin(t * 510 * TAU) + ns() * .3 * Math.exp(-t * 500)) * Math.exp(-t * 62)))],
  hat: [0.32, .28, .05, () => norm(metal(.09, 62, 7200))], ohat: [0.3, .28, .1, () => norm(fadeEnd(metal(.36, 9, 6600), .05))],
  crash: [0.42, -.3, .25, () => norm(fadeEnd(metal(2.1, 2.1, 3300), .5))],
  ride: [0.36, .32, .14, () => norm(mix([metal(.85, 5, 5200), .5], [fill(.85, t => (Math.sin(t * 3330 * TAU) + .7 * Math.sin(t * 4710 * TAU)) * Math.exp(-t * 9)), .32]))],
  tom: [0.55, .1, .2, m => { let p = 0; const f = hz(m); return norm(fill(.5, t => { p += f * (1 + .6 * Math.exp(-t * 24)) / SR; return Math.sin(p * TAU) * Math.exp(-t * 7.5) + ns() * .12 * Math.exp(-t * 160) })) }],
  shaker: [0.2, -.35, .06, () => norm(biquad(fill(.1, t => ns() * Math.sin(Math.min(1, t / .1) * Math.PI) ** 2), 'hp', 5200))],
  tamb: [0.22, -.35, .12, () => norm(metal(.2, 20, 6900))],
  sticks: [.5, 0, .22, () => norm(fill(.07, t => (Math.sin(t * 2350 * TAU) + .5 * Math.sin(t * 3900 * TAU)) * Math.exp(-t * 85)))],
  synthbass: [0.36, 0, 0, (m, d) => norm(saws(hz(m), d, { voices: [0], sub: .9, open: 1500, close: 330, sweep: 9, q: 1.1, drive: 1.3, r: .05 }))],
  pickbass: [0.5, 0, .02, (m, d) => norm(fadeEnd(mix([biquad(string(hz(m), d + .07, { t60: 2.6, damp: .5, bright: .5, pick: .12 }), 'lp', 1700), 1], [fill(d + .07, t => Math.sin(t * hz(m) * TAU) * Math.exp(-t * 2.2) * Math.min(1, t * 160)), .32]), .06))],
  upright: [0.62, 0, .06, (m, d) => norm(fadeEnd(mix([biquad(string(hz(m), d + .09, { t60: 1.7, damp: .5, bright: .3, pick: .3 }), 'lp', 850), 1], [fill(d + .09, t => Math.sin(t * hz(m) * TAU) * Math.exp(-t * 3) * Math.min(1, t * 110)), .42]), .08))],
  epiano: [0.34, .18, .2, (m, d) => { const f = hz(m), b = clamp((84 - m) / 30, .2, 1); return norm(fadeEnd(fill(d + .16, t => (Math.sin(t * f * TAU + (.2 + 1.25 * b * Math.exp(-t * 5)) * Math.sin(t * f * TAU)) * Math.exp(-t * 1.25) + .13 * Math.sin(t * f * 14 * TAU) * Math.exp(-t * 26) + .12 * Math.sin(t * f * 2.002 * TAU) * Math.exp(-t * 2.4)) * Math.min(1, t * 420)), .15)) }],
  organ: [0.21, .2, .16, (m, d) => { const f = hz(m); let p = 0; return norm(fadeEnd(fill(d + .06, t => { p += f * (1 + .0035 * Math.sin(t * 6.3 * TAU)) / SR; const s = n => Math.sin(p * n * TAU); return Math.tanh((s(.5) * .45 + s(1) + s(1.5) * .28 + s(2) * .6 + s(3) * .3 + s(4) * .22) * .8) * (.9 + .1 * Math.sin(t * 6.3 * TAU)) * Math.min(1, t * 160) }), .055)) }],
  strings: [0.12, -.12, .45, (m, d) => norm(saws(hz(m), d, { voices: [-.13, -.05, .04, .12], open: 1500, close: 1500, sweep: 1, a: .22, r: .35 }))],
  pluck: [0.22, -.4, .4, m => norm(fadeEnd(biquad(string(hz(m), .7, { t60: 1.1, damp: .4, bright: .8 }), 'hp', 200), .2))],
  synthlead: [0.34, -.08, .26, (m, d) => norm(saws(hz(m), d, { voices: [-.07, .07, -12], open: 4200, close: 1900, sweep: 5, q: 1, vib: .006, r: .09, sus: .75 }))],
  chug: [0.34, -.45, .05, (m, d) => cab(mix([string(hz(m), d + .05, { t60: .7, bright: .55 }), 1], [string(hz(m + 7), d + .05, { t60: .7, bright: .55 }), .8]), 5)],
  power: [0.34, -.45, .12, (m, d) => cab(mix([string(hz(m), d + .1, { t60: 5, bright: .7 }), 1], [string(hz(m + 7), d + .1, { t60: 5, bright: .7 }), .8, .004], [string(hz(m + 12), d + .1, { t60: 4, bright: .7 }), .7, .008]), 7)],
  leadguitar: [0.34, -.1, .26, (m, d) => { const x = saws(hz(m), d, { voices: [-.02, .02], open: 5200, close: 2600, sweep: 6, vib: .0075, r: .09, sus: .7 }); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = Math.tanh(x[i] * 3.4 + ns() * .3 * Math.exp(-t * 220)) } return fadeEnd(norm(biquad(biquad(x, 'lp', 3000, .8), 'hp', 170)), .09) }],
  vibes: [0.5, -.12, .34, (m, d) => { const f = hz(m); return norm(fadeEnd(fill(d + .5, t => (Math.sin(t * f * TAU) * Math.exp(-t * 1.5) + .24 * Math.sin(t * f * 4 * TAU) * Math.exp(-t * 6) + .07 * Math.sin(t * f * 10 * TAU) * Math.exp(-t * 26)) * (1 - .22 * (.5 - .5 * Math.cos(t * 5.1 * TAU))) * Math.min(1, t * 700)), .45)) }],
};
function cab(x, drive) { norm(x, 1); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * drive); biquad(x, 'hp', 85); biquad(x, 'lp', 3300, .8); biquad(x, 'lp', 4600); return fadeEnd(norm(x), .05) }
export const crowd = () => { const v = Array.from({ length: 46 }, () => [180 + rand() * 330, rand(), rand() * .8, 4 + rand() * 4, .5 + rand()]), x = fill(4.2, t => { let s = 0; for (const o of v) { o[1] += o[0] * (1 + .05 * Math.sin(t * o[3])) / SR; if (o[1] > 1) o[1]--; s += (o[1] * 2 - 1) * o[4] * clamp((t - o[2]) * 3, 0, 1) } return (s * .05 + ns() * .55) * Math.min(1, t * 2.2) * Math.exp(-Math.max(0, t - 1) * .95) }); return norm(fadeEnd(biquad(biquad(x, 'hp', 420), 'lp', 2600), 1)) };
export const hall = ch => { const x = fill(2, t => ns() * Math.exp(-t * 3.3) * clamp(t * 90, 0, 1)); biquad(x, 'lp', 5200); biquad(x, 'hp', 220); let e = 0; for (const v of x) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < x.length; i++) x[i] *= g; return x };

// ---------- writing songs down ----------
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, Ab: 8, A: 9, Bb: 10, B: 11 }, KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [4, 7, 11, 14], 9: [4, 7, 10, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], sus: [0, 5, 7] };
export const midi = s => { const m = s.match(/^([A-G][#b]?)(\d)$/); return PC[m[1]] + 12 * (+m[2] + 1) };
const chord = s => { const m = s.match(/^([A-G][#b]?)(.*)$/), r = PC[m[1]], k = KIND[m[2]]; return { r, k, minor: k.includes(3), v: [...new Set(k.map(i => 57 + (r + i - 57 + 120) % 12))].sort((a, b) => a - b) } };
export const PARTS = ['drums', 'lead', 'bass', 'keys'];
const FORMS = {
  neon: {
    title: 'Neon Rain', style: 'Bright synth pop', bpm: 116, swing: .5, bass: 'synthbass', keys: 'epiano', lead: 'synthlead', form: ['intro', 'verse', 'chorus', 'verse', 'bridge', 'chorus', 'end'],
    parts: {
      intro: { bars: 'Am7 Fmaj7 C G', groove: 'pulse', lead: 'r:4 r:4 r:2 E5:.75 D5:.75 C5:.5 D5:2 B4:1 G4:1' },
      verse: { bars: 'Am7 Fmaj7 C G Am7 Fmaj7 C G', groove: 'four', lead: 'r:.5 E4:.5 A4:.5 B4:.5 C5:1 B4:.5 A4:.5  A4:1.5 G4:.5 A4:2  r:.5 E4:.5 G4:.5 A4:.5 C5:1 D5:.5 C5:.5  B4:1.5 A4:.5 G4:2  r:.5 E4:.5 A4:.5 B4:.5 C5:1 D5:.5 E5:.5  C5:1.5 B4:.5 A4:2  r:.5 G4:.5 C5:.5 D5:.5 E5:1 D5:.5 C5:.5  D5:3 r:1' },
      chorus: { hot: 1, bars: 'Fmaj7 G Em7 Am7 Fmaj7 G C E7', groove: 'disco', lead: 'A4:.75 C5:.75 E5:.5 D5:1 C5:1  D5:.75 D5:.75 B4:.5 G4:2  G4:.75 B4:.75 D5:.5 E5:1 D5:1  C5:.75 B4:.75 A4:2.5  A4:.75 C5:.75 E5:.5 G5:1 E5:1  D5:.75 E5:.75 D5:.5 B4:2  G5:.75 E5:.75 D5:.5 C5:1 D5:1  E5:2.5 r:1.5' },
      bridge: { bars: 'Dm7 Em7 Fmaj7 E7', groove: 'space', lead: 'D5:2 F5:2  E5:3 D5:1  C5:2 A4:2  B4:2 G#4:2' }, end: { bars: 'Am7', groove: 'end', lead: 'A4:4' },
    } },
  gravel: {
    title: 'Gravel and Gold', style: 'Loud guitar rock', bpm: 132, swing: .5, bass: 'pickbass', keys: 'organ', lead: 'leadguitar', form: ['intro', 'verse', 'chorus', 'verse', 'chorus', 'bridge', 'chorus', 'end'],
    parts: {
      intro: { bars: 'D D G A', groove: 'rockin', lead: 'r:4  r:2 A4:.5 B4:.5 D5:1  B4:1.5 A4:.5 G4:2  A4:1 C#5:1 E5:2' },
      verse: { bars: 'D D G D Bm G A A', groove: 'rock', lead: 'D4:.5 F#4:.5 A4:.5 B4:.5 A4:1 F#4:1  r:1 A4:.5 B4:.5 D5:1 A4:1  B4:1.5 A4:.5 G4:2  F#4:1 E4:.5 F#4:.5 D4:2  D4:.5 F#4:.5 B4:.5 C#5:.5 D5:1 B4:1  B4:1 D5:1 B4:.5 A4:.5 G4:1  A4:1 C#5:1 E5:1 C#5:1  E5:3 r:1' },
      chorus: { hot: 1, bars: 'G A D Bm G A D D', groove: 'anthem', lead: 'B4:1 B4:.5 A4:.5 B4:1 D5:1  C#5:1.5 B4:.5 A4:2  A4:1 A4:.5 B4:.5 D5:1 E5:1  F#5:1.5 E5:.5 D5:2  B4:1 B4:.5 A4:.5 B4:1 D5:1  E5:1.5 D5:.5 C#5:2  D5:1 E5:.5 F#5:.5 A5:1 F#5:1  D5:3 r:1' },
      bridge: { bars: 'Bm G Em A', groove: 'half', lead: 'F#5:3 D5:1  D5:3 B4:1  E5:2 G5:2  E5:2 C#5:2' }, end: { bars: 'D', groove: 'end', lead: 'D5:4' },
    } },
  boat: {
    title: 'Slow Boat Sunday', style: 'Easy, swinging jazz', bpm: 92, swing: .64, bass: 'upright', keys: 'epiano', lead: 'vibes', form: ['intro', 'verse', 'chorus', 'verse', 'tag', 'end'],
    parts: {
      intro: { bars: 'Gm7 C9 Fmaj7 Dm7', groove: 'brush', lead: 'r:4  r:2 G4:1 Bb4:1  A4:1.5 C5:.5 E5:2  D5:1 C5:.5 A4:.5 C5:2' },
      verse: { bars: 'Fmaj7 Dm7 Gm7 C9 Fmaj7 Dm7 Gm7/C9 F6', groove: 'swing', lead: 'r:.5 C5:.5 A4:.5 C5:.5 E5:1 D5:.5 C5:.5  A4:1.5 F4:.5 A4:2  r:.5 Bb4:.5 G4:.5 Bb4:.5 D5:1 C5:.5 Bb4:.5  G4:1.5 E4:.5 G4:2  r:.5 C5:.5 A4:.5 C5:.5 F5:1 E5:.5 D5:.5  C5:1.5 A4:.5 D5:2  Bb4:1 D5:.5 F5:.5 E5:1 C5:.5 Bb4:.5  A4:3 r:1' },
      chorus: { hot: 1, bars: 'Bbmaj7 Bbm6 Am7 D7 Gm7 C9 Fmaj7 C9', groove: 'shuffle', lead: 'D5:2 F5:1.5 D5:.5  Db5:2 Bb4:1 G4:1  C5:1.5 E5:.5 G5:1 E5:1  F#5:2 D5:1 C5:1  Bb4:1 D5:1 F5:1 D5:1  E5:1.5 D5:.5 Bb4:1 G4:1  A4:2 C5:2  D5:1 C5:1 Bb4:1 G4:1' },
      tag: { hot: 1, bars: 'Gm7 C9 Am7 D7 Gm7 C9', groove: 'shuffle', lead: 'Bb4:1 D5:.5 F5:.5 D5:2  E5:1 D5:.5 Bb4:.5 G4:2  C5:1 E5:.5 G5:.5 E5:2  F#5:1 D5:1 C5:2  Bb4:1 D5:1 F5:1 G5:1  E5:2 C5:2' }, end: { bars: 'F6', groove: 'end', lead: 'A4:4' },
    } },
};
export const SONGS = Object.entries(FORMS).map(([id, f]) => ({ id, title: f.title, style: f.style }));
// drum patterns, sixteen steps to a bar
const S4 = '....x.......x...', DRUMS = {
  pulse: { kick: 'x...x...x...x...', hat: '..x...x...x...x.' }, four: { kick: 'x...x...x...x.x.', clap: S4, hat: '..x.x.x...x.x.x.' }, disco: { kick: 'x...x...x...x...', snare: S4, clap: S4, ohat: '..x...x...x...x.', hat: 'x..xx..xx..xx..x' }, space: { kick: 'x.........x.....', rim: S4, hat: 'x...x...x...x...' },
  rockin: { kick: 'x...x...x...x...', hat: 'x.x.x.x.x.x.x.x.' }, rock: { kick: 'x.....x.x.......', snare: S4, hat: 'x.x.x.x.x.x.x.x.' }, anthem: { kick: 'x.....x.x.x.....', snare: S4, ride: 'x.x.x.x.x.x.x.x.' }, half: { kick: 'x.........x.....', snare: '........x.......', ride: 'x...x...x...x...' },
  brush: { softkick: 'x.......x.......', ride: 'x...x.x.x...x.x.' }, swing: { softkick: 'x.........x.....', rim: S4, ride: 'x...x.x.x...x.x.' }, shuffle: { softkick: 'x.....x.x.......', snare: S4, ride: 'x...x.x.x...x.x.' }, end: {},
};
const SOFT = { snare: .8, clap: .8, hat: .8, rim: .9 };

// turn the written song into timed notes. Returns seconds, not beats
export function compose(id, short) {
  const F = FORMS[id], spb = 60 / F.bpm, ev = [], sections = [], form = short ? ['intro', 'chorus', 'end'] : F.form, sw = b => { const i = Math.floor(b + 1e-6), f = b - i; return i + (f <= .5 ? f * 2 * F.swing : F.swing + (f - .5) * 2 * (1 - F.swing)) }; let bar = 0; seed = 7;
  const add = (part, inst, b, m, d, v, x) => { const t = sw(b) * spb; ev.push({ part, inst, t, b, m, d: Math.max(.05, sw(b + d) * spb - t), beats: d, v: v * (.94 + rand() * .06), ...x }) };
  const lastHot = form.map(n => F.parts[n].hot).lastIndexOf(1);
  form.forEach((name, si) => {
    const P = F.parts[name], bars = P.bars.split(' '), g = P.groove, at = bar * 4, n = bars.length, D = DRUMS[g], hot = !!P.hot, final = si === lastHot; sections.push({ name, b: at, t: at * spb, bars: n, hot, final });
    // melody
    let b = at; for (const tok of P.lead.split(/\s+/)) { const [k, l] = tok.split(':'); if (k !== 'r') add('lead', F.lead, b, midi(k), +l * .94, (b % 2 === 0 ? 1 : .88), { say: +l }); b += +l }
    if (Math.abs(b - at - n * 4) > 1e-6) throw Error(`${id} ${name}: melody is ${b - at} beats, not ${n * 4}`);
    bars.forEach((sym, i) => {
      const o = at + i * 4, two = sym.split('/').map(chord), c = two[0], next = chord((bars[i + 1] || F.parts[form[si + 1]]?.bars.split(' ')[0] || sym).split('/')[0]), last = i === n - 1 && g !== 'end', low = 28 + (c.r - 28 + 120) % 12, root = low < 31 && id !== 'gravel' ? low + 12 : low, bass = (x, m, d, v = 1) => add('bass', F.bass, o + x, m, d, v, { say: d }), keys = (x, d, v = .9, ch = c) => ch.v.forEach((m, k) => add('keys', F.keys, o + x, m, d, v, k ? { quiet: 1 } : { say: d })), five = root + 7, up = 28 + (next.r - 28 + 120) % 12;
      // drums, with a fill into the next section
      for (const [inst, p] of Object.entries(D)) for (let s = 0; s < 16; s++) if (p[s] === 'x' && !(last && s >= 12 && inst !== 'kick' && inst !== 'softkick')) add('drums', inst, o + s / 4, 0, .25, (SOFT[inst] || 1) * (inst === 'hat' || inst === 'ride' ? (s % 4 ? .72 : 1) : 1));
      if (i === 0 && si) add('drums', 'crash', o, 0, 4, name === 'end' ? 1 : .8); if (hot && i === 4) add('drums', 'crash', o, 0, 4, .6);
      if (last && g === 'half' || last && g === 'space') { for (let s = 0; s < 16; s++) add('drums', 'snare', o + s / 4, 0, .25, .25 + s / 16 * .65, { quiet: 1 }); add('drums', 'tom', o, 50, 4, .7, { say: 3.5 }) }
      else if (last) if (F.swing > .5) [[3, 55], [3.5, 50]].forEach(([x, m]) => add('drums', 'tom', o + x, m, .5, .6)); else [[3, 55], [3.25, 55], [3.5, 50], [3.75, 45]].forEach(([x, m]) => add('drums', 'tom', o + x, m, .25, .8));
      // bass, keys and the backing that always plays
      const pad = d => c.v.forEach(m => add('back', 'strings', o, m, d, 1)), shake = p => { for (let s = 0; s < 16; s++) if (p[s] === 'x') add('back', p.k || 'shaker', o + s / 4, 0, .25, s % 4 ? .6 : 1) };
      if (g === 'end') { bass(0, root, 4); keys(0, 4, 1); add('drums', id === 'boat' ? 'softkick' : 'kick', o, 0, 1, 1); if (id === 'gravel') add('back', 'power', o, 38, 4, 1); else pad(4); return }
      if (id === 'neon') {
        shake('x.xxx.xxx.xxx.xx'); if (g !== 'four' || at > 60) pad(3.9);
        if (g === 'pulse') { if (i > 1) for (const x of [0, 1, 2, 3]) bass(x, root, .8); else bass(0, root, 3.5); for (let k = 0; k < 8; k++) add('keys', F.keys, o + k / 2, c.v[[0, 1, 2, 3, 2, 1, 2, 3][k] % c.v.length] + 12, .5, .7) }
        else if (g === 'four') { bass(0, root, .65); bass(.75, root, .25, .8); bass(1.5, root, .5); bass(2.5, root + 12, .4, .9); bass(3, five, .5); bass(3.5, up === root ? root + 10 : up + (up > root ? -2 : 2) + (up < 31 ? 12 : 0), .45, .85); keys(0, .5); keys(1.5, .5, .8); keys(2.5, 1.1, .85) }
        else if (g === 'disco') { for (let k = 0; k < 8; k++) bass(k / 2, k % 2 ? root + 12 : root, .42, k % 2 ? .8 : 1); keys(0, .7); keys(.75, .7, .8); keys(1.5, .5, .85); keys(2.5, .45, .8); keys(3, .9, .85); for (let s = 0; s < 16; s++) add('back', 'pluck', o + s / 4, c.v[[0, 2, 1, 3][s % 4] % c.v.length] + 12, .25, s % 4 ? .7 : 1) }
        else { bass(0, root, 2.4); bass(2.5, five, 1.4, .85); keys(0, 3.8) }
      } else if (id === 'gravel') {
        const gr = c.r + (c.r >= 4 ? 36 : 48) - (c.r === 2 || c.r === 1 ? 12 : 0), gt = (x, d, v = 1, k = 'power') => add('back', k, o + x, gr, d, v);
        if (g === 'half') { bass(0, root, 2.4); bass(2.5, root, .5, .8); bass(3, five, .9, .9); keys(0, 3.8); gt(0, 3.9) }
        else { for (let k = 0; k < 8; k++) bass(k / 2, k === 7 && up !== root ? up + (up > root ? -2 : 2) : k === 5 && i % 2 ? five : root, .46, k % 2 ? .82 : 1);
          if (g === 'rock') { for (let k = 0; k < 8; k++) gt(k / 2, .3, k % 4 ? .75 : 1, 'chug'); keys(0, 1.4, .8); keys(2.5, .4, .7); keys(3, .9, .8) } else if (g === 'rockin') { gt(0, 1.4); gt(1.5, .9, .9); gt(2.5, 1.4, .9); keys(0, i < 2 ? 3.8 : 1.9, .8); if (i > 1) keys(2, 1.9, .8) } else { gt(0, 1.4); gt(1.5, .45, .85); gt(2, 1.9); keys(0, 1.4); keys(1.5, .45, .8); keys(2, 1.4, .9); keys(3.5, .45, .8); shake(Object.assign([...'..x...x...x...x.'], { k: 'tamb' })) } }
      } else {
        const c2 = two[1] || c, r2 = 28 + (c2.r - 28 + 120) % 12, R2 = r2 < 31 ? r2 + 12 : r2, U = up < 31 ? up + 12 : up; let walk = two[1] ? [root, five, R2, U + (U > R2 ? -1 : 1)] : [root, root + (c.minor ? 3 : 4), five, U + (U >= five ? -1 : 1)]; if (g === 'brush') { bass(0, root, 1.8); bass(2, five, 1.8, .9) } else walk.forEach((m, k) => bass(k, m, .92, k % 2 ? .85 : 1));
        if (g === 'brush') keys(0, 3.6, .75); else if (g === 'swing') { keys(0, 1.2, .8); keys(1.5, .5, .75); if (two[1]) keys(2, 1.6, .8, c2); else if (i % 2) keys(3, .9, .7) } else { keys(.5, .5, .75); keys(1.5, 1.2, .85); keys(3, .9, .8) } if (hot) pad(3.8);
      }
    }); bar += n;
  });
  ev.sort((a, b) => a.t - b.t); const end = sections.at(-1).t; return { id, title: F.title, style: F.style, bpm: F.bpm, spb, swing: F.swing, events: ev, sections, bars: bar, end, length: end + 4 * spb + .6, instKeys: F.keys };
}

// ---------- what each player has to play: {t, s: 0 left | 1 right | 2 shake, len: seconds held} ----------
export function chart(song, part, kid = false) {
  const { spb, sections } = song, on = new Map(), shakes = [];
  sections.forEach((s, i) => { if (i) shakes.push(s.t); if (s.hot && !kid) shakes.push(s.t + 16 * spb) });
  for (const e of song.events) if (e.part === part && !e.quiet && !['hat', 'ohat', 'ride', 'crash'].includes(e.inst)) { const k = Math.round(e.b * 12), o = on.get(k); if (!o || part === 'drums' && /snare|clap|rim|tom/.test(e.inst)) on.set(k, { t: e.t, b: e.b, m: e.m, inst: e.inst, say: e.say || (o?.say ?? 0) }) }
  const rank = b => { const f = ((b % 4) + 4) % 4; return f === 0 ? 0 : f === 2 ? 1 : f % 1 === 0 ? 2 : f % .5 === 0 ? 3 : 4 }, out = shakes.map(t => ({ t, s: 2, len: 0 })), cand = [...on.values()].sort((a, b) => rank(a.b) - rank(b.b) || a.t - b.t);
  // for extra help: first the notes on the beat, then others only where it would be empty for long
  for (const c of kid ? [...cand.filter(c => rank(c.b) < 3), ...cand.filter(c => rank(c.b) === 3).map(c => ({ ...c, thin: 1 }))] : cand) {
    const sec = sections.findLast(s => s.b <= c.b + 1e-6), gap = c.thin ? 1.15 : kid ? .66 : sec?.final ? .25 : .31;
    const next = Math.min(...out.filter(n => n.t > c.t).map(n => n.t)); let len = c.say >= 1.9 ? Math.min(c.say - .5, 3.5) * spb : 0; if (len) { len = Math.min(len, next - c.t - (kid ? .6 : .45)); if (len < .55) len = 0 }
    if (out.every(n => { const G = n.s === 2 ? kid ? .8 : .55 : gap; return n.t < c.t ? c.t - n.t - n.len >= (n.len ? Math.max(gap, .3) : G) - 1e-6 : n.t - c.t - len >= G - 1e-6 })) out.push({ t: c.t, s: 0, len, m: c.m, inst: c.inst });
  }
  out.sort((a, b) => a.t - b.t); let side = 0, prev = null, run = 0;
  for (const n of out) { if (n.s === 2) continue; let s = part === 'drums' ? (/snare|clap|rim|tom/.test(n.inst) ? 1 : 0) : prev == null ? 0 : n.m > prev ? 1 : n.m < prev ? 0 : side; run = s === side ? run + 1 : 1; if (run > (part === 'drums' ? 4 : 3)) { s = 1 - side; run = 1 } side = n.s = s; prev = n.m }
  return out;
}

// ---------- playing it. Works in any audio context, so a test can record it ----------
export const soundsFor = song => { const s = new Map(), one = (i, m, d) => { const k = soundKey(i, m, d); if (!s.has(k)) s.set(k, [i, m, d]) }; for (const e of song.events) one(e.inst, e.m, e.d); one('sticks', 0, 0); return s };
const FIXED = new Set(['kick', 'softkick', 'snare', 'clap', 'rim', 'hat', 'ohat', 'crash', 'ride', 'shaker', 'tamb', 'sticks']); export const soundKey = (i, m, d) => FIXED.has(i) ? i : i === 'tom' || i === 'pluck' ? i + m : `${i}${m}:${d.toFixed(2)}`;
export const makeSound = ([i, m, d]) => { const x = INST[i][3](m, d), n = Math.min(40, x.length); for (let k = 0; k < n; k++) x[x.length - 1 - k] *= k / n; return x };
export class Mixer {
  constructor(ac, out, sounds, volume = .4) {
    this.ac = ac; this.sounds = sounds; this.bufs = new Map(); this.live = new Set(); this.main = ac.createGain(); this.main.gain.value = volume; this.main.connect(out); this.bus = {}; this.send = {}; this.pan = new Map();
    const rev = ac.createConvolver(), fit = x => { const k = SR / ac.sampleRate, o = new Float32Array(Math.floor((x.length - 1) / k)); for (let i = 0; i < o.length; i++) { const p = i * k, q = Math.floor(p); o[i] = (x[q] + (x[q + 1] - x[q]) * (p - q)) * k } return o }, l = fit(hall()), r = fit(hall()), ir = ac.createBuffer(2, l.length, ac.sampleRate);   // a reverb only takes the sound card's own rate
     ir.copyToChannel(l, 0); ir.copyToChannel(r, 1); rev.normalize = false; rev.buffer = ir; const wet = ac.createGain(); wet.gain.value = .8; rev.connect(wet).connect(this.main);
    for (const p of [...PARTS, 'back']) { const g = this.bus[p] = ac.createGain(), s = this.send[p] = ac.createGain(); g.connect(this.main); s.connect(rev) }
  }
  strip(part, inst) { const k = part + inst; if (!this.pan.has(k)) { const [v, p, w] = INST[inst], g = this.ac.createGain(), pn = this.ac.createStereoPanner(), s = this.ac.createGain(); g.gain.value = v; pn.pan.value = p; s.gain.value = w; g.connect(pn).connect(this.bus[part]); pn.connect(s).connect(this.send[part]); this.pan.set(k, g) } return this.pan.get(k) }
  raw(x) { const b = this.ac.createBuffer(1, x.length, SR); b.copyToChannel(x, 0); return b }
  play(e, when) { const k = soundKey(e.inst, e.m, e.d); if (!this.bufs.has(k)) { const x = this.sounds.get(k); if (!x) return; this.bufs.set(k, this.raw(x)) } const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = this.bufs.get(k); g.gain.value = e.v; s.connect(g).connect(this.strip(e.part, e.inst)); s.start(Math.max(0, when)); this.live.add(s); s.onended = () => { this.live.delete(s); g.disconnect() } }
  // how much of a part is heard: 1 is full, near 0 has dropped out
  level(part, v) { const t = this.ac.currentTime, k = v > .7 ? .025 : .07; for (const g of [this.bus[part], this.send[part]]) g.gain.setTargetAtTime(v, t, k) }
  stop(fade = .15) { this.main.gain.setTargetAtTime(0, this.ac.currentTime, fade / 3); const l = [...this.live]; this.live.clear(); for (const s of l) try { s.stop(this.ac.currentTime + fade + .1) } catch {} setTimeout(() => this.main.disconnect(), (fade + .2) * 1000) }
}

// ---------- timing ----------
const median = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2 : 0 };
// how far a phone's clock is from the TV's. The quickest answers say it best, because less can have gone wrong on the way
export class Clock {
  constructor() { this.list = [] }
  add(sent, got, at) { const rtt = got - sent; if (!Number.isFinite(at) || !(rtt >= 0) || rtt > 3000) return false; this.list.push({ rtt, off: at - (sent + got) / 2 }); this.list.sort((a, b) => a.rtt - b.rtt); if (this.list.length > 12) this.list.pop(); return true }
  get n() { return this.list.length } get rtt() { return this.list[0]?.rtt ?? 120 }
  get offset() { const l = this.list; if (!l.length) return null; return median(l.filter(s => s.rtt <= l[0].rtt + 5).slice(0, 5).map(s => s.off)) }
  // when a press really happened, on the TV's clock (ms). A wrong or dishonest phone clock can move it only a little
  when(at, now) { const o = this.offset; if (o == null || !Number.isFinite(at)) return now - 30; return clamp(at - o, now - Math.min(900, this.rtt * 2 + 350), now) }
}
export const LAG = { min: -60, max: 450, usual: 60 };
// taps: one list per player of [time ms]; beats begin at first and repeat every gap ms. Finds the delay of the room and each person's habit
export function roomDelay(taps, first, gap, before = 60) {
  const people = taps.map(l => { const d = l.map(t => { let x = (t - first) % gap; if (x < 0) x += gap; return x >= LAG.max + 70 ? x - gap : x }); if (d.length < 3) return null; const m = median(d), spread = median(d.map(x => Math.abs(x - m))); return spread < 70 ? { m, spread } : null }), good = people.filter(Boolean);
  if (!good.length) return { ok: false, lag: clamp(before, LAG.min, LAG.max), trims: taps.map(() => 0) }; const lag = clamp(median(good.map(p => p.m)), LAG.min, LAG.max);
  return { ok: true, lag, trims: people.map(p => p ? clamp(p.m - lag, -45, 45) : 0) };
}
export const WINDOW = (kid, shake) => shake ? { perfect: kid ? .17 : .12, good: kid ? .36 : .27 } : { perfect: kid ? .09 : .06, good: kid ? .21 : .135 };
export const judge = (err, kid, shake) => { const w = WINDOW(kid, shake), e = Math.abs(err); return e <= w.perfect ? 'perfect' : e <= w.good ? 'good' : null };
// a person who is always a little early or late is met halfway, slowly and only up to a limit (ms)
export const learn = (trim, errMs, limit) => clamp(trim + clamp(errMs, -80, 80) * .06, -limit, limit);
