// Bowling: real pins knocked over by a real ball. Metres and seconds; the foul line is z = 0 and the pins stand towards -z.
import { THREE, V, world, sun, surface, mesh, clamp, lerp, rnd, Athlete } from '../kit.js';
import { noise, tone, play } from '../sound.js';

// ---------- scoring ----------
// ten-pin rules for a game of n frames; the last frame has the bonus balls. total stays null while a strike or spare waits for its bonus
export function card(rolls, n) {
  const frames = [], mark = (v, first) => v === 10 && first ? 'X' : v === 0 ? '-' : String(v); let i = 0, sum = 0, open = true, at = -1;
  for (let f = 0; f < n; f++) {
    const last = f === n - 1, a = rolls[i], b = rolls[i + 1], c = rolls[i + 2], fr = { marks: [], total: null, done: false }; frames.push(fr); if (a == null) { if (at < 0) at = f; continue }
    const strike = a === 10, spare = !strike && b != null && a + b === 10, bonus = strike || spare;
    if (last) { const l = rolls.slice(i); fr.done = bonus ? l.length >= 3 : l.length >= 2; l.slice(0, 3).forEach((v, k) => { const pair = k === 1 && !strike || k === 2 && strike && l[1] !== 10; fr.marks.push(pair && l[k - 1] + v === 10 ? '/' : mark(v, !pair)) }) }
    else { fr.done = strike || b != null; fr.marks = strike ? ['', 'X'] : b == null ? [mark(a)] : [mark(a), spare ? '/' : mark(b)] }
    const v = bonus ? (b != null && c != null ? a + b + c : null) : b != null ? a + b : null; if (v == null) open = false; if (open) fr.total = sum += v; if (!fr.done && at < 0) at = f; i += strike && !last ? 1 : 2;
  }
  return { frames, total: sum, pins: rolls.reduce((a, v) => a + v, 0), done: frames[n - 1].done, at: at < 0 ? n : at };
}

