// Ink Splash: the floor is a giant sheet of paper on an artist's desk. Everybody leaves a trail of their own ink and paints over the
// others. Whoever covers the most paper when the time runs out does best. Three rounds with different obstacles.
// The ink lives twice: a picture that is painted on the graphics card, and a fine grid (who owns each cell) that decides the score.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { THREE, V, clamp, lerp, rnd, world, sun, surface, mesh, outline, renderer, Athlete } from '../kit.js';
import { COLORS } from '../inky.js';

const TAU = Math.PI * 2, W = 25, D = 13.6, CELL = .1, GX = 250, GZ = 136, HX = W / 2 - .5, HZ = D / 2 - .5, SIZE = 1.1, BODY = .55, MAXB = 700;
const SPEED = { own: 5.7, paper: 5, other: 4.1, dash: 14, roll: 5.2 }, BRUSH = .6, DASH = .24, REST = 2.2, HIDE = 15, ROUNDS = 3;
// what stands on the paper in each round. tins: [x, z, radius], bars: [x, z, width, depth]
const MAPS = [
  { title: 'Fill the page', tins: [[-6.2, -2.6, 1], [6.2, -2.6, 1], [-6.2, 2.6, 1], [6.2, 2.6, 1], [0, 0, 1.45]], bars: [] },
  { title: 'Mind the rulers', tins: [[0, -3.7, .95], [0, 3.7, .95]], bars: [[-4.6, 0, .8, 6.4], [4.6, 0, .8, 6.4]] },
  { title: 'Watch out for the eraser', tins: [[-7.6, 0, 1.1], [7.6, 0, 1.1]], bars: [], eraser: true },
];
const ITEMS = { bomb: ['Ink bomb', 0x2b3a4d], roll: ['Giant roller', 0xffffff], rain: ['Ink rain', 0x8fd0ff] };
const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d }, pick = l => l[Math.floor(Math.random() * l.length)];
// the edge of a splat is wavy. The same sum is in the painting shader, so picture and score agree. A seed below zero makes a plain round one, for trails
const wavy = (a, s) => s < 0 ? 1 : 1 + .1 * Math.sin(a * 5 + s) + .06 * Math.sin(a * 9 + s * 2.3);
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };

