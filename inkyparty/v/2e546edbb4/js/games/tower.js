// Inky Tower: every Inky flies to and fro over their own tower with a storey in their tentacles. One tap drops it. What hangs over the
// edge is cut off, so the next storey is narrower; a perfect drop makes it a little wider again. Three rounds: plain, gulls, and wind.
// All storeys are drawn at once: one rounded box that the graphics card stretches, with windows painted on in the shader.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { THREE, V, clamp, lerp, rnd, world, sun, surface, mesh, outline, trees, instanced, Athlete } from '../kit.js';
import { COLORS } from '../inky.js';
import { tone as beep } from '../sound.js';

const TAU = Math.PI * 2, H = .8, DEEP = 1.9, BASE = .6, GAP = 1.55, FALL = 26, MAX = 900, LAG = .05;
const ROUNDS = [{ title: 'Build it high' }, { title: 'Mind the gulls', sub: 'Three perfect drops send a gull to a rival', gulls: true }, { title: 'Here comes the wind', sub: 'It pushes your block as it falls', gulls: true, wind: true }];
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };
const bell = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73;   // a random number round 0, mostly between -1 and 1

export async function start(ctx) {
  const { ui, el, players, pad, padSet, snd } = ctx, S = world(ctx, { fov: 26, sharp: true }), { scene, camera } = S, junk = []; let dead = false;
  const light = sun(scene, V(-14, 30, 26), { span: 24, power: 3 });
  const [grass] = await Promise.all([surface('grass', 26, 14), S.ready]); if (dead) return;
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o }), add = (g, m, x, y, z, ink = .014, to = scene) => { const o = mesh(g, m, x, y, z); if (ink) o.add(outline(g, ink)); to.add(o); return o };

  // ---------- who plays: computers fill up to four ----------
  const field = players.map(p => ({ p, name: p.name, color: p.color })), free = COLORS.map(c => c[0]).filter(c => !players.some(p => p.color === c)), names = ['Rosa', 'Finn', 'June']; while (field.length < 4) field.push({ p: null, name: names[field.length - players.length], color: free.splice(Math.floor(free.length / 2), 1)[0] });
  const N = field.length, SPACE = [6.2, 5.3, 4.7, 4.2, 3.9][N - 4], WIDE = Math.min(2.4, SPACE * .46), AMP = WIDE * (N > 5 ? .7 : .8), ACROSS = (N - 1) * SPACE + (AMP + WIDE / 2) * 2 + 1.2;

  // ---------- the place: a green hill, a sky that ends in stars ----------
  const skyT = canvas(1024, 1024, (g, w, h) => {
    const a = g.createLinearGradient(0, h, 0, 0); [[0, '#d9f5ff'], [.1, '#bfeaff'], [.24, '#6cc6fa'], [.4, '#3b8fe6'], [.56, '#3a5cc4'], [.75, '#2b3587'], [1, '#1c1f57']].forEach(x => a.addColorStop(...x)); g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const y = Math.random() ** 1.3 * h * .56; g.globalAlpha = clamp((h * .58 - y) / (h * .2), 0, 1); g.fillStyle = i % 5 ? '#ffffff' : '#ffe9a8'; g.beginPath(); g.arc(Math.random() * w, y, rnd(.8, 2.1), 0, 7); g.fill() } g.globalAlpha = 1;
  }); junk.push(skyT); const back = new THREE.Mesh(new THREE.PlaneGeometry(330, 100), new THREE.MeshBasicMaterial({ map: skyT, toneMapped: false })); back.position.set(0, 44, -46); scene.add(back);
  { const g = mesh(new THREE.CircleGeometry(60, 60).rotateX(-Math.PI / 2).scale(1, 1, .55), grass, 0, 0, -6, false); scene.add(g); const hill = M(0x8fd968), hill2 = M(0x74c558); [[-34, -30, 17, 6, hill2], [30, -32, 20, 7, hill2], [-12, -34, 15, 4.6, hill], [12, -31, 13, 3.6, hill], [-52, -28, 16, 5, hill], [52, -28, 17, 5.4, hill]].forEach(([x, z, w, h, m]) => { const o = mesh(new THREE.SphereGeometry(1, 40, 20).scale(w, h, 6), m, x, 0, z, false); o.receiveShadow = false; scene.add(o) }) }
  scene.add(await trees([[-19, 0, -9, 4.6, 0], [-15.5, 0, -13, 5.2, 1], [-10, 0, -15, 4.4, 0], [19, 0, -9, 5, 1], [15, 0, -13, 4.8, 0], [9.5, 0, -15, 5.2, 1], [-24, 0, -13, 5.6, 1], [24, 0, -13, 5.2, 0], [0, 0, -16, 4.6, 0], [4, 0, -17, 5, 1], [-5, 0, -17, 5, 1], [-29, 0, -8, 4.6, 0], [29, 0, -8, 4.8, 1]])); if (dead) return;
  const soft = M(0xffffff, { emissive: 0xffffff, emissiveIntensity: .16, roughness: 1 }), drift = []; for (let i = 0; i < 17; i++) { const g = new THREE.Group(), s = rnd(.8, 1.5); for (const [x, y, q] of [[0, 0, 1], [-1.05, -.2, .72], [1.1, -.18, .78], [-1.9, -.38, .45], [2, -.36, .5]]) g.add(mesh(new THREE.SphereGeometry(q, 20, 14).scale(1, .82, .6), soft, x, y, 0, false)); g.scale.setScalar(s); g.position.set((i * 11.3) % 56 - 28, 10 + i * 2.5, -9 - (i * 7) % 13); g.userData.v = rnd(.15, .5); scene.add(g); drift.push(g) }
  const balloons = [[-11, 12, 0xff5f6d, 0xfff1c9], [12, 20, 0xffc21a, 0xff7f24], [-8, 30, 0x9a4df0, 0xffffff], [10, 42, 0x2fb84f, 0xfff1c9]].map(([x, y, a, b], i) => { const g = new THREE.Group(), ball = new THREE.SphereGeometry(1.5, 24, 20); { const p = ball.attributes.position, c = new Float32Array(p.count * 3), A = new THREE.Color(a), B = new THREE.Color(b); for (let k = 0; k < p.count; k++) { const q = Math.floor((k % 25) / 3) % 2 ? A : B; c.set([q.r, q.g, q.b], k * 3) } ball.setAttribute('color', new THREE.BufferAttribute(c, 3)) } add(ball, M(0xffffff, { vertexColors: true }), 0, 0, 0, .018, g).scale.y = 1.12; add(new RoundedBoxGeometry(.7, .5, .6, 3, .1), M(0xc98a4b), 0, -2.35, 0, .014, g); for (const s of [-.28, .28]) g.add(mesh(new THREE.CylinderGeometry(.02, .02, 1, 6), M(0x5b4030), s, -1.75, .2, false)); g.position.set(x, y, -8); scene.add(g); return { g, y, i } });
  // small Inkys watch from the grass
  { const n = 46, body = instanced(new THREE.SphereGeometry(.42, 18, 14).scale(1, 1.15, .95), M(0xffffff), n), eye = instanced(new THREE.SphereGeometry(.12, 10, 8).scale(1, 1.2, .5), M(0xffffff), n * 2), pupil = instanced(new THREE.SphereGeometry(.055, 8, 6).scale(1, 1.3, .5), M(0x14202e), n * 2), o = new THREE.Object3D(), c = new THREE.Color(); const crowd = []; for (let i = 0; i < n; i++) crowd.push({ x: (i % 23 - 11) * 1.75 + rnd(-.3, .3), z: -4.6 - Math.floor(i / 23) * 1.5, t: rnd(TAU), c: COLORS[i * 5 % COLORS.length][0] });
    crowd.forEach((q, i) => body.setColorAt(i, c.set(q.c))); for (const m of [body, eye, pupil]) { m.frustumCulled = false; m.castShadow = m === body; scene.add(m) } drift.crowd = t => { crowd.forEach((q, i) => { const y = .45 + Math.max(0, Math.sin(t * 5 + q.t)) * .22; const put = (m, k, x, h, z) => { o.position.set(q.x + x, y + h, q.z + z); o.updateMatrix(); m.setMatrixAt(k, o.matrix) }; put(body, i, 0, 0, 0); for (const s of [0, 1]) { const x = s ? -.15 : .15; put(eye, i * 2 + s, x, .12, .35); put(pupil, i * 2 + s, x, .12, .41) } }); for (const m of [body, eye, pupil]) m.instanceMatrix.needsUpdate = true } }

  // ---------- storeys ----------
  const unit = new RoundedBoxGeometry(1, 1, 1, 3, .085), size = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), tone = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); size.setUsage(THREE.DynamicDrawUsage); tone.setUsage(THREE.DynamicDrawUsage); unit.setAttribute('aS', size); unit.setAttribute('aC', tone); junk.push(unit);
  const grow = 'attribute vec4 aS; attribute vec3 aC; varying vec3 vP, vC, vF; varying vec4 vS;\n', stretch = 'vec3 transformed = position + sign(position) * (aS.xyz - 1.) * .5; vP = transformed; vS = aS; vC = aC; vF = normal;';
  const wall = M(0xffffff, { roughness: .55 }); wall.onBeforeCompile = s => { s.vertexShader = grow + s.vertexShader.replace('#include <begin_vertex>', stretch); s.fragmentShader = 'varying vec3 vP, vC, vF; varying vec4 vS;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec3 col = vC; float hy = vS.y * .5;
    if (vS.w > -.5) { col = mix(col, vec3(1.), step(hy - .13, vP.y) * .72);
      if (vF.z > .6 && vS.y > .5) { float room = vS.x - .22, n = floor(room / .6), floors = max(1., floor(vS.y / .75 + .01)); if (n >= 1.) { float cw = room / n, fh = vS.y / floors; vec2 q = vec2(mod(vP.x + room * .5, cw) - cw * .5, mod(vP.y + hy, fh) - fh * .45); float id = floor((vP.x + room * .5) / cw) + vS.w * 7.; vec2 d = abs(q) - vec2(.1, .13); float e = length(max(d, 0.)) + min(max(d.x, d.y), 0.); float aa = fwidth(e) + .001;
        vec3 pane = fract(sin(id * 12.9) * 43758.5) > .45 ? vec3(1., .86, .42) : vec3(.35, .68, .92); if (abs(vP.x) < room * .5) { col = mix(col, vec3(1.), 1. - smoothstep(.1 - aa, .1 + aa, e)); col = mix(col, vec3(.05, .13, .22), 1. - smoothstep(.055 - aa, .055 + aa, e)); col = mix(col, pane, 1. - smoothstep(.025 - aa, .025 + aa, e)); } } } }
    diffuseColor.rgb = col;`) }; wall.customProgramCacheKey = () => 'tower-wall';
  const inkM = new THREE.MeshBasicMaterial({ color: 0x14283c, side: THREE.BackSide, toneMapped: false }); inkM.onBeforeCompile = s => { s.vertexShader = grow + s.vertexShader.replace('#include <begin_vertex>', stretch + 'transformed += normalize(normal) * .034;') }; inkM.customProgramCacheKey = () => 'tower-ink';
  const deep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); deep.onBeforeCompile = s => { s.vertexShader = grow + s.vertexShader.replace('#include <begin_vertex>', stretch) }; deep.customProgramCacheKey = () => 'tower-deep';
  const wallI = new THREE.InstancedMesh(unit, wall, MAX), inkI = new THREE.InstancedMesh(unit, inkM, MAX); inkI.instanceMatrix = wallI.instanceMatrix; wallI.customDepthMaterial = deep; wallI.castShadow = wallI.receiveShadow = true; wallI.frustumCulled = inkI.frustumCulled = false; scene.add(wallI, inkI); let used = 0; const dummy = new THREE.Object3D(), GOLD = [1, .62, .06], GREY = [.8, .84, .88];
  const box = (x, y, z, w, h, rgb, id = 0, rot = 0, s = 1, d = DEEP) => { if (used >= MAX) return; dummy.position.set(x, y, z); dummy.rotation.set(0, 0, rot); dummy.scale.setScalar(s); dummy.updateMatrix(); wallI.setMatrixAt(used, dummy.matrix); size.setXYZW(used, w, h, d, id); tone.setXYZ(used, ...rgb); used++ };

  // ---------- small things that fly ----------
  const BITS = 320, bits = [], bitM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), M(0xffffff, { roughness: .4 }), BITS), tint = new THREE.Color(), dot = new THREE.Object3D(); bitM.setColorAt(0, tint); bitM.frustumCulled = false; scene.add(bitM);
  const burst = (x, y, z, c, n, p = 4, s = .12) => { for (let i = 0; i < n && bits.length < BITS; i++) { const a = rnd(TAU), v = rnd(.3, 1) * p, life = rnd(.35, .8); bits.push({ x, y, z, vx: Math.cos(a) * v, vy: rnd(.2, 1) * p, vz: Math.sin(a) * v * .6 + 1, s: rnd(.5, 1.3) * s, life, all: life, c }) } };
  function moveBits(dt) { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; b.vy -= 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.life <= 0) { bits[i] = bits.at(-1); bits.pop() } } bits.forEach((b, i) => { dot.position.set(b.x, b.y, b.z); dot.scale.setScalar(b.s * Math.min(1, b.life / b.all * 1.8)); dot.updateMatrix(); bitM.setMatrixAt(i, dot.matrix); bitM.setColorAt(i, tint.set(b.c)) }); bitM.count = bits.length; bitM.visible = !!bits.length; bitM.instanceMatrix.needsUpdate = bitM.instanceColor.needsUpdate = true }

  // ---------- the players ----------
  const capG = new THREE.SphereGeometry(.4, 24, 12, 0, TAU, 0, Math.PI / 2).scale(1, .62, 1), bladeG = new THREE.CapsuleGeometry(.085, .95, 5, 12).rotateZ(Math.PI / 2).scale(1, .5, 1.5), white = M(0xffffff), red = M(0xff5a4d), yellow = M(0xffc21a), dark = M(0x2b3a4d);
  await Promise.all(field.map(async (f, i) => {
    const c = new THREE.Color(f.color); f.rgb = [c.r, c.g, c.b]; f.pale = [lerp(c.r, 1, .3), lerp(c.g, 1, .3), lerp(c.b, 1, .3)]; Object.assign(f, { i, bx: (i - (N - 1) / 2) * SPACE, bz: N > 5 && i % 2 ? -2.3 : 0, blocks: [], n: 0, y: 0, ph: 0, x: 0, fall: null, hold: 0, wait: 0, streak: 0, gold: false, gull: 0, rounds: [], perfect: 0, best: 0, glad: 0, sad: 0, plan: null, away: false, sent: '', q: 0, land: 9 });
    f.man = await Athlete.make('m', f.color); scene.add(f.man.root); f.hat = new THREE.Group(); add(capG, white, 0, 0, 0, .014, f.hat); f.spin = new THREE.Group(); f.spin.position.y = .42; f.hat.add(mesh(new THREE.CylinderGeometry(.035, .035, .25, 8), dark, 0, .32, 0)); add(bladeG, red, .52, 0, 0, .012, f.spin); add(bladeG, yellow, -.52, 0, 0, .012, f.spin); f.spin.add(mesh(new THREE.SphereGeometry(.1, 12, 10), dark, 0, 0, 0)); f.hat.add(f.spin); f.hat.position.set(0, .4, 0); f.man.bones.Head.add(f.hat);
    add(new RoundedBoxGeometry(WIDE + .6, BASE, DEEP + .5, 4, .12), M(0xe9edf2), f.bx, BASE / 2, f.bz, .02); add(new RoundedBoxGeometry(WIDE + .62, .2, DEEP + .54, 3, .08), M(f.color), f.bx, BASE - .14, f.bz, 0);
  })); if (dead) return; const of = p => field.find(f => f.p === p);
  // gulls: one for each player they may bother
  const wingG = new THREE.SphereGeometry(.5, 16, 10).scale(1, .12, .42).translate(.45, 0, 0), gulls = [];
  function gullTo(from, to) { let g = gulls.find(g => !g.on); if (!g) { const o = new THREE.Group(); add(new THREE.SphereGeometry(.34, 20, 16).scale(1.5, .95, .95), white, 0, 0, 0, .014, o); add(new THREE.SphereGeometry(.24, 18, 14), white, .5, .24, 0, .014, o); add(new THREE.ConeGeometry(.09, .34, 10).rotateZ(-Math.PI / 2), M(0xff9d2e), .84, .2, 0, .01, o); for (const z of [-.12, .12]) o.add(mesh(new THREE.SphereGeometry(.05, 8, 6), dark, .66, .32, z, false)); const wings = [1, -1].map(s => { const w = new THREE.Group(); w.position.set(0, .12, s * .2); w.rotation.y = -s * Math.PI / 2; add(wingG, M(0xc9d6e2), 0, 0, 0, .012, w); o.add(w); return w }); scene.add(o); g = { o, wings }; gulls.push(g) } Object.assign(g, { on: true, t: 0, to, x: from.x + from.bx, y: from.fly, z: from.bz + 1, by: from }); snd.whoosh(); squawk() }
  const squawk = () => { beep(1500, .16, .09, 'sawtooth', 0, 900); beep(1700, .2, .09, 'sawtooth', .2, 950) };

  // ---------- HUD ----------
  const css = el('style'); css.textContent = `.tower-tag{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#12344f;border:.24rem solid var(--c);border-radius:.8rem;padding:.02rem .55rem;font-weight:900;font-size:1.25rem;white-space:nowrap;display:flex;align-items:center;gap:.45rem;line-height:1.25}.tower-tag b{font-size:1.75rem;line-height:1.1;font-variant-numeric:tabular-nums}.tower-tag.lead{background:#ffd23f}.tower-tag.many{font-size:1.05rem;gap:.3rem;padding:0 .4rem}.tower-tag.many b{font-size:1.45rem}
    .tower-pop{position:absolute;font-weight:900;font-size:2rem;color:#fff;text-shadow:0 .12rem .4rem #000d,0 0 .2rem #000;white-space:nowrap;animation:tower-pop 1.1s ease-out forwards}@keyframes tower-pop{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}15%{transform:translate(-50%,-70%) scale(1.15);opacity:1}70%{opacity:1}100%{transform:translate(-50%,-170%);opacity:0}}
    .tower-note{position:absolute;left:0;right:0;bottom:1.6rem;text-align:center}.tower-note div{display:inline-block;background:#0f3350e6;border-radius:1.2rem;padding:.3rem 1.8rem .5rem;font-weight:900;font-size:3rem;line-height:1.1}.tower-note small{font-size:1.7rem;font-weight:700;margin-left:1.2rem;vertical-align:.3rem}.tower-note.go div{background:#d8437f}
    .tower-wind{position:absolute;left:50%;top:5.6rem;transform:translateX(-50%);background:#fffdf4;color:#12344f;border:.25rem solid #12344f;border-radius:1rem;font-weight:900;font-size:1.9rem;padding:.1rem 1.2rem;display:flex;align-items:center;gap:.8rem}.tower-wind svg{width:4rem;height:2rem;animation:tower-blow .5s ease-in-out infinite alternate}@keyframes tower-blow{to{translate:.6rem 0}}.tower-wind.l{flex-direction:row-reverse}.tower-wind.l svg{scale:-1 1;animation-name:tower-blowl}@keyframes tower-blowl{to{translate:-.6rem 0}}.tower-wind[hidden]{display:none}`;
  const tags = el('div', 'tags'), head = el('div', 'hud top'), title = el('div', 'pill', 'Inky Tower'), clock = el('div', 'pill'), note = el('div', 'tower-note'), windy = el('div', 'tower-wind', 'Wind'); windy.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 64 32" aria-hidden="true"><path d="M4 11h40V3l17 13-17 13v-8H4z" fill="#2b9fff" stroke="#12344f" stroke-width="3" stroke-linejoin="round"/></svg>'); windy.hidden = true;
  clock.style.cssText = 'min-width:4.6rem;text-align:center;font-size:2rem;font-weight:900;font-variant-numeric:tabular-nums;padding:.25rem 1rem'; head.append(title, clock); for (const f of field) { f.tag = el('div', 'tower-tag' + (N > 5 ? ' many' : '')); f.tag.style.setProperty('--c', f.color); f.tag.append(el('span', '', f.name), f.num = el('b', '', '0')); tags.append(f.tag) } ui.append(css, tags, head, windy, note);
  let noteT = 0; const say = (t, sub, secs = 3, cls = '') => { note.className = 'tower-note ' + cls; note.replaceChildren(); noteT = secs; if (!t) return; const d = el('div', '', t); if (sub) d.append(el('small', '', sub)); note.append(d) };
  const scr = V(), place = (e, x, y, z) => { scr.set(x, y, z).project(camera); e.style.left = clamp((scr.x + 1) * 50, 4, 96) + '%'; e.style.top = clamp((1 - scr.y) * 50, 6, 97) + '%' }, pops = [], pop = (f, t, c = '#fff') => { const e = el('div', 'tower-pop', t); e.style.color = c; place(e, f.bx, f.y + .3, f.bz + 1); tags.append(e); pops.push({ e, t: 1.1 }) };

  // ---------- rounds ----------
  const LEN = ctx.test ? 14 : 45, LAST = ctx.test ? 2 : 3; let now = 0, phase = 'intro', left = ctx.test ? 1.5 : 6, round = 0, kind = ROUNDS[0], sec = -1, padT = 0, wind = 0, blow = 0, gustT = 0, view = null; const bitsOf = [], streaks = [];
  const top = f => f.blocks.at(-1) || { x: 0, w: WIDE }, ranked = () => [...field].sort((a, b) => b.n - a.n), total = f => f.rounds.reduce((a, b) => a + b, 0);
  function ready(f) { f.w = top(f).w; f.hold = 0; f.h = f.gold ? H * 2 : H; f.plan = null }
  function put(f, x, w, h, o = {}) { f.blocks.push({ x, w, h, y: f.y + h / 2, id: f.blocks.length + f.i * 3, ...o }); f.y += h; f.n = Math.round(f.blocks.reduce((a, b) => a + (b.slab ? 0 : b.h / H), 0)); f.land = 0 }
  function tumble(f, b, y, vx, w = b.w, x = b.x) { bitsOf.push({ x: f.bx + x, y, z: f.bz, w, h: b.h, vx, vy: rnd(1, 3), vz: rnd(1.5, 3.5), rot: 0, vr: -vx * rnd(.5, 1.1), rgb: b.gold ? GOLD : f.rgb, id: b.id || 0, t: 0 }) }
  function newRound() {
    round++; kind = ROUNDS[ctx.test && round === 2 ? 2 : round - 1]; phase = 'ready'; left = ctx.test ? 1 : 3.4; sec = -1; wind = blow = 0; gustT = 5; windy.hidden = true; bitsOf.length = 0; for (const g of gulls) { g.on = false; g.o.visible = false } title.textContent = round === LAST ? 'Last round' : `Round ${round} of ${LAST}`; clock.textContent = LEN;
    for (const f of field) { Object.assign(f, { blocks: [], n: 0, y: BASE, fly: BASE + GAP + H, fall: null, wait: 0, streak: 0, gold: false, gull: 0, ph: f.i * 1.1 + rnd(1), glad: 0, sad: 0, land: 9 }); ready(f) } say(kind.title, kind.sub, left + .5); pads();
  }
  function finish() {
    phase = 'count'; left = ctx.test ? 1.5 : 6.5; snd.go(); clock.textContent = '0'; wind = blow = 0; windy.hidden = true; for (const g of gulls) { g.on = false; g.o.visible = false } for (const f of field) { f.fall = null; f.gull = 0; f.rounds.push(f.n); f.best = Math.max(f.best, f.n); if (f.p) ctx.buzz(f.p, 150) } const t = ranked(), w = t.filter(f => f.n === t[0].n); say(w.length > 1 ? 'It is a tie at the top' : `${w[0].name} built the tallest`, `${t[0].n} storeys`, 99, 'go'); snd.clap(1); pads();
  }
  function done() {
    phase = 'over'; const rank = [...new Set(field.map(total))].sort((a, b) => b - a).map(s => field.filter(f => total(f) === s)), won = rank[0].some(f => f.p), groups = rank.map(g => g.filter(f => f.p).map(f => f.p)).filter(g => g.length); if (!won) groups.unshift([]);
    ctx.end(groups, { title: won ? undefined : `${rank[0][0].name} wins`, note: 'Storeys built in each round', cols: [...Array.from({ length: LAST }, (_, i) => [`Round ${i + 1}`, p => of(p).rounds[i] ?? 0]), ['Total', p => total(of(p))], ['Perfect drops', p => of(p).perfect]] });
  }

  // ---------- dropping ----------
  const help = f => !!f.p?.kid, place01 = f => { const o = ranked(); return N > 1 ? o.indexOf(f) / (N - 1) : 0 };
  const rate = f => TAU / Math.max(1.75, 3 - f.blocks.length * .035) * (help(f) ? .72 : 1) * (1 - .12 * f.slack || 1) * (f.gull > 0 ? 1.5 : 1);
  function drop(f, lag = 0) {
    if (phase !== 'play' || f.fall || f.wait > 0 || f.hold < .18) return false; const x = AMP * Math.sin(f.ph - rate(f) * lag), y0 = f.fly - f.h / 2; f.fall = { x0: f.x, x, y0, y: y0, t: 0, drift: 0 }; snd.whoosh(); return true;
  }
  function landed(f) {
    const x = f.fall.x + f.fall.drift, t = top(f), d = x - t.x, tol = help(f) ? .3 : .14, over = Math.min(x, t.x) + f.w / 2 - Math.max(x, t.x) + t.w / 2, gold = f.gold, me = f.p; f.fall = null; f.gold = false;
    if (Math.abs(d) <= tol) {
      put(f, t.x, Math.min(WIDE, t.w + (help(f) ? .3 : .16)), f.h, { gold }); f.perfect++; f.streak++; f.glad = .9; pop(f, gold ? 'Two storeys!' : 'Perfect!', '#ffe066'); burst(f.bx + t.x, f.y, f.bz + .9, '#ffe066', 16, 4.5); bing(f.streak); if (me) ctx.buzz(me, 70);
      if (f.streak >= 3) { f.streak = 0; f.gold = true; if (kind.gulls) { const v = ranked().find(o => o !== f && !o.away && !gulls.some(g => g.on && g.to === o)); if (v && v.n > 1) gullTo(f, v) } }
    } else if (over > .16) {
      let w = over, cx = (Math.max(x - f.w / 2, t.x - t.w / 2) + Math.min(x + f.w / 2, t.x + t.w / 2)) / 2; const cut = f.w - w, s = Math.sign(d); if (help(f)) { cx += s * cut * .25; w += cut * .5 } tumble(f, { h: f.h, id: 0, gold }, f.y + f.h / 2, s * rnd(1.6, 2.6), f.w - w, x + s * w / 2); put(f, cx, w, f.h, { gold }); f.streak = 0; snd.thud(.5); snd.click(); burst(f.bx + cx + s * w / 2, f.y - f.h, f.bz + .9, '#ffffff', 7, 2.5, .09); if (me) ctx.buzz(me, 30);
    } else {
      const s = Math.sign(d) || 1; tumble(f, { h: f.h, id: 0, gold }, f.y + f.h / 2, s * 3, f.w, x); f.streak = 0; f.sad = 1.2; f.wait = help(f) ? .6 : 1; pop(f, 'Missed!', '#ff8fa8'); snd.bad(); if (me) ctx.buzz(me, 240);
      const real = f.blocks.length; if (real > 1) { const b = f.blocks.pop(); f.y -= b.h; tumble(f, b, b.y, s * 2.2) } if (top(f).w < WIDE * .62) put(f, 0, WIDE * .78, .28, { slab: true }); else f.n = Math.round(f.blocks.reduce((a, b) => a + (b.slab ? 0 : b.h / H), 0));
    } ready(f); pads();
  }
  const bing = n => { snd.good(); if (n > 1) snd.clink(.3 + n * .1) };
  // computers wait a swing or two, then let go a little too early or too late
  function think(f, dt) {
    if (f.fall || f.wait > 0 || f.hold < .3) return; const target = top(f).x - wind * .5 * push(f); if (!f.plan) f.plan = { t: rnd(.25, 1), off: bell() * (.17 + f.i % 3 * .035) * (f.gull > 0 ? 1.7 : 1) }; f.plan.t -= dt; const at = target + f.plan.off, was = f.x, next = AMP * Math.sin(f.ph + rate(f) * dt); if (f.plan.t <= 0 && (was - at) * (next - at) <= 0) drop(f); else if (f.plan.t < -4) f.plan = null;
  }
  const push = f => WIDE * .34 * (help(f) ? .5 : 1);

  function play(f, dt) {
    f.wait = Math.max(0, f.wait - dt); f.gull = Math.max(0, f.gull - dt); if (f.wait <= 0 && !f.fall) f.hold += dt; if (!f.p) think(f, dt); f.ph += rate(f) * dt; f.x = AMP * Math.sin(f.ph);
    if (f.fall) { const q = f.fall; q.t += dt; q.y = q.y0 - FALL * q.t * q.t / 2; q.drift += blow * push(f) * dt / .35; if (q.y - f.h / 2 <= f.y) landed(f) }
  }
  function weather(dt) {
    if (kind.wind && phase === 'play') { gustT -= dt; if (gustT <= 0) { if (wind) { wind = 0; gustT = rnd(2.5, 4) } else { wind = Math.random() < .5 ? -1 : 1; gustT = rnd(5, 6.5); snd.whoosh() } windy.hidden = !wind; windy.classList.toggle('l', wind < 0) } } blow = lerp(blow, wind, 1 - Math.exp(-dt * 3.5));
    if (Math.abs(blow) > .3 && streaks.length < 26 && Math.random() < dt * 22) streaks.push({ x: -Math.sign(blow) * (ACROSS / 2 + 5), y: view.mid + rnd(-.5, .5) * view.h, z: rnd(-3, 3), t: 0, s: rnd(1, 1.6), v: Math.sign(blow) * rnd(15, 22) });
    for (let i = streaks.length - 1; i >= 0; i--) { const q = streaks[i]; q.x += q.v * dt; q.y += Math.sin(now * 5 + i) * dt; if (Math.abs(q.x) > ACROSS / 2 + 8) streaks.splice(i, 1) }
    for (const g of gulls) if (g.on) { g.t += dt; const f = g.to, near = g.arrived; const tx = f.bx + f.x + Math.cos(now * 5) * 1.5, ty = f.fly + 1 + Math.sin(now * 7) * .35, tz = f.bz + Math.sin(now * 5) * 1.3 + .4; if (g.t < 1.1) { const k = 1 - Math.exp(-dt * 5); g.x = lerp(g.x, tx, k); g.y = lerp(g.y, ty + Math.sin(g.t * 3) * .5, k); g.z = lerp(g.z, tz, k) } else { if (!near) { g.arrived = true; f.gull = help(f) ? 2.5 : 4.5; pop(f, 'Gull!', '#fff'); if (f.p) ctx.buzz(f.p, 120); pads() } if (g.t < 5.6 && f.gull > 0) { g.x = tx; g.y = ty; g.z = tz } else { g.y += dt * 9; g.x += dt * 8; if (g.t > 7) { g.on = false; g.arrived = false } } }
      g.o.visible = g.on; g.o.position.set(g.x, g.y, g.z); g.o.rotation.y = near && g.t < 5.6 ? -now * 5 - Math.PI / 2 : 0; g.wings.forEach((w, i) => w.rotation.z = Math.sin(now * 22) * .6) } else g.arrived = false;
  }

  // ---------- drawing ----------
  const windG = new THREE.CapsuleGeometry(.035, 1.5, 4, 8).rotateZ(Math.PI / 2), windI = instanced(windG, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 26); windI.frustumCulled = false; scene.add(windI);
  const line = new THREE.Mesh(new THREE.BoxGeometry(1, .07, .07), new THREE.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false })); line.scale.x = ACROSS + 30; line.position.z = -3.6; scene.add(line);
  function aim(dt) {
    const live = field.filter(f => !f.away || f.n), hi = Math.max(...live.map(f => f.y)), lo = Math.min(...live.map(f => f.y)), need = ACROSS / camera.aspect, show = phase === 'count' || phase === 'over'; let h, mid; if (show) { h = Math.max(need, (hi + 5.6) * 1.12); mid = h / 2 - 1.9 } else { h = clamp(hi + 6.4 - (lo - 2.2), Math.max(need, 12.5), Math.max(need, 12.5) * 1.55); mid = Math.max(h / 2 - 1.6, hi + 5.4 + h * .085 - h / 2) }
    if (!view) view = { h, mid }; const k = 1 - Math.exp(-dt * (show ? 1.8 : 2.6)); view.h = lerp(view.h, h, k); view.mid = lerp(view.mid, mid, k); const d = view.h / 2 / Math.tan(camera.fov * Math.PI / 360); camera.position.set(0, view.mid + d * .09, d + 1); camera.lookAt(0, view.mid, 0); light.position.set(-14, view.mid + 26, 26); light.target.position.set(0, view.mid, 0); line.position.y = hi; line.visible = phase === 'play' && hi > BASE + .1 || show;
  }
  function draw(dt) {
    used = 0; const best = phase === 'count' || phase === 'over' ? ranked()[0].n : -1, lead = ranked()[0].n;
    for (const f of field) {
      f.land += dt; const n = f.blocks.length, sq = f.land < .3 ? Math.sin(f.land / .3 * Math.PI) * .13 : 0; let dy = 0; f.blocks.forEach((b, i) => { const k = i > n - 4 ? sq * (1 - (n - 1 - i) * .25) : 0, h = b.h * (1 - k); box(f.bx + b.x, b.y - (b.h - h) / 2 - dy, f.bz, b.w, h, b.slab ? GREY : b.gold ? GOLD : i % 2 ? f.pale : f.rgb, b.slab ? -1 : b.id); dy += b.h - h });
      const gone = f.away; f.man.root.visible = !gone; f.tag.style.opacity = gone ? .45 : 1; const swing = phase !== 'intro' && phase !== 'count' && phase !== 'over', goal = swing ? f.y + GAP + f.h : f.y + (phase === 'intro' ? 1.2 : .02); f.fly = lerp(f.fly ?? goal, goal, 1 - Math.exp(-dt * (swing ? 9 : 5))); const X = f.bx + (swing ? f.x : top(f).x), R = f.man.root, t = now * 6 + f.i, vx = swing ? Math.cos(f.ph) : 0;
      f.glad = Math.max(0, f.glad - dt); f.sad = Math.max(0, f.sad - dt); f.spin.rotation.y = now * (swing || phase === 'intro' ? 26 : 5); R.rotation.set(0, 0, -vx * .16 - blow * .22 + (f.gull > 0 ? Math.sin(now * 30) * .1 : 0)); let j = 0;
      if (swing) { if (f.fall) box(f.bx + lerp(f.fall.x0, f.fall.x, Math.min(1, f.fall.t * 9)) + f.fall.drift, f.fall.y, f.bz, f.w, f.h, f.gold ? GOLD : f.rgb, 5, 0); else if (!f.wait && !gone) box(X, f.fly - f.h / 2, f.bz, f.w, f.h, f.gold ? GOLD : f.rgb, f.blocks.length + f.i * 3, R.rotation.z * .35, clamp(f.hold / .16, .05, 1));
        const up = f.glad > 0, down = f.sad > 0; f.man.pose({ drop: .3, lean: .05, head: down ? Math.sin(now * 14) * .4 : 0, feet: [{ x: .3, y: .02, z: .12 }, { x: -.3, y: .02, z: .12 }], hands: up ? [V(.6, 1.7 + Math.sin(t * 2) * .1, .1), V(-.6, 1.7 + Math.sin(t * 2 + 1) * .1, .1)] : down ? [V(.3, 1.15, .5), V(-.3, 1.15, .5)] : [V(.75, .85 + Math.sin(t) * .1, .15), V(-.75, .85 + Math.sin(t + 2) * .1, .15)] }) }
      else { const glad = best < 0 || f.n === best; j = glad && best >= 0 ? Math.max(0, Math.sin(t)) * .4 : 0; f.man.pose(glad ? { drop: .1, feet: [{ x: .15, y: 0, z: .05 }, { x: -.15, y: 0, z: .05 }], hands: [V(.55, 1.75 + Math.sin(t) * .12, .1), V(-.55, 1.75 + Math.sin(t + 1) * .12, .1)] } : { drop: .15, head: Math.sin(t / 4) * .3, feet: [{ x: .13, y: 0, z: .03 }, { x: -.13, y: 0, z: .03 }], hands: [V(.4, .8, .14), V(-.4, .8, .14)] }) }
      R.position.set(X, f.fly + j, f.bz); place(f.tag, X, f.fly + j + 2.5, f.bz); f.num.textContent = f.n; f.tag.classList.toggle('lead', lead > 0 && f.n === lead);
    }
    for (let i = bitsOf.length - 1; i >= 0; i--) { const b = bitsOf[i]; b.t += dt; b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rot += b.vr * dt; if (b.y < b.h / 2 && b.vy < 0 && b.z > 1.3) { if (b.y < .5 && !b.hit) { b.hit = true; b.vy *= -.35; b.vx *= .5; b.vz *= .4 } else if (b.hit) b.y = Math.max(b.y, .2) } if (b.t > 2.2 || b.y < -1) { bitsOf.splice(i, 1); continue } if (b.w > .05) box(b.x, b.y, b.z, Math.max(.18, b.w), b.h, b.rgb, b.id, b.rot, clamp((2.2 - b.t) * 3, .02, 1)) }
    wallI.count = inkI.count = used; wallI.instanceMatrix.needsUpdate = size.needsUpdate = tone.needsUpdate = true;
    streaks.forEach((q, i) => { dot.position.set(q.x, q.y, q.z); dot.scale.set(q.s, 1, 1); dot.updateMatrix(); windI.setMatrixAt(i, dot.matrix) }); windI.count = streaks.length; windI.visible = !!streaks.length; windI.instanceMatrix.needsUpdate = true;
    drift.forEach(g => { g.position.x += (g.userData.v + blow * 3) * dt; if (g.position.x > 34) g.position.x = -34; if (g.position.x < -34) g.position.x = 34 }); balloons.forEach(b => b.g.position.y = b.y + Math.sin(now * .7 + b.i * 2) * .5); drift.crowd(now);
  }

  // ---------- phones ----------
  const state = f => ({ go: phase === 'play', count: f.n, gold: !!f.gold && phase === 'play', say: phase === 'intro' ? 'Inky Tower' : phase === 'count' || phase === 'over' ? 'Look at the TV' : phase === 'ready' ? 'Get ready' : f.gull > 0 ? 'A gull is bothering you!' : f.gold ? 'Giant block!' : f.streak ? `${f.streak} perfect in a row` : 'Drop it in the middle' });
  function pads(all) { for (const f of field) { if (!f.p?.on) continue; const s = state(f), k = JSON.stringify(s); if (all) { f.sent = k; pad(f.p, 'custom', { pad: 'tower', ...s }) } else if (k !== f.sent) { f.sent = k; padSet(f.p, s) } } }

  for (const f of field) { f.y = BASE; f.h = H; f.w = WIDE } clock.textContent = LEN; say('Tap to drop your block', 'The tallest tower wins', 99); pads(true);
  function frame(dt) {
    if (dead) return; now += dt; S.pace(dt); if (noteT > 0 && (noteT -= dt) <= 0) note.replaceChildren(); if (phase !== 'over') left -= dt;
    if (phase === 'intro') { if (left <= 0) newRound() } else if (phase === 'ready') { for (const f of field) { f.ph += rate(f) * dt; f.x = AMP * Math.sin(f.ph); f.hold += dt } const s = Math.ceil(left); if (s !== sec && s > 0 && s < 4) { sec = s; clock.textContent = s; snd.tick() } if (left <= 0) { phase = 'play'; left = LEN; sec = -1; snd.go(); pads() } }
    else if (phase === 'play') { const s = Math.ceil(Math.max(0, left)); if (s !== sec) { sec = s; clock.textContent = s; if (s <= 5 && s) snd.tick(); if (s === 10 && !ctx.test) { say('10 seconds left', '', 1.6); if (round === LAST) ctx.hurry() } for (const f of field) f.slack = place01(f) } for (const f of field) if (!f.away) play(f, dt); if (left <= 0) finish() }
    else if (phase === 'count' && left <= 0) round < LAST ? newRound() : done();
    aim(dt); weather(dt); if ((padT -= dt) <= 0) { padT = .3; pads() } for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t -= dt) <= 0) { pops[i].e.remove(); pops.splice(i, 1) } moveBits(dt); draw(dt); S.render();
  }
  return {
    scene, field, frame, drop, top, gullTo, AMP, WIDE, rate, get phase() { return phase }, get round() { return round }, get clock() { return left }, set clock(v) { left = v }, get wind() { return wind }, push,
    input(p, d) { const f = of(p); if (f && d.k === 'drop') drop(f, LAG) },
    left(p) { const f = of(p); if (f) { f.away = true; f.fall = null } }, back(p) { const f = of(p); if (!f) return; f.away = false; if (phase === 'play') ready(f); if (phase !== 'over') { const s = state(f); f.sent = JSON.stringify(s); pad(p, 'custom', { pad: 'tower', ...s }) } },
    dispose() { dead = true; for (const t of junk) t.dispose(); S.dispose() },
  };
}