// ---------- physics ----------
export const LANE = .527, GUT = .235, WALL = LANE + GUT, HEAD = -18.288, DECK = -19.26, PIT = -.3, BACK = -20.2, R = .1085, COM = .147, STEP = 1 / 480;
export const SPOTS = [[0, 0], [-1, 1], [1, 1], [-2, 2], [0, 2], [2, 2], [-3, 3], [-1, 3], [1, 3], [3, 3]].map(([x, r]) => [x * .1524, HEAD - r * .264]);
// a pin is a chain of overlapping balls [height, radius] that follow its real outline, standing on the rim of its flat base
const CHAIN = [[.036, .036], [.07, .053], [.1143, .0605], [.155, .056], [.195, .042], [.235, .026], [.275, .0238], [.31, .0287], [.3487, .0323]].map(([y, r]) => [y - COM, r]);
const RIM = Array.from({ length: 10 }, (_, i) => [Math.cos(i * Math.PI / 5) * .0258, Math.sin(i * Math.PI / 5) * .0258]);
const body = (x, y, z, m, it, ia) => ({ x, y, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: 0, qz: 0, qw: 1, ax: 0, ay: 1, az: 0, m, im: 1 / m, it: 1 / it, ia: 1 / ia, awake: false, still: 0 });
export class Sim {
  constructor(pins, bumpers = false) {   // pins: ten [x, z] or null
    this.pins = pins.map((p, id) => p && Object.assign(body(p[0], COM, p[1], 1.53, .0135, .0016), { id, down: false })); this.ball = null; this.bumpers = bumpers; this.t = 0; this.hits = []; this.list = []; this.touched = 0; this.quiet = 0; this.done = false;
  }
  roll({ x, y = R, z = 0, tx, v, spin = 0 }) {   // tx: where the ball would cross the head pin if it went straight; spin: -1 curves left, 1 right
    const b = this.ball = body(x, y, z, 6.6, .4 * 6.6 * R * R, .4 * 6.6 * R * R), dx = tx - x, dz = HEAD - z, l = Math.hypot(dx, dz); b.vx = v * dx / l; b.vz = v * dz / l; b.wx = b.vz / R * .35; b.wz = -b.vx / R * .35 - spin * 27; b.wy = spin * 8; b.awake = true; b.gut = 0;
  }
  clone() { const s = new Sim(Array(10).fill(null), this.bumpers); s.pins = this.pins.map(p => p && { ...p }); s.ball = this.ball && { ...this.ball }; s.t = this.t; s.touched = this.touched; s.quiet = this.quiet; s.mute = true; return s }
  // one contact: A against B (null is something fixed), normal n points from B to A
  touch(A, B, px, py, pz, nx, ny, nz, pen, e, mu) {
    const c = { A, B, nx, ny, nz, pen, mu, ra: [px - A.x, py - A.y, pz - A.z], rb: B && [px - B.x, py - B.y, pz - B.z], jn: 0, jx: 0, jy: 0, jz: 0 };
    c.k = 1 / (this.give(A, c.ra, nx, ny, nz) + (B ? this.give(B, c.rb, nx, ny, nz) : 0)); const v = this.rel(c), vn = v[0] * nx + v[1] * ny + v[2] * nz; c.want = vn < -.25 ? -e * vn : 0; c.hit = -vn; this.list.push(c); return c;
  }
  give(b, r, nx, ny, nz) { const cx = r[1] * nz - r[2] * ny, cy = r[2] * nx - r[0] * nz, cz = r[0] * ny - r[1] * nx, a = cx * b.ax + cy * b.ay + cz * b.az; return b.im + b.it * (cx * cx + cy * cy + cz * cz) + (b.ia - b.it) * a * a }
  rel({ A, B, ra: a, rb: b }) { const v = [A.vx + A.wy * a[2] - A.wz * a[1], A.vy + A.wz * a[0] - A.wx * a[2], A.vz + A.wx * a[1] - A.wy * a[0]]; if (B) { v[0] -= B.vx + B.wy * b[2] - B.wz * b[1]; v[1] -= B.vy + B.wz * b[0] - B.wx * b[2]; v[2] -= B.vz + B.wx * b[1] - B.wy * b[0] } return v }
  push(b, r, x, y, z) { b.vx += x * b.im; b.vy += y * b.im; b.vz += z * b.im; const cx = r[1] * z - r[2] * y, cy = r[2] * x - r[0] * z, cz = r[0] * y - r[1] * x, a = (cx * b.ax + cy * b.ay + cz * b.az) * (b.ia - b.it); b.wx += cx * b.it + a * b.ax; b.wy += cy * b.it + a * b.ay; b.wz += cz * b.it + a * b.az }
  solve() {
    for (let k = 0; k < 8; k++) for (const c of this.list) {
      let v = this.rel(c); const { nx, ny, nz } = c, vn = v[0] * nx + v[1] * ny + v[2] * nz, j0 = c.jn; c.jn = Math.max(0, j0 + (c.want - vn) * c.k); const j = c.jn - j0; this.push(c.A, c.ra, nx * j, ny * j, nz * j); if (c.B) this.push(c.B, c.rb, -nx * j, -ny * j, -nz * j);
      v = this.rel(c); const n = v[0] * nx + v[1] * ny + v[2] * nz, tx = v[0] - n * nx, ty = v[1] - n * ny, tz = v[2] - n * nz, s = Math.hypot(tx, ty, tz); if (s < 1e-6) continue;
      const g = 1 / (this.give(c.A, c.ra, tx / s, ty / s, tz / s) + (c.B ? this.give(c.B, c.rb, tx / s, ty / s, tz / s) : 0)); let x = c.jx - tx * g, y = c.jy - ty * g, z = c.jz - tz * g; const l = Math.hypot(x, y, z), most = c.mu * c.jn; if (l > most) { const f = most / l; x *= f; y *= f; z *= f }
      const ix = x - c.jx, iy = y - c.jy, iz = z - c.jz; c.jx = x; c.jy = y; c.jz = z; this.push(c.A, c.ra, ix, iy, iz); if (c.B) this.push(c.B, c.rb, -ix, -iy, -iz);
    }
    for (const { A, B, nx, ny, nz, pen } of this.list) { const d = Math.max(0, pen - .0004) * .25 / (A.im + (B ? B.im : 0)); A.x += nx * d * A.im; A.y += ny * d * A.im; A.z += nz * d * A.im; if (B) { B.x -= nx * d * B.im; B.y -= ny * d * B.im; B.z -= nz * d * B.im } }
  }
  // a round part of a pin against the lane, the gutters, the side walls and the pit
  fixed(p, x, y, z, r) {
    const cx = clamp(x, -LANE, LANE), cz = Math.max(z, DECK), over = cx === x && cz === z;
    if (over) { if (y < r && y > -.09) this.touch(p, null, x, y - r, z, 0, 1, 0, r - y, .32, .24) }
    else { const cy = Math.min(y, 0), dx = x - cx, dy = y - cy, dz = z - cz, d = Math.hypot(dx, dy, dz); if (r && d < r && d > 1e-6) this.touch(p, null, cx, cy, cz, dx / d, dy / d, dz / d, r - d, .25, .25); const fl = z < DECK ? PIT : -.1; if (y < fl + r) this.touch(p, null, x, y - r, z, 0, 1, 0, fl + r - y, .1, .6) }
    if (r) { if (Math.abs(x) > WALL - r) { const s = Math.sign(x); this.touch(p, null, s * WALL, y, z, -s, 0, 0, Math.abs(x) - WALL + r, .45, .25) } if (z < BACK + r) this.touch(p, null, x, y, BACK, 0, 0, 1, BACK + r - z, .04, .6) }
  }
  wake(p) { if (!p.awake) { p.awake = true; p.still = 0 } }
  step() {
    const h = STEP, b = this.ball, pins = this.pins; this.t += h; this.list.length = 0;
    // the ball slides on the oiled part, then grips the dry boards, which is what makes a spinning ball hook
    if (b?.awake) {
      if (b.gut) { const c = b.gut * (LANE + GUT / 2); b.vx += ((c - b.x) * 260 - b.vx * 9) * h; if (b.z > DECK) { b.vy += ((R - .1 - b.y) * 500 - b.vy * 34) * h; b.wx = b.vz / R; b.wz *= 1 - 3 * h } else b.vy -= 9.8 * h; if (b.z > DECK && b.vz > -3.2) b.vz -= 1.5 * h }
      else if (b.z < DECK) b.vy -= 9.8 * h;
      else if (Math.abs(b.x) > LANE) { b.gut = Math.sign(b.x); b.vz *= .9; this.hit('gutter', .6) }
      else { b.vy -= 9.8 * h; if (b.y <= R) { b.y = R; if (b.vy < -.8) this.hit('drop', Math.min(1, -b.vy / 3)); b.vy = Math.max(0, -b.vy * .12 - .06); const sx = b.vx + R * b.wz, sz = b.vz - R * b.wx, s = Math.hypot(sx, sz); if (s > .02) { const dry = clamp((-b.z - 11.5) / 3, 0, 1), a = Math.min(lerp(.022, .2, dry) * 9.8 * h, s / 3.5), fx = -sx / s * a, fz = -sz / s * a; b.vx += fx; b.vz += fz; b.wz += 2.5 * fx / R; b.wx -= 2.5 * fz / R } b.wy *= 1 - .5 * h } }
      if (this.bumpers && !b.gut) { const m = LANE - R + .03; if (Math.abs(b.x) > m && b.z > DECK) { const s = Math.sign(b.x); b.x = s * m; if (b.vx * s > 0) { if (b.vx * s > .1) this.hit('rail', .4); b.vx *= -.55; b.wz *= .3 } } }
      if (b.z < DECK) { if (b.y < PIT + R) { b.y = PIT + R; b.vy = 0; const f = 1 - 3 * h; b.vx *= f; b.vz *= f } if (b.z < BACK + R) { b.z = BACK + R; if (b.vz < -1) this.hit('pit', Math.min(1, -b.vz / 7)); b.vz = Math.abs(b.vz) * .06; b.vx *= .5 } } if (Math.abs(b.x) > WALL - R) { b.x = Math.sign(b.x) * (WALL - R); b.vx *= -.3 }
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; this.turn(b);
      if (b.z < HEAD + .4) for (const p of pins) { if (!p || (p.x - b.x) ** 2 + (p.y - b.y) ** 2 + (p.z - b.z) ** 2 > .13) continue; let deep = 0, at = null; for (const [y, r] of CHAIN) { const x = p.x + p.ax * y, Y = p.y + p.ay * y, z = p.z + p.az * y, d = Math.hypot(x - b.x, Y - b.y, z - b.z), pen = R + r - d; if (pen > deep) { deep = pen; at = [(x - b.x) / d, (Y - b.y) / d, (z - b.z) / d] } } if (at) { this.wake(p); this.touched ||= this.t; const c = this.touch(p, b, b.x + at[0] * R, b.y + at[1] * R, b.z + at[2] * R, ...at, deep, .62, .12); if (c.hit > .4) this.hit('pin', Math.min(1, c.hit / 6)) } }
    }
    for (let i = 0; i < 10; i++) { const p = pins[i]; if (!p) continue; for (let j = i + 1; j < 10; j++) { const q = pins[j]; if (!q || !p.awake && !q.awake) continue; const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; if (dx * dx + dy * dy + dz * dz > .2) continue; let one = null, two = null;
      for (const [y, r] of CHAIN) { const x = p.x + p.ax * y, Y = p.y + p.ay * y, z = p.z + p.az * y; for (const [k, s] of CHAIN) { const ex = x - q.x - q.ax * k, ey = Y - q.y - q.ay * k, ez = z - q.z - q.az * k, m = r + s, d2 = ex * ex + ey * ey + ez * ez; if (d2 < m * m) { const d = Math.sqrt(d2) || 1e-6, c = [m - d, ex / d, ey / d, ez / d, x - ex / d * r, Y - ey / d * r, z - ez / d * r, y]; if (!one || c[0] > one[0]) { two = one; one = c } else if (!two || c[0] > two[0]) two = c } } }
      if (!one) continue; if (!p.awake || !q.awake) { const s = p.awake ? p : q; if (s.vx * s.vx + s.vy * s.vy + s.vz * s.vz + (s.wx * s.wx + s.wy * s.wy + s.wz * s.wz) * .01 > .002) { this.wake(p); this.wake(q) } else continue }
      for (const c of two && Math.abs(two[7] - one[7]) > .06 ? [one, two] : [one]) { const k = this.touch(p, q, c[4], c[5], c[6], c[1], c[2], c[3], c[0], .55, .16); if (k.hit > .5) this.hit('pin', Math.min(.8, k.hit / 6)) } } }
    for (const p of pins) if (p?.awake) {
      p.vy -= 9.8 * h; for (const [y, r] of CHAIN) this.fixed(p, p.x + p.ax * y, p.y + p.ay * y, p.z + p.az * y, r);
      if (p.y < .2) for (const [u, w] of RIM) { const o = this.spin(p, u, -COM, w); this.fixed(p, p.x + o[0], p.y + o[1], p.z + o[2], 0) }
    }
    this.solve(); let busy = false, up = 0;
    for (const p of pins) { if (!p) continue;
      if (p.awake) { const lying = p.ay < .8, pit = p.y < -.03 ? 5 : 0, f = 1 - h * ((lying ? .5 : .1) + pit), g = 1 - h * ((lying ? 1.1 : .35) + pit); p.vx *= f; p.vz *= f; p.wx *= g; p.wy *= g; p.wz *= g; const s = Math.hypot(p.vx, p.vy, p.vz), w = Math.hypot(p.wx, p.wy, p.wz); if (s > 14) { const k = 14 / s; p.vx *= k; p.vy *= k; p.vz *= k } if (w > 90) { const k = 90 / w; p.wx *= k; p.wy *= k; p.wz *= k }
        p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; this.turn(p); if (s < .035 && w < .3) { if ((p.still += h) > .2) { p.awake = false; p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0 } } else p.still = 0; if (!p.down && (p.ay < .966 || p.y < COM - .02 || p.z < DECK || Math.abs(p.x) > LANE)) { p.down = true; this.quiet = 0 }
        if (p.awake && (!p.down && (p.ay < .9995 || w > .45) || s > .55 && p.y > -.03 && p.z > DECK - .1)) busy = true }
      if (!p.down) up++ }
    const gone = b && (b.z < DECK - .2 || !b.awake); this.quiet += h; if (gone && this.bye == null) this.bye = this.t; if (this.bye != null && (up === 0 && this.t > this.bye + .7 || !busy && this.quiet > .35 && this.t > this.bye + .25 || this.t > this.bye + 3.5) || this.t > 11) this.done = true;
  }
  hit(k, v) { if (!this.mute && this.hits.length < 30) this.hits.push([k, v]) }
  spin(b, x, y, z) { const { qx, qy, qz, qw } = b, tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx] }
  turn(b) { const h = STEP / 2, { qx, qy, qz, qw, wx, wy, wz } = b; let x = qx + h * (wx * qw + wy * qz - wz * qy), y = qy + h * (wy * qw + wz * qx - wx * qz), z = qz + h * (wz * qw + wx * qy - wy * qx), w = qw - h * (wx * qx + wy * qy + wz * qz); const l = 1 / Math.hypot(x, y, z, w); b.qx = x *= l; b.qy = y *= l; b.qz = z *= l; b.qw = w *= l; b.ax = 2 * (x * y - w * z); b.ay = 1 - 2 * (x * x + z * z); b.az = 2 * (y * z + w * x) }
  get fallen() { return this.pins.filter(p => p?.down).length }
}
// what a player's roll becomes. help: bumpers, and an aim that leans towards the pins still standing
export function release({ x, a, p, s }, help, pins, wild = 0) {
  let tx = a * .5, spin = Math.abs(s) < .1 ? 0 : (s - Math.sign(s) * .1) / .9; const v = lerp(6.3, 10, p), up = pins.filter(Boolean);
  if (help && up.length) { spin *= .45; const best = up.length === 10 ? (tx < 0 ? -.06 : .06) : up.reduce((m, q) => Math.abs(q[0] - tx) < Math.abs(m[0] - tx) ? q : m)[0]; tx = lerp(tx, best - spin * .5, help) }
  return { x: x * .4, tx: tx + wild * (.035 + Math.max(0, p - .75) * .2), v, spin };
}