export async function start(ctx) {
  const { ui, el, players, pad, padSet, snd } = ctx, S = world(ctx, { fov: 34, sharp: true }), { scene, camera } = S, r = renderer(), junk = []; let dead = false;
  sun(scene, V(-14, 34, 16), { span: 20, power: 3.1 }); scene.fog = new THREE.Fog(0xcdf0ff, 80, 220);
  const [wood] = await Promise.all([surface('wood', 9, 9), S.ready]); if (dead) return;
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o }), add = (g, m, x, y, z, ink = .014, to = scene) => { const o = mesh(g, m, x, y, z); if (ink) o.add(outline(g, ink)); to.add(o); return o };
  const box = (w, h, d, q = .12) => new RoundedBoxGeometry(w, h, d, 4, q), lathe = (p, n = 40) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);

  // ---------- the ink picture ----------
  const RT = new THREE.WebGLRenderTarget(2048, 1114, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }), inkS = new THREE.Scene(), bG = new THREE.InstancedBufferGeometry(); junk.push(RT, bG);
  bG.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); bG.setIndex([0, 1, 2, 0, 2, 3]); const at = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 4), 4), tone = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 3), 3); at.setUsage(THREE.DynamicDrawUsage); tone.setUsage(THREE.DynamicDrawUsage); bG.setAttribute('at', at); bG.setAttribute('tone', tone);
  const bM = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexShader: `attribute vec4 at; attribute vec3 tone; varying vec2 u; varying vec3 c; varying float s, R; void main(){ u = position.xy * 1.25; c = tone; s = at.w; R = at.z; gl_Position = vec4((at.xy + u * at.z) * vec2(${2 / W}, ${2 / D}), 0., 1.); }`,
    fragmentShader: 'varying vec2 u; varying vec3 c; varying float s, R; void main(){ float a = atan(u.y, u.x), e = s < 0. ? 1. : 1. + .1 * sin(a * 5. + s) + .06 * sin(a * 9. + s * 2.3), k = .02 / R; float b = 1. - smoothstep(e - k, e + k, length(u)); if (b <= 0.) discard; gl_FragColor = vec4(c, b); }' }); junk.push(bM);
  const brush = new THREE.Mesh(bG, bM); brush.frustumCulled = false; inkS.add(brush); let queue = [], wipe = true; const tmpC = new THREE.Color();
  function paintInk() {
    if (!queue.length && !wipe) return; const n = Math.min(queue.length, MAXB); for (let i = 0; i < n; i++) { at.array.set(queue[i].slice(0, 4), i * 4); const c = queue[i][4]; tone.array.set(c, i * 3) } queue = queue.slice(n); bG.instanceCount = n; at.needsUpdate = tone.needsUpdate = true;
    const auto = r.autoClear; r.setRenderTarget(RT); if (wipe) { r.getClearColor(tmpC); const a = r.getClearAlpha(); r.setClearColor(0xffffff, 1); r.clear(); r.setClearColor(tmpC, a); wipe = false } r.autoClear = false; r.render(inkS, camera); r.autoClear = auto; r.setRenderTarget(null);
  }
  // the score grid: 0 paper, 1.. a player, 255 something stands there
  const grid = new Uint8Array(GX * GZ), count = new Int32Array(256); let room = 1;
  function stamp(x, z, R, who, seed = rnd(TAU)) {   // who: a player, or null to rub out
    const id = who ? who.id : 0, m = R * 1.17, i0 = Math.max(0, Math.floor((x - m + W / 2) / CELL)), i1 = Math.min(GX - 1, Math.floor((x + m + W / 2) / CELL)), j0 = Math.max(0, Math.floor((z - m + D / 2) / CELL)), j1 = Math.min(GZ - 1, Math.floor((z + m + D / 2) / CELL)), sure = (R * .84) ** 2;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) * CELL - W / 2 - x, dz = (j + .5) * CELL - D / 2 - z, q = dx * dx + dz * dz; if (q > m * m) continue; if (q > sure && Math.sqrt(q) > R * wavy(Math.atan2(dz, dx), seed)) continue; const k = j * GX + i, was = grid[k]; if (was === 255 || was === id) continue; count[was]--; count[id]++; grid[k] = id }
    queue.push([x, z, R, seed, who ? who.rgb : [1, 1, 1]]);
  }
  const owner = (x, z) => { const i = Math.floor((x + W / 2) / CELL), j = Math.floor((z + D / 2) / CELL); return i < 0 || j < 0 || i >= GX || j >= GZ ? 255 : grid[j * GX + i] };

  // ---------- the desk ----------
  scene.add(mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), wood, 0, -.2, 0, false)); { const o = add(box(W + .5, .18, D + .5, .05), M(0xf3efe4), 0, -.1, 0); o.castShadow = false }
  const paperM = M(0xffffff, { map: RT.texture, roughness: .85 }); paperM.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec2 ip = vec2(vMapUv.x, 1. - vMapUv.y); vec3 ik = texture2D(map, ip).rgb; float wet = smoothstep(.12, .4, length(1. - ik)); vec2 pq = ip * vec2(${W}., ${D.toFixed(1)}); vec2 gl = abs(fract(pq) - .5); float ln = smoothstep(.475, .49, max(gl.x, gl.y));
      vec2 px = vec2(${(.035 / W).toFixed(6)}, 0.), pz = vec2(0., ${(.035 / D).toFixed(6)}); vec2 sl = vec2(dot(texture2D(map, ip + px).rgb - texture2D(map, ip - px).rgb, vec3(-1.)), dot(texture2D(map, ip + pz).rgb - texture2D(map, ip - pz).rgb, vec3(-1.))); float rim = clamp(length(texture2D(map, ip + px).rgb - texture2D(map, ip - px).rgb) + length(texture2D(map, ip + pz).rgb - texture2D(map, ip - pz).rgb), 0., 1.);
      vec3 sheet = mix(vec3(.955, .95, .915), vec3(.70, .84, .93), ln * .75); diffuseColor.rgb = mix(sheet, ik, wet) * (1. - rim * .28);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.9, .3, wet);').replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4(clamp(sl, -1., 1.) * .35, 0., 0.).xzyw).xyz);') };
  scene.add(mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), paperM, 0, .002, 0, false));
  // things round the paper: paint pots, pencils, brushes and a cup
  const metal = M(0xdfe6ea, { roughness: .3 }), woody = M(0xf0c48a), dark = M(0x2b3a4d);
  const tin = (c, R, h, to = scene) => { const g = new THREE.Group(); add(lathe([[0, 0], [R * .97, 0], [R, .06], [R, h - .06], [R * 1.05, h], [R * 1.05, h + .1], [R * .9, h + .1], [R * .88, h - .12], [0, h - .12]]), metal, 0, 0, 0, .016, g); g.add(mesh(new THREE.CylinderGeometry(R * 1.012, R * 1.012, h * .62, 40, 1, true), M(c), 0, h * .48, 0), mesh(new THREE.CircleGeometry(R * .88, 36).rotateX(-Math.PI / 2), M(c, { roughness: .15 }), 0, h - .08, 0, false)); to.add(g); return g };
  const pencil = (c, x, y, z, a, len = 9) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = a; const R = .42; add(new THREE.CylinderGeometry(R, R, len, 6).rotateZ(Math.PI / 2), M(c), 0, 0, 0, .016, g); add(new THREE.ConeGeometry(R * .95, 1.2, 6).rotateZ(-Math.PI / 2), woody, len / 2 + .6, 0, 0, .014, g); add(new THREE.ConeGeometry(.15, .42, 10).rotateZ(-Math.PI / 2), M(c), len / 2 + 1.02, 0, 0, 0, g); add(new THREE.CylinderGeometry(R * 1.05, R * 1.05, .6, 20).rotateZ(Math.PI / 2), metal, -len / 2 - .2, 0, 0, .014, g); add(new THREE.CylinderGeometry(R, R, .6, 20).rotateZ(Math.PI / 2), M(0xff8fa8), -len / 2 - .75, 0, 0, .014, g); scene.add(g) };
  pencil(0xffc21a, -9, .25, -8.4, .05, 8); pencil(0x2fb84f, 8.5, .25, -8.6, Math.PI - .07, 8); pencil(0xff4f5e, -14.8, .25, 2, 1.45, 7); pencil(0x2b7dff, 14.9, .25, 1, -1.62, 7);
  [[-15.6, -7, 0xf2382f], [-13.2, -9.8, 0x2b7dff], [15.8, -7, 0xffc21a], [13.4, -10, 0x9a4df0], [0, -10.4, 0x16b8b2]].forEach(([x, z, c]) => tin(c, 1.35, 1.9).position.set(x, -.2, z)); for (const [x, z, c, a] of [[-4.5, -11, 0xff7f24, .5], [4.5, -11.2, 0xff6bb0, -.4]]) { const o = add(box(2.6, 1.2, 1.5, .2), M(c), x, .4, z); o.rotation.y = a }

  // ---------- small things that fly ----------
  const dummy = new THREE.Object3D(), BITS = 420, bits = [], bitM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), M(0xffffff, { roughness: .3 }), BITS), tint = new THREE.Color(); bitM.setColorAt(0, tint); bitM.frustumCulled = false; scene.add(bitM);
  const bit = (x, y, z, vx, vy, vz, s, life, c) => { if (bits.length < BITS) bits.push({ x, y, z, vx, vy, vz, s, life, all: life, c }) }, burst = (x, y, z, c, n, p = 4, s = .16) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(.3, 1) * p; bit(x, y, z, Math.cos(a) * v, rnd(1, p * 1.1), Math.sin(a) * v, rnd(.5, 1.3) * s, rnd(.4, .8), c) } };
  function moveBits(dt) { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; b.vy -= 13 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.life <= 0 || b.y < 0) { bits[i] = bits.at(-1); bits.pop() } } bits.forEach((b, i) => { dummy.position.set(b.x, b.y, b.z); dummy.scale.setScalar(b.s * Math.min(1, b.life / b.all * 1.8)); dummy.updateMatrix(); bitM.setMatrixAt(i, dummy.matrix); bitM.setColorAt(i, tint.set(b.c)) }); bitM.count = bits.length; bitM.visible = !!bits.length; bitM.instanceMatrix.needsUpdate = bitM.instanceColor.needsUpdate = true }
  const ringG = new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), ring = c => { const o = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); o.position.y = .03; scene.add(o); return o }, drop = o => { scene.remove(o); o.material?.dispose?.() };

  // ---------- who plays: computers fill up to four ----------
  const field = players.map(p => ({ p, name: p.name, color: p.color })), free = COLORS.map(c => c[0]).filter(c => !players.some(p => p.color === c)), names = ['Rosa', 'Finn', 'June']; while (field.length < 4) field.push({ p: null, name: names[field.length - players.length], color: free.splice(Math.floor(free.length / 2), 1)[0] });
  await Promise.all(field.map(async (f, i) => {
    const c = new THREE.Color(f.color); Object.assign(f, { id: i + 1, rgb: [c.r, c.g, c.b], x: 0, z: 0, h: 0, v: 0, inX: 0, inY: 0, q: 0, at: 0, dash: 0, cool: 0, stun: 0, safe: 0, item: null, roll: 0, trail: 0, lx: 0, lz: 0, boost: 1, rounds: [], bumps: 0, think: 0, goal: null, sent: '', away: false, phase: 0 });
    f.man = await Athlete.make('m', f.color); f.man.root.scale.setScalar(SIZE); scene.add(f.man.root);
    f.drum = new THREE.Group(); const dr = add(new THREE.CylinderGeometry(.55, .55, 3, 32).rotateZ(Math.PI / 2), M(f.color, { roughness: .3 }), 0, .55, 1.25, .016, f.drum); f.spin = dr; for (const x of [-1.62, 1.62]) add(new THREE.CylinderGeometry(.2, .2, .26, 16).rotateZ(Math.PI / 2), dark, x, .55, 1.25, .012, f.drum); f.drum.visible = false; scene.add(f.drum);
  })); if (dead) return; const of = p => field.find(f => f.p === p);

  // ---------- HUD ----------
  const css = el('style'); css.textContent = `.splash-row{position:absolute;left:1.4rem;right:1.4rem;bottom:1.1rem;display:flex;justify-content:center;gap:.7rem}.splash-s{display:flex;align-items:center;gap:.6rem;background:#0f3350e0;border-radius:.8rem;padding:.4rem .95rem;font-weight:700;min-width:0;box-shadow:inset 0 -.3rem 0 var(--c)}.splash-s span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.splash-s b{font-weight:900;font-size:1.9rem;line-height:1;font-variant-numeric:tabular-nums}.splash-s.lead{background:#ffc21a;color:#12344f}
    .splash-tag{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#12344f;border:.22rem solid var(--c);border-radius:.7rem;padding:.02rem .6rem;font-weight:900;font-size:1.2rem;white-space:nowrap}.splash-pop{position:absolute;font-weight:900;font-size:2.2rem;color:#fff;text-shadow:0 .12rem .4rem #000d,0 0 .2rem #000;white-space:nowrap;animation:splash-pop 1.3s ease-out forwards}@keyframes splash-pop{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}15%{transform:translate(-50%,-80%) scale(1.15);opacity:1}75%{opacity:1}100%{transform:translate(-50%,-230%);opacity:0}}
    .splash-note{position:absolute;left:0;right:0;bottom:5.2rem;text-align:center}.splash-note div{display:inline-block;background:#0f3350e6;border-radius:1.2rem;padding:.3rem 1.8rem .5rem;font-weight:900;font-size:3rem;line-height:1.1}.splash-note small{font-size:1.7rem;font-weight:700;margin-left:1.2rem;vertical-align:.3rem}.splash-note.up{bottom:7.4rem}.splash-note.go div{background:#d8437f}
    .splash-bar{position:absolute;left:4%;right:4%;bottom:1rem;height:5.4rem;display:flex;background:#fffdf4;border:.35rem solid #0f3350;border-radius:1.2rem;overflow:hidden}.splash-bar div{flex:none;width:0;background:var(--c);display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:900;color:#fff;text-shadow:0 .1rem .3rem #000b;overflow:hidden;white-space:nowrap;font-size:1.25rem;line-height:1.1;transition:width 1.8s cubic-bezier(.3,.7,.3,1)}.splash-bar b{font-size:2.1rem;font-variant-numeric:tabular-nums}`;
  const tags = el('div', 'tags'), head = el('div', 'hud top'), title = el('div', 'pill', 'Ink Splash'), clock = el('div', 'pill'), note = el('div', 'splash-note'), row = el('div', 'splash-row'), bar = el('div', 'splash-bar'); bar.style.display = 'none'; clock.style.cssText = 'min-width:4.6rem;text-align:center;font-size:2rem;font-weight:900;font-variant-numeric:tabular-nums;padding:.25rem 1rem'; head.append(title, clock);
  for (const f of field) { const s = f.cell = el('div', 'splash-s'); s.style.setProperty('--c', f.color); s.append(el('span', '', f.name), f.num = el('b', '', '0%')); row.append(s); f.tag = el('div', 'splash-tag', f.name); f.tag.style.setProperty('--c', f.color); tags.append(f.tag); f.part = el('div'); f.part.style.setProperty('--c', f.color); f.part.append(el('span', '', f.name), f.pct = el('b')); bar.append(f.part) } if (field.length > 6) row.style.fontSize = '1.1rem'; ui.append(css, tags, head, note, row, bar);
  let noteT = 0; const say = (t, sub, secs = 3, cls = '') => { note.className = 'splash-note ' + cls; note.replaceChildren(); noteT = secs; if (!t) return; const d = el('div', '', t); if (sub) d.append(el('small', '', sub)); note.append(d) };
  const scr = V(), place = (e, x, y, z) => { scr.set(x, y, z).project(camera); e.style.left = clamp((scr.x + 1) * 50, 4, 96) + '%'; e.style.top = clamp((1 - scr.y) * 50, 7, 95) + '%' }, pops = [], pop = (x, z, t, c = '#fff') => { const e = el('div', 'splash-pop', t); e.style.color = c; place(e, x, 4.2, z); tags.append(e); pops.push({ e, t: 1.3 }) };

  // ---------- rounds ----------
  const LEN = ctx.test ? 14 : 60, LAST = ctx.test ? 2 : ROUNDS; let now = 0, phase = 'intro', left = ctx.test ? 1.5 : 6, round = 0, map = MAPS[0], stuff = null, eraser = null, itemT = 0, sec = -1, rankT = 0, padT = 0, hidden = false; const crates = [], bombs = [], clouds = [];
  const pct = f => count[f.id] / room * 100, ranked = () => [...field].sort((a, b) => count[b.id] - count[a.id]);
  function build(m) {
    map = m; if (stuff) { scene.remove(stuff); stuff.traverse(o => { if (o.isMesh) o.geometry.dispose() }) } stuff = new THREE.Group(); scene.add(stuff); eraser = null; grid.fill(0); count.fill(0); queue = []; wipe = true;
    m.tins.forEach(([x, z, R], i) => tin(i % 2 ? 0x33475e : 0xffe9c2, R, .95, stuff).position.set(x, 0, z));
    for (const [x, z, w, d] of m.bars) { add(box(w, .55, d, .1), M(0xffd76a), x, .28, z, .016, stuff); for (let i = -d / 2 + .4, k = 0; i < d / 2 - .2; i += .4, k++) stuff.add(mesh(new THREE.BoxGeometry(k % 2 ? w * .3 : w * .55, .02, .06), dark, x - w / 2 + (k % 2 ? w * .15 : w * .275), .56, z + i, false)) }
    if (m.eraser) { const g = new THREE.Group(); add(box(2.7, 1.15, 1.5, .22), M(0xff8fa8), 0, .62, 0, .018, g); add(box(1.5, 1.24, 1.6, .1), M(0x2b7dff), -.62, .63, 0, .016, g); for (const z of [-.3, .3]) { const e = add(new THREE.SphereGeometry(.2, 18, 14).scale(.5, 1.15, 1), M(0xffffff), 1.36, .82, z, .01, g); e.add(mesh(new THREE.SphereGeometry(.1, 14, 10).scale(.5, 1.2, 1), M(0x14202e), .09, 0, 0, false)) } stuff.add(g); eraser = { g, x: 0, z: 0, h: 0, tx: 5, tz: 3, t: 0, spin: 0, trail: 0 } }
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const x = (i + .5) * CELL - W / 2, z = (j + .5) * CELL - D / 2; if (m.tins.some(t => Math.hypot(x - t[0], z - t[1]) < t[2]) || m.bars.some(b => Math.abs(x - b[0]) < b[2] / 2 && Math.abs(z - b[1]) < b[3] / 2)) grid[j * GX + i] = 255 } for (const c of grid) count[c]++; room = count[0];
  }
  function clearAway() { for (const c of crates.splice(0)) { scene.remove(c.g); drop(c.ring) } for (const b of bombs.splice(0)) { scene.remove(b.o); drop(b.ring) } clouds.length = 0 }
  function newRound() {
    round++; clearAway(); build(MAPS[(ctx.test && round === 2 ? 3 : round) - 1]); bar.style.display = 'none'; row.style.display = ''; hidden = false; phase = 'ready'; left = ctx.test ? 1 : 3.4; sec = -1; title.textContent = round === LAST ? 'Last round' : `Round ${round} of ${ROUNDS}`; clock.textContent = LEN;
    field.forEach((f, i) => { const a = (i + round * .5) / field.length * TAU + .4; Object.assign(f, { x: Math.cos(a) * 10.3, z: Math.sin(a) * 5.1, dash: 0, cool: 0, stun: 0, safe: 0, item: null, roll: 0, v: 0, boost: 1, goal: null }); for (let k = 0; k < 4; k++) solid(f); f.h = Math.atan2(-f.x, -f.z); f.lx = f.x; f.lz = f.z; stamp(f.x, f.z, 1.1, f) }); say(map.title, map.eraser ? 'It rubs out everybody’s ink' : '', left); itemT = 3; pads();
  }
  function finish() {
    phase = 'count'; left = ctx.test ? 1.5 : 6.5; clearAway(); snd.go(); clock.textContent = '0'; for (const f of field) { f.rounds.push(Math.round(pct(f) * 10) / 10); f.roll = 0; f.item = null; f.dash = 0; f.stun = 0; if (f.p) ctx.buzz(f.p, 150) }
    row.style.display = 'none'; bar.style.display = ''; for (const f of field) { f.part.style.transition = 'none'; f.part.style.width = '0'; f.pct.textContent = '' } void bar.offsetWidth; for (const f of field) { f.part.style.transition = ''; f.part.style.width = pct(f) + '%'; const n = pct(f); f.pct.textContent = n < 3 ? '' : `${Math.round(n)}%`; f.pct.style.fontSize = n < 7 ? '1.2rem' : ''; f.part.firstChild.style.display = n < 7 ? 'none' : '' } const top = ranked()[0]; say(`${top.name} inked the most`, `${Math.round(pct(top))}% of the page`, 99, 'go up'); snd.clap(1); pads();
  }
  const total = f => Math.round(f.rounds.reduce((a, b) => a + b, 0) * 10) / 10;
  function done() {
    phase = 'over'; const rank = [...new Set(field.map(total))].sort((a, b) => b - a).map(s => field.filter(f => total(f) === s)), won = rank[0].some(f => f.p), groups = rank.map(g => g.filter(f => f.p).map(f => f.p)).filter(g => g.length); if (!won) groups.unshift([]);
    const show = n => `${Math.round(n)}%`; ctx.end(groups, { title: won ? undefined : `${rank[0][0].name} wins`, note: 'The share of the page covered in each round', cols: [...Array.from({ length: LAST }, (_, i) => [`Round ${i + 1}`, p => of(p).rounds[i] ?? 0, { f: show }]), ['Average', p => total(of(p)) / LAST, { f: show }], ['Bumps', p => of(p).bumps]] });
  }

  // ---------- phones ----------
  const state = f => ({ go: phase === 'play' || phase === 'ready', can: phase === 'play' && !f.stun, item: f.item, cool: f.cool > 0, pct: hidden && phase === 'play' ? -1 : Math.round(pct(f)), say: phase === 'intro' ? 'Ink Splash' : phase === 'count' || phase === 'over' ? 'Look at the TV' : phase === 'ready' ? 'Get ready' : f.stun ? 'Splashed!' : f.roll > 0 ? 'Giant roller!' : f.item === 'bomb' ? 'You have a bomb' : 'Cover the page' });
  function pads(all) { for (const f of field) { if (!f.p?.on) continue; const s = state(f), k = JSON.stringify(s); if (all) { f.sent = k; pad(f.p, 'custom', { pad: 'splash', ...s }) } else if (k !== f.sent) { f.sent = k; padSet(f.p, s) } } }

  // ---------- moving ----------
  function solid(f, R = BODY) { let hit = false; for (const [x, z, q] of map.tins) { const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz) || 1; if (d < q + R) { f.x = x + dx / d * (q + R); f.z = z + dz / d * (q + R); hit = true } } for (const [x, z, w, d] of map.bars) { const px = clamp(f.x, x - w / 2, x + w / 2), pz = clamp(f.z, z - d / 2, z + d / 2), dx = f.x - px, dz = f.z - pz, l = Math.hypot(dx, dz); if (l >= R) continue; hit = true; if (l < .001) f.x = x + (f.x < x ? -1 : 1) * (w / 2 + R); else { f.x = px + dx / l * R; f.z = pz + dz / l * R } } const ox = f.x, oz = f.z; f.x = clamp(f.x, -HX, HX); f.z = clamp(f.z, -HZ, HZ); return hit || ox !== f.x || oz !== f.z }
  const size = f => BRUSH * f.boost * (f.p?.kid ? 1.2 : 1);
  function hurt(f, by, secs = .9) { if (f.stun > 0 || f.safe > 0) return false; f.stun = f.p?.kid ? secs * .6 : secs; f.safe = f.stun + 1.4; f.dash = 0; f.roll = 0; burst(f.x, 1, f.z, by.color, 22, 5, .17); stamp(f.x, f.z, 1.7, by); by.bumps++; snd.splash(); pop(f.x, f.z, 'Splat!', by.color); if (f.p) ctx.buzz(f.p, 260); if (by.p) ctx.buzz(by.p, 60, true); pads(); return true }
  function act(f) {
    if (phase !== 'play' || f.stun > 0) return; if (f.item === 'bomb') { f.item = null; const reach = 5.2, x = clamp(f.x + Math.sin(f.h) * reach, -HX, HX), z = clamp(f.z + Math.cos(f.h) * reach, -HZ, HZ), o = add(new THREE.SphereGeometry(.5, 24, 18), M(f.color, { roughness: .2 }), f.x, 1.4, f.z, .018), g = ring(f.color); g.position.x = x; g.position.z = z; g.scale.setScalar(2.9); bombs.push({ f, o, ring: g, x0: f.x, z0: f.z, x, z, t: 0 }); snd.whoosh(); pads(); return }
    if (f.cool > 0 || f.roll > 0) return; f.dash = DASH; f.cool = REST; stamp(f.x, f.z, 1, f); burst(f.x, .4, f.z, f.color, 8, 3, .12); snd.whoosh(); pads();
  }
  function move(f, dt) {
    for (const k of ['cool', 'stun', 'safe', 'roll']) f[k] = Math.max(0, f[k] - dt); let x = f.inX, z = -f.inY; if (f.p && performance.now() - f.at > 1300) x = z = 0; let l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; l = 1 } if (l < .2) l = 0;
    if (f.stun > 0) { f.v *= Math.exp(-dt * 9); return } if (l) f.h += clamp(turn(f.h, Math.atan2(x, z)), -11 * dt, 11 * dt); const o = owner(f.x, f.z), top = (f.roll > 0 ? SPEED.roll : o === f.id ? SPEED.own : o && o < 255 ? SPEED.other : SPEED.paper) * (f.p ? 1 : .8), want = f.dash > 0 ? SPEED.dash : l * top; f.v = f.dash > 0 ? want : lerp(f.v, want, 1 - Math.exp(-dt * 11)); f.dash = Math.max(0, f.dash - dt);
    const ox = f.x, oz = f.z; f.x += Math.sin(f.h) * f.v * dt; f.z += Math.cos(f.h) * f.v * dt; if (solid(f)) f.blocked = (f.blocked || 0) + dt; else f.blocked = 0; const gone = Math.hypot(f.x - f.lx, f.z - f.lz);
    // a trail without gaps: a splat every small step, with drops thrown to the side
    const gap = f.roll > 0 ? .25 : .16; if (gone >= gap) { const n = Math.ceil(gone / gap); for (let i = 1; i <= n; i++) { const u = i / n, px = lerp(f.lx, f.x, u), pz = lerp(f.lz, f.z, u); if (f.roll > 0) for (const s of [-1.05, 0, 1.05]) stamp(px + Math.cos(f.h) * s + Math.sin(f.h) * .9, pz - Math.sin(f.h) * s + Math.cos(f.h) * .9, .68, f, -1); else { f.ran = (f.ran || 0) + gone / n; stamp(px, pz, size(f) * (f.dash > 0 ? 1.7 : 1) * (1 + Math.sin(f.ran * 2.1) * .07 + Math.sin(f.ran * 5.3) * .04), f, -1) } } f.lx = f.x; f.lz = f.z; if (Math.random() < .13) { const a = rnd(TAU), q = size(f) * rnd(1.4, 1.9); stamp(f.x + Math.cos(a) * q, f.z + Math.sin(a) * q, rnd(.1, .2), f) } if (Math.random() < .3) bit(f.x, .2, f.z, rnd(-1, 1), rnd(1, 2.6), rnd(-1, 1), .08, .5, f.color) }
    f.moved = Math.hypot(f.x - ox, f.z - oz) / Math.max(dt, .001);
  }
  function bump() {
    for (let i = 0; i < field.length; i++) for (let j = i + 1; j < field.length; j++) { const a = field[i], b = field[j]; if (a.away || b.away) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < 1.45) { if (a.dash > 0 && b.dash <= 0) hurt(b, a); else if (b.dash > 0 && a.dash <= 0) hurt(a, b) } if (d < BODY * 2) { const k = (BODY * 2 - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; solid(a); solid(b) } }
    for (const a of field) if (a.roll > 0 && !a.away) for (const b of field) if (b !== a && !b.away) { const dx = b.x - a.x, dz = b.z - a.z, f = dx * Math.sin(a.h) + dz * Math.cos(a.h), s = dx * Math.cos(a.h) - dz * Math.sin(a.h); if (f > 0 && f < 2 && Math.abs(s) < 1.8) hurt(b, a, 1.1) }
  }
  // ---------- computers: go where the most ink can be gained, grab crates, and use what they have ----------
  function think(f, dt) {
    f.think -= dt; if (f.blocked > .35) { f.think = 0; f.blocked = 0 } if (f.think <= 0 || !f.goal || Math.hypot(f.goal[0] - f.x, f.goal[1] - f.z) < .7) {
      f.think = rnd(.7, 1.5); let best = -9; const c = crates.filter(c => c.y < 3).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; if (c && Math.hypot(c.x - f.x, c.z - f.z) < 5 && Math.random() < .4) f.goal = [c.x, c.z]; else for (let i = 0; i < 9; i++) { const a = rnd(TAU), d = rnd(2, 6.5), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (Math.abs(x) > HX || Math.abs(z) > HZ) continue; let s = 0; for (let k = 1; k <= 6; k++) { const o = owner(lerp(f.x, x, k / 6), lerp(f.z, z, k / 6)); s += o === f.id ? 0 : o === 255 ? -2.5 : 1 } s += rnd(1.6) - Math.abs(turn(f.h, Math.atan2(x - f.x, z - f.z))) * .5; if (s > best) { best = s; f.goal = [x, z] } }
      const near = field.some(o => o !== f && !o.away && Math.hypot(o.x - f.x, o.z - f.z) < 3.2 && Math.abs(turn(f.h, Math.atan2(o.x - f.x, o.z - f.z))) < .45); if (f.item === 'bomb' ? Math.random() < .5 : near ? Math.random() < .15 : Math.random() < .08) act(f)
    } if (!f.goal) { f.inX = f.inY = 0; return } const dx = f.goal[0] - f.x, dz = f.goal[1] - f.z, d = Math.hypot(dx, dz) || 1; f.inX = dx / d; f.inY = -dz / d;
  }

  // ---------- crates, bombs, rain and the eraser ----------
  function crate(kind = pick(['bomb', 'bomb', 'roll', 'rain'])) {
    const last = ranked().filter(f => !f.away).at(-1), by = Math.random() < .45 ? last : null; let x = 0, z = 0; for (let i = 0; i < 40; i++) { x = by ? by.x + rnd(-4, 4) : rnd(-HX, HX); z = by ? by.z + rnd(-3, 3) : rnd(-HZ, HZ); const t = { x, z }; if (Math.abs(x) < HX - .4 && Math.abs(z) < HZ - .4 && !solid(t, 1) && !crates.some(c => Math.hypot(c.x - x, c.z - z) < 3)) break; if (i === 39) return }
    const g = new THREE.Group(); if (kind === 'bomb') { add(new THREE.SphereGeometry(.62, 26, 20), M(0x33475e, { roughness: .25 }), 0, .7, 0, .02, g); add(new THREE.CylinderGeometry(.17, .2, .24, 16), metal, 0, 1.36, 0, .012, g); add(new THREE.SphereGeometry(.13, 12, 10), M(0xff8a2a, { emissive: 0xff5a00, emissiveIntensity: .8 }), 0, 1.6, 0, .01, g) }
    else if (kind === 'roll') { add(new THREE.CylinderGeometry(.42, .42, 1.5, 28).rotateZ(Math.PI / 2), M(0xff6bb0), 0, 1.15, 0, .02, g); add(new THREE.CylinderGeometry(.06, .06, .8, 10), metal, 0, .6, 0, .012, g); add(new THREE.CapsuleGeometry(.14, .4, 6, 14), M(0xffc21a), 0, .22, 0, .014, g) }
    else { for (const [x, y, q] of [[0, 1, .5], [-.5, .85, .36], [.5, .85, .38]]) add(new THREE.SphereGeometry(q, 22, 16), M(0xffffff), x, y, 0, .018, g); for (const x of [-.4, 0, .4]) add(new THREE.SphereGeometry(.12, 12, 10).scale(1, 1.4, 1), M(0x2b9fff), x, .3, 0, .012, g) }
    g.position.set(x, 13, z); g.scale.setScalar(1.15); scene.add(g); const q = ring(0xffc21a); q.position.x = x; q.position.z = z; crates.push({ kind, g, ring: q, x, z, y: 13, t: 0 });
  }
  function things(dt) {
    if (phase === 'play' && (itemT -= dt) <= 0) { itemT = rnd(3.2, 4.8) * (field.length > 5 ? .7 : 1); if (crates.length < 3 && left > 3) crate() }
    for (let i = crates.length - 1; i >= 0; i--) { const c = crates[i]; c.t += dt; const fell = c.y > 0; c.y = Math.max(0, c.y - dt * 13); if (fell && !c.y) snd.thud(.4); c.g.position.y = c.y + (c.y ? 0 : Math.abs(Math.sin(c.t * 3)) * .18); c.g.rotation.y = c.t * 1.6; c.ring.scale.setScalar(1.05 + Math.sin(c.t * 6) * .12); if (c.y > .8 || phase !== 'play') continue; const f = field.find(f => !f.away && !f.stun && Math.hypot(f.x - c.x, f.z - c.z) < 1.25); if (!f) continue;
      scene.remove(c.g); drop(c.ring); crates.splice(i, 1); snd.good(); if (f.p) ctx.buzz(f.p, 80); pop(f.x, f.z, ITEMS[c.kind][0] + '!', '#ffe066'); if (c.kind === 'bomb') f.item = 'bomb'; else if (c.kind === 'roll') { f.roll = 5; f.dash = 0 } else for (let k = 0; k < 9; k++) { let x, z; for (let n = 0; n < 12; n++) { x = rnd(-HX, HX); z = rnd(-HZ, HZ); const o = owner(x, z); if (o !== f.id && o !== 255) break } clouds.push({ f, x, z, y: 11 + k * 2.6, R: rnd(1, 1.4) }) } pads() }
    for (let i = bombs.length - 1; i >= 0; i--) { const b = bombs[i]; b.t += dt / .75; const u = Math.min(1, b.t); b.o.position.set(lerp(b.x0, b.x, u), 1.2 + Math.sin(u * Math.PI) * 3 - u * .8, lerp(b.z0, b.z, u)); b.ring.material.opacity = .5 + Math.sin(now * 24) * .4; if (u < 1) continue; scene.remove(b.o); drop(b.ring); bombs.splice(i, 1); stamp(b.x, b.z, 2.7, b.f); for (let k = 0; k < 9; k++) { const a = rnd(TAU), d = rnd(2.8, 3.9); stamp(b.x + Math.cos(a) * d, b.z + Math.sin(a) * d, rnd(.18, .5), b.f) } burst(b.x, .6, b.z, b.f.color, 60, 8, .24); snd.pop(); snd.splash(); for (const f of field) if (f !== b.f && !f.away && Math.hypot(f.x - b.x, f.z - b.z) < 2.5) hurt(f, b.f, 1.1) }
    for (let i = clouds.length - 1; i >= 0; i--) { const c = clouds[i]; c.y -= dt * 12; if (c.y < 14) bit(c.x, c.y, c.z, 0, 0, 0, .3, .13, c.f.color); if (c.y <= 0) { stamp(c.x, c.z, c.R, c.f); burst(c.x, .2, c.z, c.f.color, 9, 3, .13); snd.splash(); clouds.splice(i, 1) } }
    const e = eraser; if (e) {
      if (phase === 'play') { e.t -= dt; e.spin = Math.max(0, e.spin - dt); if (e.t <= 0 || Math.hypot(e.tx - e.x, e.tz - e.z) < .6) { e.t = rnd(2.5, 4.5); let best = -1; for (let k = 0; k < 10; k++) { const x = rnd(-HX + 1.2, HX - 1.2), z = rnd(-HZ + 1, HZ - 1), o = owner(x, z), s = (o && o < 255 ? 1 : 0) + rnd(.6); if (s > best) { best = s; e.tx = x; e.tz = z } } }
        e.h += clamp(turn(e.h, Math.atan2(e.tx - e.x, e.tz - e.z)), -2.6 * dt, 2.6 * dt); const v = e.spin ? 6.5 : 2.9; e.x += Math.sin(e.h) * v * dt; e.z += Math.cos(e.h) * v * dt; if (solid(e, 1.35)) e.t = Math.min(e.t, .4); e.trail += v * dt; if (e.trail > .35) { e.trail = 0; stamp(e.x, e.z, 1.35, null) }
        for (const f of field) { const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz) || 1; if (d > 1.9 || f.away) continue; if (f.dash > 0 && !e.spin) { e.h = Math.atan2(-dx, -dz); e.tx = clamp(e.x - dx / d * 8, -HX + 1.2, HX - 1.2); e.tz = clamp(e.z - dz / d * 8, -HZ + 1, HZ - 1); e.t = 2; e.spin = .9; snd.thud(.8); pop(e.x, e.z, 'Go away!', '#ff8fa8') } f.x = e.x + dx / d * 1.9; f.z = e.z + dz / d * 1.9; solid(f) } }
      e.g.position.set(e.x, phase === 'play' ? Math.abs(Math.sin(now * 9)) * .06 : 0, e.z); e.g.rotation.y = e.h - Math.PI / 2 + Math.sin(now * 13) * .05;
    }
  }

  function draw(dt) {
    const best = phase === 'count' || phase === 'over' ? ranked()[0] : null; field.forEach((f, i) => {
      const m = f.man, R = m.root; R.visible = !f.away; f.tag.hidden = f.away; if (f.away) { f.drum.visible = false; return } R.position.set(f.x, 0, f.z); f.drum.visible = f.roll > 0; f.drum.position.set(f.x, 0, f.z); f.drum.rotation.y = f.h; if (f.roll > 0) f.spin.rotation.x += f.v * dt / .55; const t = now * 6 + i;
      if (phase === 'intro' || phase === 'count' || phase === 'over') { R.rotation.y += turn(R.rotation.y, 0) * Math.min(1, dt * 6); const glad = !best || best === f, j = glad ? Math.max(0, Math.sin(t)) * .4 : 0; R.position.y = j; m.pose(glad ? { drop: j ? 0 : .1, side: Math.sin(t / 2) * .1, feet: [{ x: .15, y: 0, z: .05 }, { x: -.15, y: 0, z: .05 }], hands: [V(.55, 1.75 + Math.sin(t) * .12, .1), V(-.55, 1.75 + Math.sin(t + 1) * .12, .1)] } : { drop: .1, head: Math.sin(t / 4) * .3, feet: [{ x: .13, y: 0, z: .03 }, { x: -.13, y: 0, z: .03 }], hands: [V(.4, .8, .14), V(-.4, .8, .14)] }) }
      else if (f.stun > 0) { R.rotation.y = f.h + f.stun * 9; m.pose({ drop: .45, lean: .1, side: Math.sin(now * 16) * .12, feet: [{ x: .24, y: 0, z: .1 }, { x: -.24, y: 0, z: .1 }], hands: [V(.5, 1.3, .2), V(-.5, 1.3, .2)] }) }
      else { R.rotation.y = f.h; const g = m.gait(dt, f.v < .3 ? 0 : f.v * 1.1); if (f.dash > 0) { g.lean = .7; g.hands = [V(.3, 1.3, .6), V(-.3, 1.3, .6)] } else if (f.roll > 0) { g.lean = .35; g.hands = [V(.35, .85, .75), V(-.35, .85, .75)] } else if (f.item === 'bomb') g.hands = [V(.35, 1.95, .1), V(-.35, 1.95, .1)]; m.pose(g) }
      if (f.item === 'bomb') { if (!f.ball) { f.ball = add(new THREE.SphereGeometry(.42, 22, 16), M(f.color, { roughness: .2 }), 0, 2.35, .05, .018, R) } f.ball.visible = true } else if (f.ball) f.ball.visible = false; place(f.tag, f.x, (f.item === 'bomb' ? 3.4 : 2.6) + R.position.y, f.z);
    });
  }
  const LOOK = V(0, 0, .55), aim = () => { const k = Math.max(1, 1.74 / camera.aspect); camera.position.set(0, 22.5 * k, 17 * k); camera.lookAt(LOOK) }; aim(); build(MAPS[0]); field.forEach((f, i) => { f.x = (i - (field.length - 1) / 2) * Math.min(2.8, 21 / field.length); f.z = 3.6; stamp(f.x, f.z, 1.25, f) }); clock.textContent = LEN; say('Cover the page in your ink', 'The most ink when time runs out wins', 99); pads(true);

  function frame(dt) {
    if (dead) return; now += dt; S.pace(dt); aim(); if (noteT > 0 && (noteT -= dt) <= 0) note.replaceChildren(); if (phase !== 'over') left -= dt;
    if (phase === 'intro') { if (left <= 0) newRound() } else if (phase === 'ready') { const s = Math.ceil(left); if (s !== sec && s > 0 && s < 4) { sec = s; clock.textContent = s; snd.tick() } if (left <= 0) { phase = 'play'; left = LEN; sec = -1; say('Go!', '', 1, 'go'); snd.go(); pads() } }
    else if (phase === 'play') {
      const s = Math.ceil(Math.max(0, left)); if (s !== sec) { sec = s; clock.textContent = s; if (s <= 5 && s) snd.tick() } if (!hidden && !ctx.test && left < HIDE) { hidden = true; say('Who is ahead?', 'The scores are hidden now', 2.5); if (round === LAST) ctx.hurry() }
      if ((rankT -= dt) <= 0) { rankT = .5; const o = ranked().filter(f => !f.away); o.forEach((f, i) => f.boost = 1 + .22 * (o.length > 1 ? i / (o.length - 1) : 0)); for (const f of field) { f.num.textContent = hidden ? '?' : `${Math.round(pct(f))}%`; f.cell.classList.toggle('lead', !hidden && f === o[0] && pct(f) >= 1) } }
      for (const f of field) { if (f.away) continue; if (!f.p) think(f, dt); move(f, dt) } bump(); if (left <= 0) finish();
    } else if (phase === 'count' && left <= 0) round < LAST ? newRound() : done();
    things(dt); if ((padT -= dt) <= 0) { padT = .3; pads() } for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t -= dt) <= 0) { pops[i].e.remove(); pops.splice(i, 1) } moveBits(dt); draw(dt); paintInk(); S.render();
  }
  return {
    scene, field, frame, crates, stamp, crate, RT, count, grid, owner, act, get phase() { return phase }, get round() { return round }, get eraser() { return eraser }, get clock() { return left }, set clock(v) { left = v }, share: pct,
    input(p, d) { const f = of(p); if (!f) return; if (d.k === 's') { const q = +d.q || 0; if (q < f.q) return; f.q = q; f.inX = clamp(+d.x || 0, -1, 1); f.inY = clamp(+d.y || 0, -1, 1); f.at = performance.now() } else if (d.k === 'act') act(f) },
    left(p) { const f = of(p); if (f) { f.away = true; f.inX = f.inY = 0; f.roll = f.dash = 0 } }, back(p) { const f = of(p); if (!f) return; f.away = false; f.safe = 1.5; f.lx = f.x; f.lz = f.z; if (phase !== 'over') { const s = state(f); f.sent = JSON.stringify(s); pad(p, 'custom', { pad: 'splash', ...s }) } },
    dispose() { dead = true; for (const t of junk) t.dispose(); S.dispose() },
  };
}
