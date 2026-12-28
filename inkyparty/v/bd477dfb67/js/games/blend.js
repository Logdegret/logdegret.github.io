// Blend In: every player is one of the identical Inkys strolling round a square. Collect coins without standing out, and splat the
// other players when you spot them. Players and computers walk with the same legs (step), so only their choices give them away.
// The TV never shows who took a coin: coins are counted at the end of a round, and being caught costs half of those you carry.
// Splats and mistakes are public.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { THREE, V, clamp, lerp, rnd, world, sun, surface, mesh, outline, trees, instanced, Athlete } from '../kit.js';
import { tone } from '../sound.js';

const TAU = Math.PI * 2, HX = 11.4, HZ = 6.4, SPEED = 2.1, SIZE = 1.15, BODY = .55, CROWD = '#cdc3f2', STEPS = 24;
const POINTS = { splat: 4, wrong: 2, safe: 3 }, REACH = 2.7, ROUNDS = 3, COINS = 6;
// what the crowd walks round: [x, z, radius]
const BLOCKS = [[0, -.4, 2.35], [-7, 3.1, 1], [7, 3.1, 1]];
const PLACES = [{ name: 'the ice cream', x: -7.6, z: -4.6 }, { name: 'the balloons', x: 7.6, z: -4.6 }, { name: 'the fountain', x: 0, z: 2.9 }];
const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d };
const pick = l => l[Math.floor(Math.random() * l.length)], shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l };
const clear = (x, z, r = .7) => BLOCKS.every(b => Math.hypot(x - b[0], z - b[1]) > b[2] + r);
const spot = () => { for (let i = 0; i < 60; i++) { const x = rnd(-HX, HX), z = rnd(-HZ, HZ); if (clear(x, z)) return [x, z] } return [0, 5] };
// true when somebody can walk straight from a to b without meeting a block
const straight = (x, z, tx, tz) => BLOCKS.every(([bx, bz, r]) => { const dx = tx - x, dz = tz - z, l = dx * dx + dz * dz || 1, u = clamp(((bx - x) * dx + (bz - z) * dz) / l, 0, 1); return Math.hypot(x + dx * u - bx, z + dz * u - bz) > r + .55 });
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };

// ---------- the crowd: Inky frozen in every step of a walk, each step one shape that is drawn for everybody who is in it ----------
async function crowdShapes() {
  const a = await Athlete.make('m', CROWD), bake = () => {
    a.root.updateMatrixWorld(true); const fill = [], ink = []; a.root.traverse(o => {
      if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.deleteAttribute('uv'); if (o.material.side === THREE.BackSide) return ink.push(g);
      const n = g.attributes.position.count, c = new Float32Array(n * 3), k = o.material.color; for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); fill.push(g);
    }); const r = [mergeGeometries(fill), mergeGeometries(ink)]; for (const g of [...fill, ...ink]) g.dispose(); return r;
  }, out = [];
  for (let i = 0; i < STEPS; i++) { a.phase = i / STEPS * TAU; a.pose(a.gait(0, 2.5)); a.eyes.scale.y = 1; out.push(bake()) }
  const idle = () => a.pose({ drop: .06, lean: .06, feet: [{ x: .13, y: 0, z: .03 }, { x: -.13, y: 0, z: .03 }], hands: [V(.4, .8, .14), V(-.4, .8, .14)] });
  idle(); a.eyes.scale.y = 1; out.push(bake()); idle(); a.eyes.scale.y = .12; out.push(bake()); return out;   // standing, and standing with the eyes shut
}