// ---------- how things look ----------
const PITCH = 1.76, LANES = [-3, -2, -1, 0, 1, 2, 3], LEN = -DECK, smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c };
const texture = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t };
// narrow boards of different lengths with fine grain, running up the picture
function boards(g, w, h, n, metres, tones) {
  const bw = w / n; for (let i = 0; i < n; i++) { let y = -rnd(h * .1); while (y < h) { const l = rnd(1.1, 3.4) / metres * h, [r, gr, b] = tones(i, y / h), k = rnd(.91, 1.07); g.fillStyle = `rgb(${r * k},${gr * k * rnd(.985, 1.01)},${b * k * rnd(.96, 1.02)})`; g.fillRect(i * bw, y, bw + .5, l);
    for (let j = 0; j < 7; j++) { g.fillStyle = `rgba(${rnd() < .6 ? '92,52,20' : '255,226,170'},${rnd(.03, .13)})`; const gy = y + rnd(l); g.fillRect(i * bw + rnd(bw), gy, rnd(.5, 1.6), Math.min(rnd(.15, .8) * l, y + l - gy)) } g.fillStyle = 'rgba(60,32,12,.35)'; g.fillRect(i * bw, y + l - 1, bw, 1.2); y += l } g.fillStyle = 'rgba(70,38,14,.22)'; g.fillRect(i * bw, 0, .8, h) }
}
function laneArt() {
  return texture(canvas(512, 4096, (g, w, h) => {
    boards(g, w, h, 39, LEN, (i, v) => { const d = (1 - v) * LEN; return d < 4.8 || d > 17.4 ? [231, 190, 134] : i % 7 === 3 ? [214, 158, 98] : [222, 172, 112] });
    const y = d => h * (1 - d / LEN), board = i => (i + .5) / 39 * w; g.fillStyle = '#4a2410';
    for (const [k, i] of [4, 9, 14, 19, 24, 29, 34].entries()) { const d = 4.85 - Math.abs(k - 3) * .33, x = board(i), a = 14, b = h / LEN * .15; g.beginPath(); g.moveTo(x, y(d) - b); g.lineTo(x + a, y(d) + b * .5); g.lineTo(x, y(d) + b * .12); g.lineTo(x - a, y(d) + b * .5); g.fill() }
    for (const i of [2, 4, 7, 9, 29, 31, 34, 36]) { g.beginPath(); g.ellipse(board(i), y(2.1), 5, 5 * h / LEN / (w / 1.054), 0, 0, 7); g.fill() } g.fillStyle = '#15100c'; g.fillRect(0, h - 5, w, 5);
  }));
}
function pinArt() { return texture(canvas(512, 512, (g, w, h) => { g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, w, h); const y = m => h * (1 - m / .381); g.fillStyle = '#c3211b'; for (const m of [.247, .268]) g.fillRect(0, y(m) - 7, w, 13); g.fillStyle = '#9c9486'; g.fillRect(0, y(.012), w, h); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(80,70,60,${rnd(.02, .1)})`; g.fillRect(rnd(w), rnd(h * .55, h * .9), rnd(3, 26), rnd(.6, 1.8)) }
  for (const x of [.25, .75]) { g.save(); g.translate(x * w, y(.165)); g.fillStyle = '#c3211b'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 11 : 26; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.32) } g.fill(); g.restore() } })) }
const OUT = [[0, 0], [.024, 0], [.0262, .002], [.0359, .019], [.0428, .036], [.0496, .057], [.0573, .0857], [.0605, .1143], [.0602, .128], [.058, .149], [.0535, .167], [.047, .184], [.0392, .201], [.0314, .219], [.0262, .232], [.0236, .245], [.0228, .254], [.0231, .265], [.02375, .276], [.0266, .298], [.0306, .3207], [.0323, .343], [.031, .357], [.0265, .3685], [.0185, .3765], [.009, .3803], [0, .381]];
function pinShape() { const c = new THREE.SplineCurve(OUT.slice(2).map(p => new THREE.Vector2(...p))), l = [new THREE.Vector2(.0001, 0), new THREE.Vector2(.024, 0), ...c.getPoints(44)]; l.at(-1).x = .0001; const g = new THREE.LatheGeometry(l, 28), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setY(i, p.getY(i) / .381); return g.translate(0, -COM, 0) }
// a polished ball: swirls of light and dark in the player's colour, with three finger holes
const seedy = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) };
const noise3 = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = v => v * v * (3 - 2 * v), a = f(x - X), b = f(y - Y), c = f(z - Z), l = (i, j) => lerp(seedy(X, Y + i, Z + j), seedy(X + 1, Y + i, Z + j), a); return lerp(lerp(l(0, 0), l(1, 0), b), lerp(l(0, 1), l(1, 1), b), c) };
function ballArt(color, seed) {
  const base = new THREE.Color(color).convertLinearToSRGB(), hsl = {}; base.getHSL(hsl); const dark = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.05), hsl.l * .32), light = new THREE.Color().setHSL(hsl.h, hsl.s * .75, Math.min(.86, hsl.l * 1.5));
  return texture(canvas(512, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = j / h * Math.PI, p = i / w * Math.PI * 2, x = Math.sin(t) * Math.cos(p) * 2.1 + seed * 7, y = Math.cos(t) * 2.1, z = Math.sin(t) * Math.sin(p) * 2.1, q = noise3(x + 3, y, z) * 2.6, r = noise3(x, y + 5, z + 1) * 2.6, n = noise3(x * 1.3 + q, y * 1.3 + r, z * 1.3 + q) * .65 + noise3(x * 3 + r * 2, y * 3, z * 3 + q * 2) * .35, vein = Math.pow(1 - Math.abs(n - .5) * 2, 7), o = (j * w + i) * 4, k = smooth((n - .25) * 2); for (const [m, c] of ['r', 'g', 'b'].entries()) d.data[o + m] = 255 * lerp(lerp(dark[c], base[c], k), light[c], vein * .6); d.data[o + 3] = 255 }
    g.putImageData(d, 0, 0); for (const [x, y] of [[119, 104], [143, 104], [131, 146]]) { const s = g.createRadialGradient(x, y + 2, 1, x, y, 11); s.addColorStop(0, '#000'); s.addColorStop(.75, '#0a0807'); s.addColorStop(1, '#0a080700'); g.fillStyle = s; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill() } }));
}
// the long lit picture above the pins: hills at dusk
function maskArt() { return texture(canvas(2048, 256, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#1b2350'); s.addColorStop(.45, '#a4476a'); s.addColorStop(.8, '#f39a5a'); s.addColorStop(1, '#ffd08a'); g.fillStyle = s; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,250,230,${rnd(.2, .8)})`; g.beginPath(); g.arc(rnd(w), rnd(h * .4), rnd(.4, 1.3), 0, 7); g.fill() } g.fillStyle = '#fff1cf'; g.beginPath(); g.arc(w * .62, h * .42, 30, 0, 7); g.fill();
  ['#7d3a63', '#562c55', '#331e42', '#1a1128'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); const o = rnd(20); for (let x = 0; x <= w; x += 4) g.lineTo(x, h * (.5 + k * .125) - 34 * (noise3(x * .006 * (1 + k * .3) + o, k, 1) - .4) - 9 * noise3(x * .04 + o, k, 2)); g.lineTo(w, h); g.fill() }); g.fillStyle = '#0e0a18'; for (let x = 0; x < w; x += rnd(9, 30)) { const b = h * rnd(.93, 1), t = rnd(18, 46); g.beginPath(); g.moveTo(x, b - t); g.quadraticCurveTo(x + 3, b - t * .4, x + t * .24, b); g.lineTo(x - t * .24, b); g.quadraticCurveTo(x - 3, b - t * .4, x, b - t); g.fill() } })) }

function sound(k, v) {
  // one recording holds the whole crash, so it plays once a roll
  if (k === 'pin' && play('pins', .45 + v * .55, 1, 4) || k === 'gutter' && play('gutter', .8, 1, 2)) return;
  if (k === 'pin') { noise(.045, .25 + v * .6, 'bandpass', 1500 + rnd(900), 900, 1.6); tone(620 + rnd(420), .07, .1 + v * .28, 'triangle', 0, 380); if (v > .5) noise(.22, v * .25, 'lowpass', 900, 200) }
  else if (k === 'drop') { noise(.12, .5 * v + .15, 'lowpass', 380, 90); tone(88, .14, .5 * v + .1, 'sine', 0, 52) } else if (k === 'gutter') { noise(.3, .4, 'lowpass', 500, 140); tone(120, .25, .3, 'sine', 0, 70) }
  else if (k === 'rail') { noise(.08, .35, 'lowpass', 800, 250); tone(190, .1, .25, 'sine', 0, 120) } else if (k === 'pit') { noise(.35, .5 * v + .1, 'lowpass', 300, 70); tone(60, .3, .5 * v, 'sine', 0, 38) }
}
// where the ball hand is during the run-up and swing, in the bowler's own space: [time, x, y, z]
const ARM = [[0, -.09, 1.03, .33], [.2, -.2, .92, .5], [.42, -.28, .82, .1], [.72, -.3, 1.12, -.56], [.9, -.28, .8, -.16], [1, -.27, .56, .36], [1.14, -.24, 1, .62], [1.36, -.16, 1.55, .46], [2.2, -.2, 1.2, .3]];
const reach = t => { let i = 1; while (i < ARM.length - 1 && t > ARM[i][0]) i++; const [a, b] = [ARM[i - 1], ARM[i]], u = smooth((t - a[0]) / (b[0] - a[0])); return V(lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)) };