export async function start(ctx) {
  const { ui, el, players, pad, padSet, snd } = ctx, W = world(ctx, { fov: 34, sharp: true }), { scene, camera } = W, junk = []; let dead = false;
  sun(scene, V(-16, 34, 18), { span: 20, power: 3.2 }); scene.fog = new THREE.Fog(0xcdf0ff, 70, 200);
  const grass = await surface('grass', 40, 40), [shapes] = await Promise.all([crowdShapes(), W.ready]);
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...o }), add = (g, m, x, y, z, ink = .014, to = scene) => { const o = mesh(g, m, x, y, z); if (ink) o.add(outline(g, ink)); to.add(o); return o };
  const box = (w, h, d, r = .12) => new RoundedBoxGeometry(w, h, d, 4, r), lathe = (p, n = 40) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);

  // ---------- the square ----------
  scene.add(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), grass, 0, -.12, 0, false));
  const PX = 28, PZ = 17.5, paving = canvas(2240, 1400, (g, w, h) => {
    const k = w / PX, cx = w / 2, cy = h / 2 - .4 * k; g.fillStyle = '#f3dfbd'; g.fillRect(0, 0, w, h); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, S = 1.4 * k;
    for (let y = 0; y * S < h; y++) for (let x = -1; x * S < w; x++) { g.fillStyle = ['#f5e3c4', '#f0dab4', '#f8e8cd', '#eed5ac'][Math.floor(r() * 4)]; g.beginPath(); g.roundRect(x * S + (y % 2 ? S / 2 : 0) + 3, y * S + 3, S - 6, S - 6, 12); g.fill() }
    for (const [R, a, b, n] of [[5.1, '#f0a07c', '#f7bd9b', 40], [4.2, '#8fd3d1', '#b4e5e1', 32]]) for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : b; g.beginPath(); g.arc(cx, cy, R * k, i / n * TAU, (i + .92) / n * TAU); g.arc(cx, cy, (R - .8) * k, (i + .92) / n * TAU, i / n * TAU, true); g.fill() }
    g.strokeStyle = '#d98f68'; g.lineWidth = .28 * k; g.strokeRect(.3 * k, .3 * k, w - .6 * k, h - .6 * k);
  }); junk.push(paving); { const o = add(box(PX, .3, PZ, .1), M(0xe0b486), 0, -.155, 0); o.castShadow = false; const f = mesh(new THREE.PlaneGeometry(PX - .3, PZ - .3).rotateX(-Math.PI / 2), M(0xffffff, { map: paving, roughness: .9 }), 0, .005, 0, false); scene.add(f) }
  // the fountain
  const stone = M(0xfff4e2), blue = M(0x4cc4f0, { roughness: .15 }), [fx, fz] = BLOCKS[0];
  add(lathe([[1.9, 0], [2.3, 0], [2.35, .12], [2.25, .5], [2.36, .62], [2.3, .78], [1.98, .78], [1.92, .62], [1.92, .2]], 56), stone, fx, 0, fz, .016); scene.add(mesh(new THREE.CircleGeometry(1.95, 48).rotateX(-Math.PI / 2), blue, fx, .58, fz, false));
  add(lathe([[0, 0], [.42, 0], [.3, .5], [.24, 1.2], [.95, 1.5], [1.05, 1.62], [.9, 1.64], [.3, 1.5], [0, 1.5]]), stone, fx, .3, fz, .016); scene.add(mesh(new THREE.CircleGeometry(.92, 36).rotateX(-Math.PI / 2), blue, fx, 1.88, fz, false)); add(new THREE.SphereGeometry(.3, 24, 18), M(0xffc21a, { roughness: .3 }), fx, 2.1, fz);
  // two flower tubs
  for (const [x, z] of BLOCKS.slice(1)) { add(lathe([[0, 0], [.72, 0], [.9, .6], [.98, .66], [.95, .8], [.8, .8], [.78, .7], [0, .7]]), M(0xf0805a), x, 0, z); add(new THREE.SphereGeometry(.78, 24, 16).scale(1, .62, 1), M(0x5fbf4a), x, .85, z); const cols = [0xff6bb0, 0xffd23f, 0xffffff]; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = i % 2 ? .62 : .36; add(new THREE.SphereGeometry(.14, 12, 10), M(cols[i % 3]), x + Math.cos(a) * r, 1.16 + (i % 2 ? 0 : .16), z + Math.sin(a) * r, .008) } }
  // striped canopies: the ice cream stall and the balloon stall
  const stripes = (a, b) => { const t = canvas(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * w / 8, 0, w / 8, h) } }); junk.push(t); return M(0xffffff, { map: t }) };
  const stall = (x, z, a, base) => { const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); add(box(3.2, 1.15, 1.3), M(base), 0, .58, 0, .016, g); add(box(3.5, .16, 1.6, .07), stone, 0, 1.2, 0, .014, g); for (const s of [-1.5, 1.5]) add(new THREE.CylinderGeometry(.06, .06, 1.7, 10), stone, s, 2, -.4, .01, g); add(new THREE.CylinderGeometry(1.25, 1.25, 3.7, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, .55, 1).rotateX(.2), stripes(a, '#ffffff'), 0, 2.75, 0, .016, g); return g };
  { const g = stall(-7.8, -7.6, '#ff6bb0', 0xffa6cf); add(new THREE.ConeGeometry(.42, 1.2, 24).rotateX(Math.PI), M(0xe3a04e), 0, 4.1, .2, .014, g); [[0, 4.9, 0xfff3d6], [-.3, 4.85, 0xff8fc0], [.3, 4.85, 0x8fe0c0]].forEach(([x, y, c]) => add(new THREE.SphereGeometry(.4, 24, 18), M(c), x, y, .2, .014, g)); for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(.2, 16, 12), M([0xff8fc0, 0x8fe0c0, 0xfff3d6, 0xb07a4a][i]), -1 + i * .66, 1.42, .3, .01, g) }
  const floats = []; { const g = stall(7.8, -7.6, '#2b9fff', 0x8fd0ff); [0xff4f5e, 0xffc21a, 0x2fb84f, 0x2b7dff, 0xff7f24, 0xff6bb0].forEach((c, i) => { const o = add(new THREE.SphereGeometry(.42, 24, 18).scale(1, 1.18, 1), M(c, { roughness: .25 }), -1.4 + i * .56, 4.05 + (i % 2) * .6, .3, .014, g); floats.push(o); g.add(mesh(new THREE.CylinderGeometry(.015, .015, 2.4, 5), M(0xffffff), -1.4 + i * .56, 2.4, .3, false)) }) }
  // a row of bright houses behind, hedges and trees round the rest
  const face = c => { const t = canvas(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (const y of [34, 140]) for (const x of [34, 150]) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, 72, 78, 12); g.fill(); g.fillStyle = '#74c8ee'; g.beginPath(); g.roundRect(x + 9, y + 9, 54, 60, 6); g.fill(); g.fillStyle = '#fff'; g.fillRect(x + 32, y + 9, 8, 60) } }); junk.push(t); return M(0xffffff, { map: t }) };
  ['#ffd27a', '#ff9d86', '#a8dc8c', '#ffb3d1', '#9fd2ff', '#ffc89a'].forEach((c, i) => { const x = -14.5 + i * 5.8, h = 4.6 + (i * 7 % 3) * .7; add(new THREE.BoxGeometry(5, h, 4), face(c), x, h / 2, -14.4, .016); add(new THREE.CylinderGeometry(.2, 3.6, 2, 4).rotateY(Math.PI / 4).scale(1.06, 1, .9), M([0xd9583f, 0x3f86c9, 0xb5533f][i % 3]), x, h + 1, -14.4, .016) });
  const bushG = new THREE.SphereGeometry(.8, 20, 14).scale(1, .8, 1), bushM = M(0x57b545); for (let x = -13; x <= 13; x += 1.5) if (Math.abs(Math.abs(x) - 7.8) > 2.4) add(bushG, bushM, x, .4, -9.3); for (const s of [-14.9, 14.9]) for (let z = -8; z <= 9; z += 1.5) add(bushG, bushM, s, .4, z);
  const wood = []; for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; wood.push([s * rnd(17, 27), -.1, -11 + i * .85, rnd(3.4, 5), i % 3 ? 0 : 1]) } scene.add(await trees(wood)); if (dead) return;

  // ---------- drawing the crowd ----------
  const N = 24 + Math.min(8, Math.max(3, players.length)), skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .55, clearcoat: .2, envMapIntensity: .45 }), line = new THREE.MeshBasicMaterial({ color: 0x14283c, side: THREE.BackSide, toneMapped: false });
  line.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * .034;') }; line.customProgramCacheKey = () => 'blend-ink';
  const looks = shapes.map(([f, k]) => { const a = instanced(f, skin, N), b = new THREE.InstancedMesh(k, line, N); a.castShadow = a.receiveShadow = true; for (const o of [a, b]) { o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; scene.add(o) } return { a, b, n: 0 } }), dummy = new THREE.Object3D();
  function drawCrowd() {
    for (const l of looks) l.n = 0;
    for (const a of crowd) { if (a.gone || a.show) continue; const blink = (now + a.off) % 3.7 < .13, l = looks[a.v > .5 ? Math.floor((a.phase % TAU + TAU) % TAU / TAU * STEPS) % STEPS : STEPS + (blink ? 1 : 0)], y = a.flat ? lerp(1, .18, Math.min(1, a.flat * 5)) : 1 + Math.sin(now * 2.3 + a.off) * .012, w = SIZE * a.size, fat = Math.min(1.35, 1 / Math.sqrt(y)); dummy.position.set(a.x, 0, a.z); dummy.rotation.y = a.h; dummy.scale.set(w * fat, w * y, w * fat); dummy.updateMatrix(); l.a.setMatrixAt(l.n, dummy.matrix); l.b.setMatrixAt(l.n++, dummy.matrix) }
    for (const { a, b, n } of looks) { a.count = b.count = n; a.visible = b.visible = n > 0; a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true }
  }

  // ---------- ink, puffs and sparkles ----------
  const BITS = 360, bits = [], bitM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), M(0xffffff, { roughness: .4 }), BITS), tint = new THREE.Color(); bitM.setColorAt(0, tint); bitM.frustumCulled = false; bitM.castShadow = false; scene.add(bitM);
  const bit = (x, y, z, vx, vy, vz, s, life, c, fall = 12) => { if (bits.length < BITS) bits.push({ x, y, z, vx, vy, vz, s, life, all: life, c, fall }) };
  const burst = (x, y, z, c, n, p = 4, s = .16) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(.3, 1) * p; bit(x, y, z, Math.cos(a) * v, rnd(1, p * 1.1), Math.sin(a) * v, rnd(.5, 1.3) * s, rnd(.4, .8), c) } };
  const puff = (x, z, c = '#ffffff') => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, v = rnd(1, 2.4); bit(x + Math.cos(a) * .4, rnd(.4, 1.8), z + Math.sin(a) * .4, Math.cos(a) * v, rnd(.2, 1), Math.sin(a) * v, rnd(.25, .45), rnd(.35, .6), c, 0) } };
  function moveBits(dt) { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; b.vy -= b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.life <= 0 || b.y < 0) { bits[i] = bits.at(-1); bits.pop() } } bits.forEach((b, i) => { dummy.position.set(b.x, b.y, b.z); dummy.rotation.y = 0; dummy.scale.setScalar(b.s * Math.min(1, b.life / b.all * 1.8)); dummy.updateMatrix(); bitM.setMatrixAt(i, dummy.matrix); bitM.setColorAt(i, tint.set(b.c)) }); bitM.count = bits.length; bitM.visible = bits.length > 0; bitM.instanceMatrix.needsUpdate = bitM.instanceColor.needsUpdate = true }
  const splatT = canvas(256, 256, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU, r = w * (.27 + .05 * Math.sin(a * 5 + 1) + .035 * Math.sin(a * 9) + .03 * Math.sin(a * 3)); g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r) } g.fill(); for (const [a, r, s] of [[.4, .4, .045], [1.5, .42, .03], [2.4, .4, .05], [3.6, .41, .035], [4.6, .4, .05], [5.6, .42, .03]]) { g.beginPath(); g.arc(w / 2 + Math.cos(a) * r * w, w / 2 + Math.sin(a) * r * w, s * w, 0, 7); g.fill() } }); junk.push(splatT);
  const stainG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), stains = []; const stain = (x, z, c) => { const o = stains.length < 24 ? new THREE.Mesh(stainG, new THREE.MeshStandardMaterial({ map: splatT, transparent: true, depthWrite: false, roughness: .25, polygonOffset: true, polygonOffsetFactor: -2 })) : stains.shift(); o.material.color.set(c); o.position.set(x, .012 + stains.length * .0008, z); o.rotation.y = rnd(TAU); o.scale.setScalar(rnd(2.8, 3.4)); o.receiveShadow = true; scene.add(o); stains.push(o) };

  // ---------- coins ----------
  const goldM = M(0xffc21a, { roughness: .25, emissive: 0xa86400, emissiveIntensity: .35 }), rimM = M(0xffe382, { roughness: .3 }), coinG = lathe([[0, -.08], [.44, -.08], [.5, -.05], [.5, .05], [.44, .08], [0, .08]], 32).rotateX(Math.PI / 2), starG = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .13 : .29; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) } return new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false }).translate(0, 0, -.11) })();
  const coins = Array.from({ length: 10 }, () => { const g = new THREE.Group(); g.add(mesh(coinG, goldM), outline(coinG, .016), mesh(starG, rimM)); g.visible = false; scene.add(g); return { g, x: 0, z: 0, on: false, t: 0 } });
  const coin = () => { const c = coins.find(c => !c.on); if (!c) return; let best = null, far = -1; for (let i = 0; i < 6; i++) { const [x, z] = spot(), d = Math.min(...crowd.map(a => a.gone ? 9 : Math.hypot(a.x - x, a.z - z)), ...coins.filter(c => c.on).map(c => Math.hypot(c.x - x, c.z - z) / 2)); if (d > far) { far = d; best = [x, z] } } [c.x, c.z] = best; c.on = true; c.t = 0; c.g.visible = true };

  // ---------- who plays: fewer than three people get computer rivals that hide in the crowd too ----------
  const field = players.map(p => ({ p, id: p.id, name: p.name, color: p.color })), RIVAL = [['Rosa', '#3b4048'], ['Finn', '#8a5a34']]; while (field.length < 3) { const [name, color] = RIVAL[field.length - players.length]; field.push({ p: null, id: 'bot' + field.length, name, color }) }
  await Promise.all(field.map(async f => { Object.assign(f, { me: null, score: 0, coins: 0, bag: 0, splats: 0, wrong: 0, caught: 0, safe: true, wait: 0, cool: 0, mapT: 0, x: 0, y: 0, q: 0, at: 0, dir: null, sus: 0, lastCoin: -9, prey: null, think: rnd(3, 8), sent: '' }); f.man = await Athlete.make('m', f.color); f.man.root.scale.setScalar(SIZE); f.man.root.visible = false; scene.add(f.man.root) })); if (dead) return;
  const of = p => field.find(f => f.p === p), crowd = Array.from({ length: N }, () => { const [x, z] = spot(); return { x, z: Math.min(z, 2.2), h: rnd(TAU), v: 0, phase: rnd(TAU), off: rnd(9), size: 1, who: null, show: null, showT: 0, flat: 0, gone: 0, stun: 0, tx: x, tz: z, wait: rnd(2), goal: null, stuck: 0, react: rnd(.12, .6) } });

  // ---------- HUD ----------
  const css = el('style'); css.textContent = `.blend-row{position:absolute;left:1.4rem;right:1.4rem;bottom:1.1rem;display:flex;justify-content:center;gap:.7rem}.blend-s{display:flex;align-items:center;gap:.6rem;background:#0f3350d9;border-radius:.8rem;padding:.45rem .95rem;font-weight:700;min-width:0;box-shadow:inset 0 -.28rem 0 var(--c)}.blend-s span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.blend-s b{font-weight:900;font-size:1.9rem;line-height:1;font-variant-numeric:tabular-nums}
    .blend-tag{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#12344f;border:.28rem solid var(--c);border-radius:.8rem;padding:.12rem .8rem;font-weight:900;font-size:1.5rem;white-space:nowrap;text-align:center}.blend-tag small{display:block;font-size:1.1rem;font-weight:700;line-height:1.1}.blend-pop{position:absolute;font-weight:900;font-size:2.4rem;color:#fff;text-shadow:0 .12rem .4rem #000d,0 0 .2rem #000;white-space:nowrap;animation:blend-pop 1.6s ease-out forwards}@keyframes blend-pop{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}15%{transform:translate(-50%,-80%) scale(1.15);opacity:1}75%{opacity:1}100%{transform:translate(-50%,-230%);opacity:0}}
    .blend-note{position:absolute;left:0;right:0;bottom:5.4rem;text-align:center;pointer-events:none}.blend-note div{display:inline-block;background:#0f3350e6;border-radius:1.2rem;padding:.3rem 1.8rem .5rem;font-weight:900;font-size:3rem;line-height:1.1}.blend-note small{font-size:1.7rem;font-weight:700;margin-left:1.2rem;vertical-align:.3rem}.blend-note.cold div{background:#1c86d8}.blend-note.go div{background:#d8437f}`;
  const tags = el('div', 'tags'), head = el('div', 'hud top'), title = el('div', 'pill'), clock = el('div', 'pill'), note = el('div', 'blend-note'), row = el('div', 'blend-row'); clock.style.cssText = 'min-width:4.6rem;text-align:center;font-size:2rem;font-weight:900;font-variant-numeric:tabular-nums;padding:.25rem 1rem'; head.append(title, clock);
  for (const f of field) { const s = el('div', 'blend-s'); s.style.setProperty('--c', f.color); s.append(el('span', '', f.name), f.num = el('b', '', '0')); row.append(s); f.tag = el('div', 'blend-tag'); f.tag.style.setProperty('--c', f.color); f.tag.hidden = true; tags.append(f.tag) } if (field.length > 6) row.style.fontSize = '1.15rem'; ui.append(css, tags, head, note, row);
  let noteT = 0; const say = (t, sub, secs = 3, cls = '') => { note.className = 'blend-note ' + cls; note.replaceChildren(); noteT = secs; if (!t) return; const d = el('div', '', t); if (sub) d.append(el('small', '', sub)); note.append(d) };
  const scr = V(), place = (e, x, y, z) => { scr.set(x, y, z).project(camera); e.style.left = clamp((scr.x + 1) * 50, 5, 95) + '%'; e.style.top = clamp((1 - scr.y) * 50, 9, 92) + '%' }, pops = [], pop = (x, z, t, c) => { const e = el('div', 'blend-pop', t); e.style.color = c; place(e, x, 2.6, z); tags.append(e); pops.push({ e, t: 1.6 }) };
  const tally = () => { for (const f of field) f.num.textContent = f.score };

  // ---------- the rules ----------
  const LEN = ctx.test ? 14 : 60; let now = 0, phase = 'intro', left = ctx.test ? 1.5 : 6, round = 0, event = null, nextEvent = 0, coinT = 0, sec = -1, cold = false; const shots = [];
  const settle = a => { a.show = null; a.showT = 0; a.stun = 0 }, unmask = (f, a, t, mood, text) => { a.show = f; a.showT = t; f.mood = mood; f.tag.replaceChildren(f.name); if (text) f.tag.append(el('small', '', text)) };
  // a player slips into somebody in the crowd, away from where they were
  function hide(f, from) { if (f.p && !f.p.on) { f.wait = 0; return } const free = shuffle(crowd.filter(a => !a.who && !a.gone && !a.flat && !a.show)); const a = (from && free.find(a => Math.hypot(a.x - from.x, a.z - from.z) > 7)) || free[0]; if (!a) { f.wait = 1; return } a.who = f; f.me = a; f.wait = 0; f.dir = null; f.sus = 0; f.prey = null; f.mapT = 5; f.x = f.y = 0 }
  function leave(f) { if (f.me) { f.me.who = null; f.me.wait = rnd(.3, 1.5); f.me.goal = null; f.me = null } f.wait = 0 }
  function newRound() {
    round++; for (const f of field) { if (f.me) leave(f); Object.assign(f, { bag: 0, safe: true, cool: 0, wait: 0 }) } for (const a of crowd) { settle(a); a.flat = a.gone = 0; a.size = 1 } for (const o of stains.splice(0)) { scene.remove(o); o.material.dispose() } shots.splice(0).forEach(s => scene.remove(s.o));
    shuffle([...field]).forEach(f => hide(f)); phase = 'find'; left = ctx.test ? 1 : 5; event = null; title.textContent = round === ROUNDS ? 'Last round' : `Round ${round} of ${ROUNDS}`; clock.textContent = LEN; say('Which one is you?', 'Walk about and watch the crowd', left); while (coins.filter(c => c.on).length < COINS) coin(); snd.whoosh(); pads();
  }
  function finish() {
    phase = 'reveal'; left = ctx.test ? 1.5 : 7; event = null; clock.textContent = '0'; for (const s of shots.splice(0)) scene.remove(s.o); snd.go(); for (const c of coins) { c.on = false; c.g.visible = false }
    for (const f of field) {
      const safe = f.safe && (f.me || f.wait > 0), n = f.bag, extra = n + (safe ? POINTS.safe : 0); f.score = Math.max(0, f.score + extra); f.coins += n; f.bag = 0; if (!f.me) { const a = crowd.find(a => !a.who && !a.gone && !a.flat && !a.show); if (a && (!f.p || f.p.on)) { a.who = f; f.me = a } } f.wait = 0;
      if (f.me) { puff(f.me.x, f.me.z, f.color); unmask(f, f.me, 99, 'glad', `${n} ${n === 1 ? 'coin' : 'coins'}${safe ? `, +${POINTS.safe} safe` : ''}`) } if (f.p) ctx.buzz(f.p, 120);
    } tally(); say(round === ROUNDS ? 'Time’s up!' : 'There they are!', '', 4, 'go'); pads();
  }
  function done() {
    phase = 'over'; const rank = [...new Set(field.map(f => f.score))].sort((a, b) => b - a).map(s => field.filter(f => f.score === s)), top = rank[0].filter(f => f.p), groups = rank.map(g => g.filter(f => f.p).map(f => f.p)); if (!top.length) { const l = groups.filter(g => g.length); groups.splice(0, groups.length, [], ...l) }
    const get = k => p => of(p)[k]; ctx.end(groups.filter((g, i) => g.length || !i && !top.length), { title: top.length ? undefined : `${rank[0][0].name} wins`, cols: [['Score', get('score')], ['Coins', get('coins')], ['Splats', get('splats')], ['Caught', get('caught'), { low: true }]] });
  }

  // ---------- phones: only their owner sees where they are ----------
  const state = f => { const a = f.me, live = phase === 'play' || phase === 'find'; return { go: live && !!a && !a.stun, can: phase === 'play' && !!a && !a.stun, bag: f.bag, cool: f.cool > 0, say: phase === 'intro' ? 'Hide in the crowd' : phase === 'reveal' || phase === 'over' ? 'Look at the TV' : !a ? 'You were caught!' : a.stun ? 'Wrong one!' : phase === 'find' ? 'Find yourself' : event?.kind === 'freeze' ? 'Stand still!' : 'Act like the others', sub: phase === 'intro' ? 'You all look the same. Collect coins, and splat the other players.' : phase === 'reveal' || phase === 'over' ? `${f.score} points so far` : !a ? 'You will be somebody new in a moment.' : a.stun ? 'Everybody can see you now.' : '' } };
  const spotOf = f => f.me && (phase === 'play' || phase === 'find') && (f.p.kid || f.mapT > 0) ? [Math.round(f.me.x / HX * 50 + 50), Math.round(f.me.z / HZ * 50 + 50)] : null;
  let padT = 0; function pads(all) { for (const f of field) { if (!f.p?.on) continue; const s = { ...state(f), at: spotOf(f) }, k = JSON.stringify(s); if (all) { pad(f.p, 'custom', { pad: 'blend', ...s }); f.sent = k } else if (k !== f.sent) { f.sent = k; padSet(f.p, s) } } }

  // ---------- walking: the same for everybody ----------
  function step(a, wx, wz, dt) {
    const l = Math.hypot(wx, wz), go = l > .01 && !a.stun && !a.flat; if (go) { a.h += clamp(turn(a.h, Math.atan2(wx, wz)), -8 * dt, 8 * dt) } a.v = go ? Math.min(SPEED, a.v + dt * 12) : Math.max(0, a.v - dt * 14); const ox = a.x, oz = a.z;
    if (a.v > .02) { a.x += Math.sin(a.h) * a.v * dt; a.z += Math.cos(a.h) * a.v * dt; a.phase += dt * 6.6 * a.v / SPEED } else a.phase = 0;
    for (const [bx, bz, r] of BLOCKS) { const dx = a.x - bx, dz = a.z - bz, d = Math.hypot(dx, dz) || 1, m = r + BODY; if (d < m) { a.x = bx + dx / d * m; a.z = bz + dz / d * m } } a.x = clamp(a.x, -HX - .6, HX + .6); a.z = clamp(a.z, -HZ, phase === 'intro' ? 2.2 : HZ + .5); a.moved = Math.hypot(a.x - ox, a.z - oz) / Math.max(dt, .001);
  }
  function apart(dt) { for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const a = crowd[i], b = crowd[j]; if (a.gone || b.gone) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= BODY * 2 || d < .001) continue; const k = (BODY * 2 - d) * Math.min(1, dt * 7) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k } }
  // ---------- what the computers do: stroll, stop, turn round, and pick up coins now and then. greedy: a rival in hiding ----------
  function plan(a, greedy) {
    a.goal = null; a.stuck = 0; if (event?.kind === 'gather' && (!greedy || Math.random() < .7)) { const p = event.place, r = rnd(.4, 3), h = rnd(TAU); a.tx = clamp(p.x + Math.cos(h) * r * 1.3, -HX, HX); a.tz = clamp(p.z + Math.sin(h) * r, -HZ, HZ); a.wait = 0; if (clear(a.tx, a.tz, .6)) return }
    const near = coins.filter(c => c.on && straight(a.x, a.z, c.x, c.z)).map(c => [Math.hypot(c.x - a.x, c.z - a.z), c]).filter(c => c[0] < (greedy ? 14 : 8)).sort((x, y) => x[0] - y[0]); if (near.length && Math.random() < (greedy ? .85 : .3)) { const c = (greedy ? near[0] : pick(near))[1]; a.goal = c; a.tx = c.x; a.tz = c.z; return }
    for (let i = 0; i < 20; i++) { const [x, z] = spot(), d = Math.hypot(x - a.x, z - a.z); if (d > 1.5 && d < 11 && straight(a.x, a.z, x, z)) { a.tx = x; a.tz = z; return } } [a.tx, a.tz] = spot();
  }
  function stroll(a, dt, greedy) {
    const f = a.who; if (event?.kind === 'freeze' && event.t > a.react && !(f && !f.p && event.slip === f)) return step(a, 0, 0, dt);
    if (event?.kind === 'gather' && a.told !== event && event.t > a.react * 2) { a.told = event; plan(a, greedy) }
    if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0) plan(a, greedy); return step(a, 0, 0, dt) }
    const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz); if (a.goal && !a.goal.on) { a.goal = null; a.wait = rnd(.1, .9) } if (d < .3) { a.wait = event?.kind === 'gather' ? rnd(1.5, 4) : Math.random() < .35 ? .05 : rnd(.3, greedy ? 1.2 : 2.6); return step(a, 0, 0, dt) }
    if (!a.goal && Math.random() < dt * .1) { plan(a, greedy) } step(a, dx, dz, dt); if (a.moved < .7 && a.v > 1) { a.stuck += dt; if (a.stuck > .5) { a.stuck = 0; a.wait = rnd(.1, .6) } } else a.stuck = 0;
  }
  // a rival looks for people who don't act like the crowd
  function hunt(f, dt) {
    const a = f.me; f.think -= dt; if (f.prey) { const b = f.prey.a; if (b.gone || b.flat || b.show || (f.prey.t -= dt) < 0) f.prey = null; else { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < REACH * .8 && Math.abs(turn(a.h, Math.atan2(b.x - a.x, b.z - a.z))) < .6) { f.prey = null; throwInk(f, b) } else step(a, b.x - a.x, b.z - a.z, dt); return true } }
    if (f.think > 0 || f.cool > 0 || event?.kind === 'freeze') return false; f.think = rnd(.8, 1.6); const s = field.filter(o => o !== f && o.me && !o.me.show && o.sus > 1.35).sort((x, y) => y.sus - x.sus)[0]; if (s) f.prey = { a: s.me, t: 7 }; else if (Math.random() < .02) { const b = pick(crowd.filter(b => b !== a && !b.gone && !b.show)); if (b) f.prey = { a: b, t: 5 } } return false;
  }

  // ---------- splatting ----------
  const inkG = new THREE.SphereGeometry(.34, 20, 14);
  function throwInk(f, aim) {
    const a = f.me; if (phase !== 'play' || !a || a.stun || f.cool > 0) return; const kid = f.p?.kid, reach = REACH * (kid ? 1.3 : 1); let best = aim, low = 9;
    if (!aim) for (const b of crowd) { if (b === a || b.gone || b.flat || b.show) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), w = Math.abs(turn(a.h, Math.atan2(dx, dz))); if (d > reach || w > 1.5 && d > 1.4) continue; const s = d * .55 + w * 1.1 - (kid && b.who ? 1.6 : 0); if (s < low) { low = s; best = b } }
    if (!best) { if (f.p) padSet(f.p, { note: 'Nobody in front of you' }); return } f.cool = 3; f.sus += .8; const o = mesh(inkG, M(f.color, { roughness: .2 })); o.add(outline(inkG, .016)); scene.add(o); shots.push({ o, f, a, b: best, t: 0, x: a.x, z: a.z }); snd.whoosh(); if (!f.p) return; pads();
  }
  function land(s) {
    const { f, b } = s; scene.remove(s.o); s.o.material.dispose(); if (phase !== 'play' || b.gone || b.flat || b.show) return; burst(b.x, 1.2, b.z, f.color, 34, 5, .2); stain(b.x, b.z, f.color); snd.splash(); const v = b.who;
    if (v && v !== f) { f.splats++; f.score += POINTS.splat; v.caught++; v.safe = false; const lost = Math.ceil(v.bag * (v.p?.kid ? .25 : .5)); v.bag -= lost; unmask(v, b, 2.6, 'sad', `Caught by ${f.name}`); b.out = true; v.me = null; v.wait = v.p?.kid ? 2.2 : 3.2; v.from = { x: b.x, z: b.z }; pop(b.x + (b.x > 6 ? -2.8 : 2.8), b.z, `+${POINTS.splat} ${f.name}`, '#ffe066'); snd.good(); snd.clap(.6); if (v.p) { ctx.buzz(v.p, 350); if (lost) padSet(v.p, { note: `Caught! You lost ${lost} ${lost === 1 ? 'coin' : 'coins'}` }) } if (f.p) { ctx.buzz(f.p, 80); padSet(f.p, { note: `You got ${v.name}! +${POINTS.splat}` }) } }
    else { b.flat = .001; f.wrong++; const cost = f.p?.kid ? 0 : Math.min(f.score, POINTS.wrong); f.score -= cost; snd.bad(); const a = f.me; if (a) { puff(a.x, a.z, f.color); a.stun = f.p?.kid ? 1.4 : 2.6; unmask(f, a, a.stun, 'oops', 'Wrong one!'); if (cost) pop(a.x, a.z, `−${cost}`, '#ff9a8f') } if (f.p) ctx.buzz(f.p, 220) } tally(); pads();
  }

  // ---------- players shown in their own colour ----------
  function drawMen(dt) {
    const shown = [];
    for (const f of field) { const a = phase === 'intro' ? null : crowd.find(a => a.show === f), r = f.man.root, line = phase === 'intro'; r.visible = !!a || line; f.tag.hidden = !r.visible; if (!r.visible) continue;
      const i = field.indexOf(f), x = line ? (i - (field.length - 1) / 2) * Math.min(2.6, 20 / field.length) : a.x, z = line ? 4.7 : a.z, t = now * 6 + i, mood = line ? 'glad' : f.mood; r.position.set(x, 0, z); r.rotation.y = line ? 0 : r.rotation.y + turn(r.rotation.y, 0) * Math.min(1, dt * 6);
      if (mood === 'glad') { const j = Math.max(0, Math.sin(t)) * .35; r.position.y = j; f.man.pose({ drop: j ? 0 : .1, lean: 0, side: Math.sin(t / 2) * .1, feet: [{ x: .15, y: 0, z: .05 }, { x: -.15, y: 0, z: .05 }], hands: [V(.55, 1.75 + Math.sin(t) * .12, .1), V(-.55, 1.75 + Math.sin(t + 1) * .12, .1)] }) }
      else if (mood === 'sad') f.man.pose({ drop: .42, lean: .3, nod: .5, side: Math.sin(now * 9) * .07, feet: [{ x: .2, y: 0, z: .2 }, { x: -.2, y: 0, z: .2 }], hands: [V(.32, .5, .35), V(-.32, .5, .35)] });
      else f.man.pose({ drop: .1, lean: -.1, side: Math.sin(now * 14) * .06, head: Math.sin(now * 5) * .4, feet: [{ x: .13, y: 0, z: 0 }, { x: -.13, y: 0, z: 0 }], hands: [V(.3, 1.35, .42), V(-.3, 1.35, .42)] });
      if (line && f.tag.textContent !== f.name) f.tag.textContent = f.name; place(f.tag, x, line ? 2.75 : 3, z); shown.push(f) }
    // labels that would cover each other move up, the lowest one stays
    const up = shown.map(f => ({ f, x: parseFloat(f.tag.style.left) / 100 * innerWidth, y: parseFloat(f.tag.style.top) / 100 * innerHeight, w: f.tag.offsetWidth, h: f.tag.offsetHeight })).sort((a, b) => b.y - a.y); up.forEach((t, i) => { for (let n = 0; n < 8; n++) { const o = up.slice(0, i).find(o => Math.abs(o.x - t.x) < (o.w + t.w) / 2 + 4 && Math.abs(o.y - t.y) < (o.h + t.h) / 2 + 4); if (!o) break; t.y = o.y - (o.h + t.h) / 2 - 5 } t.f.tag.style.top = Math.max(t.h + 6, t.y) + 'px' });
  }

  const LOOK = V(0, 0, -.5), aim = () => { const k = Math.max(1, 1.74 / camera.aspect); camera.position.set(0, 20.5 * k, 19.5 * k); camera.lookAt(LOOK) }; aim();
  title.textContent = 'Blend In'; clock.textContent = LEN; say('Hide in the crowd', 'Take coins, splat the others, and don’t get noticed', 99); pads(true);

  function frame(dt) {
    if (dead) return; now += dt; W.pace(dt); aim(); if (noteT > 0 && (noteT -= dt) <= 0) note.replaceChildren(); if (phase !== 'over') left -= dt;
    if (phase === 'intro' && left <= 0) { field.forEach((f, i) => puff((i - (field.length - 1) / 2) * Math.min(2.6, 20 / field.length), 4.7, f.color)); newRound() } else if (phase === 'find' && left <= 0) { phase = 'play'; left = LEN; nextEvent = ctx.test ? 3 : rnd(8, 11); say('Go!', '', 1.2, 'go'); snd.go(); pads() } else if (phase === 'play') {
      const s = Math.ceil(Math.max(0, left)); if (s !== sec) { sec = s; clock.textContent = s; if (s <= 5 && s) snd.tick() } if (round === ROUNDS && left < 20 && left + dt >= 20) ctx.hurry(); if (left <= 0) finish();
      // the bell stops the crowd; a call sends it somewhere
      if (event) { event.t += dt; if (event.t > event.len) { if (event.kind === 'freeze') for (const a of crowd) if (a.wait <= 0) a.wait = rnd(.02, .7); event = null; nextEvent = rnd(9, 13); pads() } }
      else if (phase === 'play' && (nextEvent -= dt) <= 0 && left > 5) { cold = !cold; if (cold) { const bots = field.filter(f => !f.p && f.me); event = { kind: 'freeze', t: 0, len: 3.6, slip: bots.length && Math.random() < .6 ? pick(bots) : null }; say('Freeze!', 'Computers stop. Do you?', 3.6, 'cold'); tone(1568, .5, .2, 'triangle'); tone(1568, .5, .2, 'triangle', .22); for (const a of crowd) a.react = rnd(.15, .7) } else { event = { kind: 'gather', t: 0, len: 7, place: pick(PLACES) }; say(`Everybody to ${event.place.name}!`, '', 3.2, 'go'); tone(784, .2, .2, 'triangle'); tone(1047, .4, .2, 'triangle', .16); for (const a of crowd) a.react = rnd(.15, .9) } pads() }
      if (phase === 'play' && (coinT -= dt) <= 0) { coinT = .7; if (coins.filter(c => c.on).length < COINS + Math.floor(field.length / 3)) coin() }
    } else if (phase === 'reveal' && left <= 0) round < (ctx.test ? 2 : ROUNDS) ? newRound() : done();

    for (const f of field) { f.cool = Math.max(0, f.cool - dt); f.mapT = Math.max(0, f.mapT - dt); f.sus = Math.max(0, f.sus - dt * .07); if (!f.me && f.wait > 0 && phase === 'play' && (f.wait -= dt) <= 0) { hide(f, f.from); if (f.p) ctx.buzz(f.p, 60); pads() } }
    for (const a of crowd) {
      if (a.gone) { a.gone -= dt; if (a.gone <= 0) { a.gone = 0; const s = Math.random() < .5 ? -1 : 1; a.x = s * (HX + .5); a.z = rnd(-HZ, HZ); a.size = 1; a.flat = 0; a.wait = 0; plan(a) } continue }
      if (a.flat) { a.flat += dt; if (a.flat > 1.1) { puff(a.x, a.z); a.gone = rnd(2, 4) } continue }
      if (a.stun > 0 && (a.stun -= dt) <= 0) a.stun = 0;
      if (a.show) { a.v = 0; if ((a.showT -= dt) <= 0) { puff(a.x, a.z); if (a.out) { a.out = false; a.who = null; a.gone = rnd(1.5, 3) } settle(a); pads() } continue }
      if (phase === 'reveal' || phase === 'over') { step(a, 0, 0, dt); continue }
      const f = a.who; if (!f) { stroll(a, dt, false); continue } if (!f.p) { if (!hunt(f, dt)) stroll(a, dt, phase === 'play'); if (event?.slip === f && a.v > 1 && event.t > .8) f.sus += dt * .5; continue }
      // a thumb is never quite still, so small changes of direction are ignored
      const held = Math.hypot(f.x, f.y) > .3 && performance.now() - f.at < 1300; if (!held) { f.dir = null; step(a, 0, 0, dt) } else { const h = Math.atan2(f.x, -f.y); if (f.dir == null || Math.abs(turn(f.dir, h)) > .2) { if (f.dir != null && Math.abs(turn(f.dir, h)) > 1) f.sus += .22; f.dir = h } step(a, Math.sin(f.dir), Math.cos(f.dir), dt); if (event?.kind === 'freeze' && event.t > .9) f.sus += dt * 1.6 }
    }
    apart(dt);
    for (const c of coins) { if (!c.on) continue; c.t += dt; c.g.position.set(c.x, .85 + Math.sin(now * 3 + c.x) * .1, c.z); c.g.rotation.y = now * 2.4 + c.z; c.g.scale.setScalar(Math.min(1, c.t * 4) * 1.1); if (phase !== 'play' || c.t < .3) continue; const a = crowd.find(a => !a.gone && !a.flat && !a.show && Math.hypot(a.x - c.x, a.z - c.z) < .85); if (!a) continue; c.on = false; c.g.visible = false; burst(c.x, 1, c.z, '#ffd84a', 9, 2.6, .1); snd.clink(.35); const f = a.who; if (f) { f.bag++; if (now - f.lastCoin < 3) f.sus += .25; f.lastCoin = now; pads() } }
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt * 3.2; const u = Math.min(1, s.t); s.o.position.set(lerp(s.x, s.b.x, u), 1.3 + Math.sin(u * Math.PI) * 1.1, lerp(s.z, s.b.z, u)); if (Math.random() < .6) bit(s.o.position.x, s.o.position.y, s.o.position.z, 0, 0, 0, .13, .4, s.f.color, 6); if (u >= 1) { shots.splice(i, 1); land(s) } }
    if ((padT -= dt) <= 0) { padT = .25; pads() } if (Math.random() < dt * 40) { const a = rnd(TAU); bit(fx, 2.35, fz, Math.cos(a) * 1.1, rnd(2.4, 3.4), Math.sin(a) * 1.1, .09, .85, '#d8f6ff', 9) } floats.forEach((o, i) => o.rotation.z = Math.sin(now * 1.3 + i) * .09);
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t -= dt) <= 0) { pops[i].e.remove(); pops.splice(i, 1) } moveBits(dt); drawMen(dt); drawCrowd(); W.render();
  }
  return {
    scene, crowd, field, coins, frame, get phase() { return phase }, get event() { return event }, get clock() { return left }, set clock(v) { left = v }, call(kind) { cold = kind !== 'freeze'; nextEvent = 0 },
    input(p, d) { const f = of(p); if (!f) return; if (d.k === 's') { const q = +d.q || 0; if (q < f.q) return; f.q = q; f.x = clamp(+d.x || 0, -1, 1); f.y = clamp(+d.y || 0, -1, 1); f.at = performance.now() } else if (d.k === 'hit') throwInk(f); else if (d.k === 'where') { f.mapT = 3; pads() } },
    left(p) { const f = of(p); if (f) leave(f) }, back(p) { const f = of(p); if (!f) return; f.sent = ''; if (!f.me && !f.wait && (phase === 'play' || phase === 'find')) hide(f); if (phase !== 'over') { const s = { ...state(f), at: spotOf(f) }; pad(p, 'custom', { pad: 'blend', ...s }) } },
    dispose() { dead = true; for (const t of junk) t.dispose(); for (const { a, b } of looks) { a.dispose(); b.dispose() } W.dispose() },
  };
}