// ---------- the game ----------
export async function start(ctx) {
  const { ui, el, players, pad, padSet, snd } = ctx, W = world(ctx, { env: 'studio', bg: false, fov: 30, exposure: .95 }), { scene, camera } = W, junk = []; scene.background = new THREE.Color(0x0a0706); let gone = false;
  const keep = (...l) => { junk.push(...l); return l[0] }, std = o => keep(new THREE.MeshStandardMaterial(o)), phys = o => keep(new THREE.MeshPhysicalMaterial(o));
  const [panel, dark] = await Promise.all([surface('wood', 9, 1.6, {}), surface('wood', 1.2, .5, { color: 0x6d4630 }), W.ready]); panel.map = null; panel.color.set(0x5b8def); dark.map = null; dark.color.set(0x3a4fa8); keep(panel, dark); scene.environmentIntensity = .42;
  scene.add(new THREE.HemisphereLight(0xffe6c8, 0x6a4c34, 1.15)); const lamp = sun(scene, V(-2, 7, 4), { span: 4.2, power: 1.9 }); lamp.shadow.camera.far = 24; lamp.shadow.camera.updateProjectionMatrix(); lamp.shadow.radius = 5;
  for (const x of [-PITCH * 1.5, 0, PITCH * 1.5]) { const l = new THREE.PointLight(0xfff0d8, x ? 3.5 : 4.5, 5, 1.6); l.position.set(x, .95, HEAD + .15); scene.add(l) }
  const inst = (g, m, xs, y, z, sh = false) => { const o = new THREE.InstancedMesh(g, m, xs.length), t = new THREE.Matrix4(); xs.forEach((x, i) => o.setMatrixAt(i, t.makeTranslation(x, y, z))); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = true; return o };
  // the lanes are slightly see-through and a mirrored alley stands underneath, so the polish shows real reflections
  const laneTex = keep(laneArt()), gloss = phys({ map: laneTex, roughness: .34, clearcoat: .8, clearcoatRoughness: .07, transparent: true, envMapIntensity: .6 });
  gloss.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float glance = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); diffuseColor.a = mix(.98, .68, glance);\n#include <opaque_fragment>') };
  scene.add(inst(new THREE.PlaneGeometry(LANE * 2, LEN).rotateX(-Math.PI / 2), gloss, LANES.map(i => i * PITCH), 0, -LEN / 2));
  const gutter = new THREE.PlaneGeometry(GUT, LEN, 14, 1).rotateX(-Math.PI / 2); { const p = gutter.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / GUT * 2; p.setY(i, -.1 * Math.pow(Math.max(0, 1 - u * u), .24)) } gutter.computeVertexNormals() } scene.add(inst(gutter, std({ color: 0x3b4a86, roughness: .32, metalness: .25 }), LANES.flatMap(i => [i * PITCH - LANE - GUT / 2, i * PITCH + LANE + GUT / 2]), 0, -LEN / 2));
  const gap = PITCH - WALL * 2, cap = new THREE.Shape(); cap.moveTo(-gap / 2, -.1); cap.lineTo(-gap / 2, .012); cap.quadraticCurveTo(-gap / 2, .035, -gap / 2 + .03, .036); cap.lineTo(gap / 2 - .03, .036); cap.quadraticCurveTo(gap / 2, .035, gap / 2, .012); cap.lineTo(gap / 2, -.1); const between = LANES.slice(1).map(i => (i - .5) * PITCH); dark.roughness = .5; const capG = new THREE.ExtrudeGeometry(cap, { depth: LEN, bevelEnabled: false, curveSegments: 8 }), ledge = phys({ color: 0xff8f5a, roughness: .35, clearcoat: .6, clearcoatRoughness: .2 }); scene.add(inst(capG, ledge, [...between, -3.5 * PITCH, 3.5 * PITCH], 0, -LEN));
  // the run-up floor, with its rows of dots
  const floorTex = keep(texture(canvas(1024, 1024, (g, w, h) => { boards(g, w, h, 34, 5, () => [224, 181, 126]); g.fillStyle = '#4a2410'; for (const d of [.62, 3.66, 4.5]) for (let k = -3; k <= 3; k++) { g.beginPath(); g.ellipse(w / 2 + k * .1318 / PITCH * w, d / 5 * h, .013 / PITCH * w, .013 / 5 * h, 0, 0, 7); g.fill() } g.fillStyle = '#15100c'; g.fillRect(0, 0, w, h * .008) }))); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(9, 2); floorTex.offset.set(0, 0);
  scene.add(mesh(new THREE.PlaneGeometry(PITCH * 9, 10).rotateX(-Math.PI / 2), phys({ map: floorTex, roughness: .4, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: .7 }), 0, 0, 5, false));

  // everything that is reflected: ceiling lights, the lit picture, the pin decks
  const hall = new THREE.Group(), wide = PITCH * 7 + .8, glow = c => keep(new THREE.MeshBasicMaterial({ color: c, toneMapped: false })), warm = glow(0xffd9a0), cool = glow(0xfff4e2);
  hall.add(mesh(new THREE.PlaneGeometry(wide, 1.15, 1, 1), keep(new THREE.MeshBasicMaterial({ map: keep(maskArt()), color: 0xd8d8d8 })), 0, 1.31, -17.35, false)); const chrome = std({ color: 0xc9c5bd, metalness: 1, roughness: .22 }); for (const y of [.73, 1.89]) hall.add(mesh(new THREE.CapsuleGeometry(.022, wide, 6, 14).rotateZ(Math.PI / 2), chrome, 0, y, -17.33, false));
  hall.add(mesh(new THREE.PlaneGeometry(wide, 1.7), panel, 0, 2.65, -17.4, false)); hall.add(mesh(new THREE.CapsuleGeometry(.02, wide, 4, 10).rotateZ(Math.PI / 2), warm, 0, 1.99, -17.34, false));
  const curtain = new THREE.PlaneGeometry(wide, 1.5, 420, 1); { const p = curtain.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 42) * .025); curtain.computeVertexNormals() } hall.add(mesh(curtain, std({ color: 0x30407f, roughness: .95 }), 0, .4, BACK - .06, false));
  const side = new THREE.Shape(); side.moveTo(-2.75, -.32); side.lineTo(-2.75, 1.1); side.lineTo(-.15, 1.1); side.quadraticCurveTo(0, 1.1, 0, .95); side.lineTo(0, .14); side.quadraticCurveTo(0, .03, -.14, .03); side.lineTo(-.9, -.32); const wing = new THREE.ExtrudeGeometry(side, { depth: gap - .02, bevelEnabled: true, bevelSize: .01, bevelThickness: .01, bevelSegments: 3 }).rotateY(-Math.PI / 2).translate(gap / 2 - .01, 0, 0), wings = inst(wing, std({ color: 0xffd76a, roughness: .55 }), [...between, -3.5 * PITCH, 3.5 * PITCH], 0, -17.42); hall.add(wings);
  for (let k = 0; k < 6; k++) { const z = 1 - k * 3.4; hall.add(inst(new THREE.CapsuleGeometry(.03, .8, 6, 12).rotateZ(Math.PI / 2), k % 2 ? warm : cool, LANES.map(i => i * PITCH), 3.02, z)) } for (const s of [1, -1]) { const w = mesh(new THREE.PlaneGeometry(28, 3.4), panel, s * wide / 2, 1.6, -6, false); w.rotation.y = -s * Math.PI / 2; hall.add(w); for (const y of [.35, 2.75]) hall.add(mesh(new THREE.CapsuleGeometry(.018, 27, 4, 8).rotateX(Math.PI / 2), warm, s * (wide / 2 - .05), y, -6, false)) }
  scene.add(hall); const under = new THREE.Group(); under.scale.y = -1; under.add(hall.clone()); scene.add(under);
  const roof = std({ color: 0x2b3a80, roughness: .95, side: THREE.DoubleSide }); scene.add(mesh(new THREE.PlaneGeometry(wide, 32).rotateX(Math.PI / 2), roof, 0, 3.3, -6, false)); { const s = new THREE.Shape(); s.moveTo(-.09, .3); s.lineTo(-.09, .04); s.quadraticCurveTo(-.09, 0, -.05, 0); s.lineTo(.05, 0); s.quadraticCurveTo(.09, 0, .09, .04); s.lineTo(.09, .3); const g = new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-wide / 2, 0, 0); for (let k = 0; k < 6; k++) scene.add(mesh(g, dark, 0, 3, -.7 - k * 3.4, false)) }

  // pins: ours, and full racks on the other lanes
  const pinG = pinShape(), pinM = phys({ map: keep(pinArt()), roughness: .3, clearcoat: .9, clearcoatRoughness: .12, envMapIntensity: .8 }), pins = new THREE.InstancedMesh(pinG, pinM, 10), pins2 = new THREE.InstancedMesh(pinG, pinM, 10); pins.castShadow = pins.receiveShadow = true; pins.frustumCulled = pins2.frustumCulled = false; scene.add(pins); under.add(pins2);
  { const xs = LANES.filter(i => i).flatMap(i => SPOTS.map(p => [p[0] + i * PITCH, p[1]])), a = new THREE.InstancedMesh(pinG, pinM, xs.length), t = new THREE.Matrix4(); xs.forEach(([x, z], i) => a.setMatrixAt(i, t.makeTranslation(x, COM, z))); a.frustumCulled = false; const b = new THREE.InstancedMesh(pinG, pinM, xs.length); b.instanceMatrix = a.instanceMatrix; b.frustumCulled = false; scene.add(a); under.add(b) }
  // the sweep bar, and the padded rails that rise for players with extra help
  const barS = new THREE.Shape(); barS.absarc(-WALL + .09, 0, .07, Math.PI / 2, Math.PI * 1.5); barS.absarc(WALL - .09, 0, .07, -Math.PI / 2, Math.PI / 2); const sweep = mesh(new THREE.ExtrudeGeometry(barS, { depth: .035, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 4, curveSegments: 14 }), phys({ color: 0x8e1f1b, roughness: .35, clearcoat: 1 }), 0, 1, HEAD + .45); scene.add(sweep);
  const railM = phys({ color: 0xd9a441, roughness: .4, clearcoat: .5 }), rails = [-1, 1].map(s => { const o = mesh(new THREE.CapsuleGeometry(.032, LEN - .6, 8, 18).rotateX(Math.PI / 2), railM, s * (LANE + .045), -.1, -LEN / 2); scene.add(o); return o });
  // the ball return beside the lane
  const hood = new THREE.Shape(); hood.moveTo(-.34, 0); hood.lineTo(-.34, .3); hood.bezierCurveTo(-.34, .55, -.2, .66, 0, .66); hood.bezierCurveTo(.22, .66, .34, .5, .34, .28); hood.lineTo(.34, 0); const back = new THREE.Group(), shell = phys({ color: 0x2f3f8a, roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }); back.add(mesh(new THREE.ExtrudeGeometry(hood, { depth: .3, bevelEnabled: true, bevelSize: .04, bevelThickness: .05, bevelSegments: 8, curveSegments: 24 }).rotateY(Math.PI / 2).translate(-.15, 0, 0), shell, 0, 0, 0)); for (const s of [1, -1]) { const p = new THREE.CatmullRomCurve3([V(s * .085, .4, .3), V(s * .085, .44, .5), V(s * .085, .44, 1.75), V(s * .085, .47, 1.86), V(s * .03, .5, 1.92), V(0, .505, 1.93)]); back.add(mesh(new THREE.TubeGeometry(p, 50, .013, 10), chrome)) } back.add(mesh(new THREE.LatheGeometry([[.001, 0], [.16, 0], [.165, .012], [.15, .03], [.05, .05], [.036, .09], [.034, .4], [.05, .42]].map(p => new THREE.Vector2(...p)), 40), chrome, 0, 0, 1.62)); back.position.set(-PITCH / 2 - .12, 0, .75); scene.add(back);

  // behind the bowlers: a panelled wall with shelves of house balls
  const rear = mesh(new THREE.PlaneGeometry(wide, 3.4), panel, 0, 1.6, 9.6, false); rear.rotation.y = Math.PI; scene.add(rear); { const M = 78, house = new THREE.InstancedMesh(new THREE.SphereGeometry(R, 28, 20), phys({ map: keep(ballArt('#d9d5cc', 9)), roughness: .2, clearcoat: 1 }), M), t = new THREE.Object3D(), tint = ['#b3322a', '#2b5fa8', '#d9a42c', '#2f8050', '#6a4299', '#23262c', '#c9628e', '#d8d3c6']; for (let k = 0; k < M; k++) { const row = Math.floor(k / 26); t.position.set((k % 26 - 12.5) * .27 + (row % 2) * .05, .42 + row * .42, 9.3); t.rotation.set(rnd(6), rnd(6), rnd(6)); t.updateMatrix(); house.setMatrixAt(k, t.matrix); house.setColorAt(k, new THREE.Color(tint[Math.floor(rnd(8))])) } house.receiveShadow = true; house.frustumCulled = false; scene.add(house); for (let row = 0; row < 3; row++) for (const z of [9.21, 9.39]) scene.add(mesh(new THREE.CapsuleGeometry(.014, 7.2, 4, 10).rotateZ(Math.PI / 2), chrome, 0, .33 + row * .42, z, false)); for (const x of [-3.62, 3.62]) for (const z of [9.21, 9.39]) scene.add(mesh(new THREE.CapsuleGeometry(.018, 1.35, 4, 12), chrome, x, .68, z, false)); scene.add(mesh(new THREE.CapsuleGeometry(.018, 7.6, 4, 10).rotateZ(Math.PI / 2), warm, 0, 1.75, 9.54, false)) }

  // ---------- players ----------
  const ballG = new THREE.SphereGeometry(R, 56, 40), N = ctx.test ? 2 : players.length <= 2 ? 5 : players.length <= 4 ? 4 : 3, men = [];
  for (const [i, p] of players.entries()) { const a = await Athlete.make(i % 2 ? 'f' : 'm', p.color); if (gone) return { frame() {}, dispose() {} }; a.fists(.35); a.root.rotation.y = Math.PI; a.root.visible = false; scene.add(a.root); const m = phys({ map: keep(ballArt(p.color, i + 1)), roughness: .16, clearcoat: 1, clearcoatRoughness: .03 }), spare = mesh(ballG, m, 0, .56, .62 + i * .218); if (i < 6) back.add(spare); men.push({ p, a, m, spare, rolls: [], gut: 0, x: .25, aim: -.05, off: rnd(6), mode: '' }) }
  const ball = mesh(ballG, men[0].m), ball2 = new THREE.Mesh(ballG, men[0].m); scene.add(ball); under.add(ball2);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(.035, 1, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -.5), keep(new THREE.MeshBasicMaterial({ map: keep(texture(canvas(8, 512, (g, w, h) => { for (let y = 0; y < h; y += 26) { g.fillStyle = `rgba(255,255,255,${.25 + .75 * y / h})`; g.fillRect(0, y, w, 14) } }))), transparent: true, depthWrite: false, toneMapped: false }))); line.position.y = .004; line.renderOrder = 3; scene.add(line);

  // ---------- what is on the screen ----------
  const css = el('style', '', `.bowling-board{left:1.4rem;top:1.4rem;background:linear-gradient(#10172e,#0a0f20);border:.28rem solid #23262f;border-radius:.7rem;box-shadow:0 .8rem 1.6rem #000a;padding:.5rem;display:grid;gap:.22rem;font-variant-numeric:tabular-nums;text-shadow:none}
.bowling-row{display:grid;grid-template-columns:8.2rem repeat(var(--n),4.6rem) 4.6rem;gap:.22rem;align-items:stretch;border-radius:.35rem;border-left:.45rem solid var(--c);background:#1a2342}.bowling-row.on{background:#33437c;box-shadow:0 0 0 .16rem #ffd27a}.bowling-row b{font-size:1.45rem;padding:.35rem .5rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;align-self:center}.bowling-row em{font-style:normal;font-weight:900;font-size:1.75rem;text-align:center;align-self:center;color:#ffd27a}
.bowling-f{background:#0c1226;display:grid;grid-template-rows:1.5rem 1.5rem;text-align:center;font-weight:700}.bowling-f span{display:flex;justify-content:flex-end;font-size:1.35rem;line-height:1.5rem}.bowling-f span i{font-style:normal;flex:1;text-align:center;background:#ffffff14;margin-left:.12rem}.bowling-f small{font-size:1.25rem;line-height:1.4rem;color:#cfd8f5}.bowling-few .bowling-f span{font-size:1.5rem;line-height:1.7rem}.bowling-few .bowling-f{grid-template-rows:1.7rem 1.75rem}.bowling-few .bowling-f small{font-size:1.45rem;line-height:1.7rem}
.bowling-now{left:50%;bottom:1.6rem;transform:translateX(-50%);display:flex;gap:1.3rem;align-items:center;background:#120d09d9;border-radius:1rem;padding:.7rem 1.5rem;border-bottom:.4rem solid var(--c);font-weight:900;font-size:2.1rem;white-space:nowrap}.bowling-now svg{height:4.4rem;display:block}.bowling-now u{text-decoration:none;font-size:2.4rem;min-width:3.2rem;text-align:center;color:#ffd27a;font-variant-numeric:tabular-nums}
.bowling-say{left:0;right:0;top:64%;text-align:center;font-weight:900;font-size:7.4rem;line-height:1;transition:transform .18s cubic-bezier(.2,1.6,.4,1),opacity .15s;opacity:0;transform:scale(.7);pointer-events:none!important}.bowling-say.show{opacity:1;transform:none}`);
  const board = el('div', 'hud bowling-board' + (players.length < 5 ? ' bowling-few' : '')), now = el('div', 'hud bowling-now'), say = el('div', 'hud bowling-say'), rack = el('div'), who = el('span'), clockE = el('u'); board.style.setProperty('--n', N); now.append(rack, who, clockE); ui.append(css, board, now, say); let sayT; const shout = (t, c = '#fff', ms = 1500) => { say.textContent = t; say.style.color = c; say.classList.add('show'); clearTimeout(sayT); sayT = setTimeout(() => say.classList.remove('show'), ms) };
  function table() { board.replaceChildren(...men.map(m => { const c = card(m.rolls, N), r = el('div', 'bowling-row' + (m === man ? ' on' : '')); r.style.setProperty('--c', m.p.color); r.append(el('b', '', m.p.name)); c.frames.forEach((f, i) => { const b = el('div', 'bowling-f'), s = el('span'); for (let k = 0; k < (i === N - 1 ? 3 : 2); k++) s.append(el('i', '', f.marks[k] || '\u00a0')); b.append(s, el('small', '', f.total ?? '\u00a0')); r.append(b) }); r.append(el('em', '', c.total)); return r })) }
  const mask = () => spots.reduce((a, p, i) => a | (p ? 1 << i : 0), 0), dots = () => { rack.innerHTML = '<svg viewBox="0 0 80 66">' + SPOTS.map(([x, z], i) => `<circle cx="${40 + x / .1524 * 10}" cy="${58 + (z - HEAD) / .264 * 16}" r="6.6" fill="${spots[i] ? '#fff' : '#ffffff26'}"/>`).join('') + '</svg>' };

  // ---------- turns ----------
  let clock = 0, st = '', until = 0, f = 0, i = 0, man = men[0], spots = SPOTS.map(p => [...p]), sim = null, ghost = null, reset = null, wish = null, run = 0, acc = 0, slow = 0, slowed = false, camAt = 'aim', cut = true, cheer = false, over = false, rumble = 0;
  const next = () => { let a = f, b = i + 1; if (b >= men.length) { b = 0; a++ } return a < N ? men[b] : null }, name = m => m.p.name;
  function controls() {
    const n = next(); for (const m of men) { const go = m === man && st === 'aim', use = m === man || m === n; if (use) { const o = { go, up: m === man ? mask() : 1023, title: go ? (m.rolls.length && spots.some(p => !p) ? 'Knock down the rest' : 'Your roll') : m === man ? 'Rolling' : `You are after ${name(man)}` }; if (m.mode === 'bowl') padSet(m.p, o); else { m.mode = 'bowl'; pad(m.p, 'custom', { pad: 'bowling', x: m.x, a: m.aim, ...o }) } } else if (m.mode !== 'wait') { m.mode = 'wait'; const c = card(m.rolls, N); pad(m.p, 'wait', { title: c.done ? 'All done' : 'Good rolling', text: c.done ? `You scored ${c.total}. Watch the rest on the TV.` : `Your score so far is ${c.total}. Your next turn is coming up.` }) } }
  }
  function turn() {
    st = 'aim'; wish = null; sim = ghost = null; cheer = false; camAt = 'aim'; cut = true; run = 0; until = clock + (ctx.test ? 5 : !man.p.on ? 1.5 : clock < 240 ? 20 : clock < 330 ? 12 : 8); say.classList.remove('show'); ball.material = ball2.material = man.m; for (const m of men) { m.a.root.visible = m === man || m === next(); m.spare.visible = m !== man; m.a.phase = 0 } who.textContent = `${name(man)}, roll!`; now.style.setProperty('--c', man.p.color); table(); dots(); controls(); ctx.buzz(man.p, 80);
  }
  function roll(p, s) { if (st !== 'aim' || wish) return; wish = { p, s } }
  function begin() { st = 'run'; run = 0; controls(); snd.whoosh() }
  const totals = () => men.map(m => m.rolls.reduce((a, v) => a + v, 0));
  function letGo(at) {
    const best = Math.max(...totals()), mine = man.rolls.reduce((a, v) => a + v, 0), help = man.p.kid ? .6 : best - mine >= 20 ? .25 : 0, o = release({ x: man.x, a: man.aim, ...wish }, help, spots, man.p.on ? rnd(-1, 1) : 0); sim = new Sim(spots, man.p.kid); sim.roll({ ...o, y: Math.max(R, at.y), z: at.z }); ghost = sim.clone(); st = 'roll'; camAt = 'roll'; acc = 0; slow = 0; slowed = false; now.style.visibility = 'hidden';
  }
  function result() {
    const all = spots.filter(Boolean).length, n = sim.fallen, first = all === 10; man.rolls.push(n); if (!n && sim.ball.gut) man.gut++; spots = sim.pins.map(p => p && !p.down ? [p.x, p.z] : null); const c = card(man.rolls, N), fr = c.frames[f], old = sim.pins; st = 'show'; sim.pins = old.map(p => p?.down ? p : null);   // fallen pins keep tumbling until they are swept away
    const strike = first && n === 10, spare = !first && n === all; cheer = strike;
    shout(strike ? 'Strike!' : spare ? 'Spare!' : n ? (n === 1 ? '1 pin' : `${n} pins`) : sim.ball.gut ? 'Gutter ball' : 'Missed', strike || spare ? '#ffd27a' : '#fff', strike ? 2000 : 1100); if (strike) { snd.win(); snd.clap(1.4) } else if (spare) { snd.good(); snd.clap(.7) } else if (n > 6) snd.clap(.4); else if (!n) snd.bad(); ctx.buzz(man.p, strike ? 300 : 60);
    until = clock + (ctx.test ? .5 : strike ? 1.75 : .65); const fresh = fr.done || !spots.some(Boolean); if (fresh) spots = SPOTS.map(p => [...p]); reset = { t: 0, old, fresh, sim }; table();
  }
  function advance() {
    if (card(man.rolls, N).frames[f].done) { i++; if (i >= men.length) { i = 0; f++ } if (f >= N) { over = true; st = 'over'; const by = new Map(); for (const m of men) { const t = card(m.rolls, N).total; by.set(t, [...(by.get(t) || []), m.p]) } const l = [...by].sort((a, b) => b[0] - a[0]); shout(l[0][1].length > 1 ? 'It is a tie!' : `${l[0][1][0].name} wins with ${l[0][0]}`, '#ffd27a', 4000); man = { rolls: [] }; table(); const of = p => men.find(m => m.p === p), marks = (p, k) => card(of(p).rolls, N).frames.reduce((a, f) => a + f.marks.filter(x => x === k).length, 0); return ctx.end(l.map(x => x[1]), { note: `${N} frames`, cols: [['Score', p => card(of(p).rolls, N).total], ['Strikes', p => marks(p, 'X')], ['Spares', p => marks(p, '/')], ['Pins knocked down', p => card(of(p).rolls, N).pins], ['Gutter balls', p => of(p).gut, { low: true }]] }) } man = men[i] } now.style.visibility = ''; turn();
  }

  // ---------- drawing ----------
  const o3 = new THREE.Object3D(), hide = new THREE.Matrix4().makeScale(0, 0, 0), sweepAt = t => t < .5 ? HEAD + .45 : t < 1.1 ? lerp(HEAD + .45, DECK - .1, smooth((t - .5) / .6)) : lerp(DECK - .1, HEAD + .45, smooth((t - 1.15) / .45)), hang = t => t < 1.25 ? smooth((t - .22) / .3) : 1 - smooth((t - 1.25) / .5);
  function drawPins() {
    for (let k = 0; k < 10; k++) { let p = sim && st !== 'show' ? sim.pins[k] : null, ok = !!p; if (p) { o3.position.set(p.x, p.y, p.z); o3.quaternion.set(p.qx, p.qy, p.qz, p.qw) }
      else if (st !== 'roll') { const t = reset ? reset.t : 9, s = spots[k], old = reset?.old[k]; if (old && t < 1.15 && (old.down || reset.fresh)) { ok = true; const z = Math.min(old.z, sweepAt(t) - .06), push = old.z - z; o3.position.set(old.x, old.y, z); o3.quaternion.set(old.qx, old.qy, old.qz, old.qw); if (!old.down && push > 0) { const a = Math.min(1.5, push * 4); o3.rotateOnWorldAxis(X, -a); o3.position.y = lerp(COM, .06, a / 1.5) } if (z < DECK - .02) o3.position.y = Math.min(o3.position.y, lerp(o3.position.y, -.2, clamp((DECK - z) / .1, 0, 1))) } else if (s && (t > 1.15 || !reset.fresh)) { ok = true; o3.position.set(s[0], COM + hang(t) * .8, s[1]); o3.quaternion.identity() } }
      if (ok) { o3.updateMatrix(); pins.setMatrixAt(k, o3.matrix) } else pins.setMatrixAt(k, hide); pins2.setMatrixAt(k, ok && o3.position.y > .03 && o3.position.z > DECK ? o3.matrix : hide) }   // no reflection of what lies below the lane
   
    pins.instanceMatrix.needsUpdate = pins2.instanceMatrix.needsUpdate = true; const t = reset ? reset.t : 9; sweep.position.set(0, t < .3 ? lerp(1.05, .1, smooth(t / .28)) : t < 1.75 ? .1 : lerp(.1, 1.05, smooth((t - 1.75) / .3)), sweepAt(t)); sweep.visible = t < 2.1;
  }
  const X = V(1, 0, 0), RUN = 1, look = V(0, 1, -8), eye = V(0, 2, 8), v = V(), w = V();
  function drawBowler(dt) {
    const a = man.a; if (!a) return; const rx = man.x * .4 + .27, t = run / RUN; let o;
    if (st === 'aim') { a.root.position.set(rx - .1, 0, 3.75); o = a.gait(dt, 0); const s = Math.sin(clock * 1.7) * .006; o.feet = [{ x: .1, y: 0, z: .06, pitch: 0 }, { x: -.1, y: 0, z: -.05, pitch: 0 }]; o.drop = .07 + s; o.lean = .1; o.hands = [V(.13, 1.0 + s, .66), V(-.16, .98 + s, .64)]; ball.position.set(-.02, 1.1 + s, .74); a.pose(o); a.root.updateMatrixWorld(true); a.root.localToWorld(ball.position); ball.rotation.set(.3, 1.2, 0) }
    else { const g = Math.min(1, t), z = lerp(3.75, .42, g * (.72 + .28 * g)); a.root.position.set(lerp(rx - .1, rx, smooth(g * 2)), 0, z); o = a.gait(dt, t < .84 ? 3 : 0, 1, .1); const e = smooth((t - .72) / .26), h = reach(t); o.drop = lerp(o.drop, .3, e) - smooth((t - 1.35) / .8) * .2; o.lean = lerp(.2, .62, e) - smooth((t - 1.3) / .8) * .45; o.twist = lerp(0, -.12, e); const F = [{ x: .06, y: 0, z: .34, pitch: 0 }, { x: .2, y: .06, z: -.55, pitch: .7 }]; o.feet = o.feet.map((q, k) => ({ x: lerp(q.x, F[k].x, e), y: lerp(q.y, F[k].y, e), z: lerp(q.z, F[k].z, e), pitch: lerp(q.pitch, F[k].pitch, e) })); o.hands = [V(lerp(.2, .52, smooth(t * 1.6)), lerp(1.08, 1, t), lerp(.36, .05, smooth(t * 1.6))), h]; if (t < .22) o.hands[0].lerp(V(.13, 1.0, .66), 1 - t / .22);
      if (cheer && camAt === 'cheer') { const b = Math.abs(Math.sin(clock * 5)); o = a.gait(dt, 0); o.drop = .04 + (1 - b) * .05; o.hands = [V(.34, 1.88 + b * .06, .1), V(-.34, 1.88 + b * .06, .1)]; o.lean = -.05 } a.pose(o); if (t < 1 && st === 'run') { a.root.updateMatrixWorld(true); const q = a.at('RHand'), d = q.clone().sub(a.at('RForearm')).normalize(); ball.position.copy(t < .2 ? V(-.02, 1.1, .74).lerp(q.addScaledVector(d, .13), t / .2) : q.addScaledVector(d, .13)); a.root.localToWorld(ball.position) } }
    const n = next(); if (n && n !== man) { n.a.root.position.set(2.5, 0, 1.6); n.a.root.rotation.y = Math.PI + .45; const q = n.a.gait(dt, 0), b = st === 'show' && cheer ? .05 + Math.abs(Math.sin(clock * 7)) * .12 : 0; q.feet[0].z = .05; if (b) q.hands = [V(b, 1.25, .34), V(-b, 1.25, .34)]; else q.hands = [V(.23, .84, .1), V(-.23, .84, .1)]; q.drop = .02 + Math.sin(clock * 1.5 + n.off) * .005; n.a.pose(q) } man.a.root.rotation.y = Math.PI;
  }
  function film(dt) {
    const b = ball.position; if (camAt === 'aim') { v.set(man.x * .2 - .25, 2.9, 8.7); w.set(man.x * .12, .1, -6) } else if (camAt === 'roll') { const z = Math.max(b.z + 3.6, HEAD + 2.9), k = clamp((-b.z - 9) / 8, 0, 1); v.set(lerp(b.x * .5 + .25, .5, k), lerp(1.35, .98, k), z); w.set(b.x * .4 * (1 - k), lerp(.2, .22, k), Math.max(b.z - 3, HEAD - .45)) } else { v.set(-.5, 1.35, -3.3); w.set(man.x * .4 + .2, 1.25, .5) }
    const k = cut ? 1 : 1 - Math.exp(-dt * (camAt === 'roll' ? 6 : 3)); eye.lerp(v, k); look.lerp(w, k); cut = false; camera.position.copy(eye); camera.lookAt(look); const c = camAt === 'roll' ? V(0, 0, Math.max(b.z, HEAD) - .2) : V(0, 0, 2); lamp.target.position.copy(c); lamp.position.set(c.x - 1.8, 7, c.z + 3.2);
  }
  function tick(dt) {
    clock += dt; if (reset) { reset.t += dt; if (reset.t < 1.1) { reset.acc = Math.min((reset.acc || 0) + dt, .06); while (reset.acc >= STEP) { reset.sim.step(); reset.acc -= STEP } for (const [k, q] of reset.sim.hits.splice(0).slice(0, 3)) sound(k, q) } if (reset.t > 2.2) reset = null }
    if (st === 'aim') { const left = until - clock; clockE.textContent = Math.max(0, Math.ceil(left)); if (!wish && left <= 0) roll(.4, 0); if (wish && (!reset || reset.t > .8)) begin() }
    else if (st === 'run') { run += dt; if (run >= RUN) letGo(ball.position) }
    else if (st === 'roll') {
      run += dt; if (ghost && !ghost.done) for (let k = 0; k < 60 && !ghost.done; k++) ghost.step(); const b = sim.ball; if (!slowed && ghost.done && ghost.fallen === 10 && b.z < HEAD + .55) { slowed = true; slow = 1.3 } let rate = 1; if (slow > 0) { slow -= dt; rate = slow > .25 ? .24 : lerp(1, .24, Math.max(0, slow) / .25) }
      acc = Math.min(acc + dt * rate, .06); while (acc >= STEP && !sim.done) { sim.step(); acc -= STEP } for (const [k, q] of sim.hits.splice(0).sort((a, c) => c[1] - a[1]).slice(0, 5)) sound(k, q); ball.position.set(b.x, b.y, b.z); ball.quaternion.set(b.qx, b.qy, b.qz, b.qw);
      if (b.z > DECK && (rumble -= dt) < 0) { rumble = .09; const k = Math.hypot(b.vx, b.vz) / 9; noise(.2, .1 + k * .14, 'lowpass', b.gut ? 420 : 210 + k * 90, 150, 1, 0, .05) } if (sim.done) result();
    } else if (st === 'show') { run += dt; if (cheer && camAt !== 'cheer' && until - clock < 1.15) { camAt = 'cheer'; cut = true } if (clock > until) advance() }
  }
  turn();
  return {
    men, scene, camera, get state() { return { st, f, i, clock, spots, over, man, sim, reset } }, roll: (p, s) => roll(p, s), film: (m) => { camAt = m; cut = true },
    frame(dt) {
      W.pace(dt); if (!over) tick(dt); drawPins(); if (man.a) drawBowler(dt); ball.visible = st !== 'show' && st !== 'over' && !(sim && ball.position.z < DECK - .5); ball2.visible = ball.visible && ball.position.z < .1 && ball.position.z > DECK && ball.position.y > R * .95; ball2.position.copy(ball.position); ball2.quaternion.copy(ball.quaternion);
      line.visible = st === 'aim'; if (line.visible) { const x = man.x * .4, dx = man.aim * .5 - x; line.position.x = x; line.rotation.y = -Math.atan2(dx, -HEAD); line.scale.set(1, 1, 13); line.position.z = -.1 }
      const up = man.p?.kid ? .085 : -.09; for (const r of rails) { r.position.y += (up - r.position.y) * Math.min(1, dt * 7); r.visible = r.position.y > -.07 } film(dt); W.render();
    },
    input(p, d) { const m = men.find(q => q.p === p); if (!m || m === man && st !== 'aim' || m !== man && m !== next()) return; const x = Number(d.x), a = Number(d.a); if ((d.k === 'aim' || d.k === 'roll') && Number.isFinite(x) && Number.isFinite(a) && !wish) { m.x = clamp(x, -1, 1); m.aim = clamp(a, -1, 1) } if (d.k === 'roll' && m === man) roll(clamp(Number(d.p) || 0, 0, 1), clamp(Number(d.s) || 0, -1, 1)) },
    left(p) { if (man.p === p && st === 'aim') until = Math.min(until, clock + 1.5) },
    back(p) { const m = men.find(q => q.p === p); if (m) { m.mode = ''; if (!over) controls() } },
    dispose() { gone = true; clearTimeout(sayT); for (const o of junk) o.dispose(); W.dispose() },
  };
}
