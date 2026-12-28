// The 3D parts every game shares: one renderer, cartoon shading and textures, light, the kart, Inky, trees.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
// cartoon light: every material falls into two clean steps of shade instead of a soft fade
{ const k = 'lights_physical_pars_fragment', from = 'vec3 irradiance = dotNL * directLight.color;', c = THREE.ShaderChunk; if (c[k].includes(from)) c[k] = c[k].replace(from, 'vec3 irradiance = (smoothstep(.01, .07, dotNL) * .6 + smoothstep(.42, .5, dotNL) * .32) * directLight.color;'); else console.warn('Cartoon shading is off: three.js changed') }
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f().catch(e => { cache.delete(k); throw e })); return cache.get(k) };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b == null ? Math.random() * a : a + Math.random() * (b - a);
let gl; export function renderer() {
  if (!gl) { gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); gl.domElement.className = 'gl'; gl.toneMapping = THREE.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap } return gl;
}
// a scene that fills the stage. Resolution drops by itself when a computer can't keep up.
// sharp: draw more pixels than the screen has, and never fewer
export function world(ctx, { env = 'sky', fov = 45, bg = true, exposure = .9, sharp = false } = {}) {
  const r = renderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, .05, 1500); ctx.stage.append(r.domElement); r.toneMappingExposure = exposure; r.setScissorTest(false);
  const least = sharp ? Math.min(1.5, Math.max(1, devicePixelRatio)) : .6; let scale = sharp ? clamp(devicePixelRatio, 1.5, 2) : Math.min(1.5, devicePixelRatio), slow = 0, fast = 0; const size = () => { r.setPixelRatio(scale); r.setSize(innerWidth, innerHeight, false); r.setViewport(0, 0, innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() }; size(); addEventListener('resize', size);
  const w = { r, scene, camera, ready: environment(env).then(t => { scene.environment = t.env; if (bg) scene.background = t.bg }), pace(dt) { if (dt > .024) slow++; else slow = Math.max(0, slow - .5); if (slow > 50 && scale > least) { scale = Math.max(sharp ? least : 0, scale * .8); slow = 0; size() } }, render() { r.render(scene, camera) }, size,
    dispose() { removeEventListener('resize', size); r.setScissorTest(false); scene.traverse(o => { if (o.isMesh && !o.userData.shared) { o.geometry?.dispose() } if (o.isLight && o.shadow?.map) o.shadow.map.dispose() }); r.domElement.remove() } };
  return w;
}
// three.js sets a material up again each time it is used in a different way (single or instanced, on screen or in a reflection).
// A copy for the second use stops the two undoing each other every frame. Later changes to the first don't reach the copy
export const twin = m => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c };
const instMats = new WeakMap(), instDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
export const instanced = (g, m, n) => { if (!instMats.has(m)) instMats.set(m, twin(m)); const o = new THREE.InstancedMesh(g, instMats.get(m), n); o.customDepthMaterial = instDepth; return o };
const canvas = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };
const seeded = n => () => (n = n * 16807 % 2147483647) / 2147483647;
// the sky is painted: blue with puffy clouds. 'studio' is a soft room light
const paintSky = (g, w, h) => {
  const a = g.createLinearGradient(0, 0, 0, h); [[0, '#2f9bea'], [.3, '#5cbcf6'], [.515, '#cdf0ff'], [.53, '#9bd46c'], [1, '#6fae4a']].forEach(x => a.addColorStop(...x)); g.fillStyle = a; g.fillRect(0, 0, w, h); const r = seeded(77);
  for (let i = 0; i < 17; i++) { const x = (i + r() * .7) / 17 * w, y = h * (.27 + r() * .15), s = h * (.018 + r() * .024), puffs = [[0, 0, 1.5], [-1.7, .35, 1.05], [1.7, .3, 1.15], [-3, .75, .7], [3.1, .75, .75], [.8, -.5, 1.05]];
    for (const dx of [-w, 0, w]) for (const [c, o] of [['#cfe9fa', .32], ['#ffffff', 0]]) { g.fillStyle = c; for (const [px, py, pr] of puffs) { g.beginPath(); g.ellipse(x + dx + px * s, y + (py + o) * s, pr * s * 1.12, pr * s, 0, 0, 7); g.fill() } g.beginPath(); g.roundRect(x + dx - 3.7 * s, y + (.4 + o) * s, 7.5 * s, 1.05 * s, .5 * s); g.fill() } }
};
const paintStudio = (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); [[0, '#ffffff'], [.35, '#dfeaf5'], [.55, '#93a3b8'], [1, '#6d6a78']].forEach(x => a.addColorStop(...x)); g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (const x of [.12, .45, .78]) { g.beginPath(); g.roundRect(x * w, h * .16, w * .12, h * .14, 20); g.fill() } };
export const environment = n => once('env' + n, async () => { const t = canvas(2048, 1024, n === 'sky' ? paintSky : paintStudio); t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(renderer()), e = p.fromEquirectangular(t).texture; p.dispose(); return { bg: t, env: e } });
export function sun(scene, dir = V(40, 60, 25), { power = 3.2, span = 30, map = 2048, target } = {}) { const l = new THREE.DirectionalLight(0xfff1dc, power); l.position.copy(dir); l.castShadow = true; l.shadow.mapSize.set(map, map); Object.assign(l.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 260 }); l.shadow.bias = -.0004; l.shadow.normalBias = .03; scene.add(l, l.target); if (target) l.target.position.copy(target); return l }
// flat painted ground and wood that tile
const wrap = (g, w, h, x, y, f) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.translate(x + dx, y + dy); f(); g.restore() } };
const PAINT = {
  grass(g, w, h) { const r = seeded(5); g.fillStyle = '#7ccb4e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const R = 50 + r() * 60; g.fillStyle = i % 2 ? '#86d457' : '#74c247'; wrap(g, w, h, r() * w, r() * h, () => { g.beginPath(); g.ellipse(0, 0, R, R * .7, 0, 0, 7); g.fill() }) } g.lineCap = 'round'; g.lineWidth = 5; for (let i = 0; i < 26; i++) { g.strokeStyle = i % 3 ? '#5fae39' : '#a4e673'; wrap(g, w, h, r() * w, r() * h, () => { for (const a of [-.5, 0, .5]) { g.beginPath(); g.moveTo(a * 9, 0); g.quadraticCurveTo(a * 12, -9, a * 26, -17 + Math.abs(a) * 8); g.stroke() } }) } },
  asphalt(g, w, h) { const r = seeded(9); g.fillStyle = '#6d7587'; g.fillRect(0, 0, w, h); for (let i = 0; i < 42; i++) { g.fillStyle = i % 2 ? '#78819480' : '#626a7c80'; const s = 5 + r() * 15; wrap(g, w, h, r() * w, r() * h, () => { g.beginPath(); g.ellipse(0, 0, s, s * .75, 0, 0, 7); g.fill() }) } },
  clay(g, w, h) { const r = seeded(21); g.fillStyle = '#f2a45f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 34; i++) { g.fillStyle = i % 2 ? '#f7b272' : '#e99450'; const s = 7 + r() * 24; wrap(g, w, h, r() * w, r() * h, () => { g.beginPath(); g.ellipse(0, 0, s * 1.5, s * .6, 0, 0, 7); g.fill() }) } },
  wood(g, w, h) { const r = seeded(3), n = 4; for (let i = 0; i < n; i++) { const y = i * h / n, H = h / n; g.fillStyle = ['#e3a45f', '#d99750', '#eab06c', '#de9d57'][i]; g.fillRect(0, y, w, H); g.save(); g.beginPath(); g.rect(0, y, w, H); g.clip(); g.strokeStyle = '#c17f3d'; g.lineWidth = 4; g.lineCap = 'round'; for (let k = 0; k < 5; k++) { const x = r() * w, l = 60 + r() * 130, q = y + 18 + r() * (H - 36); for (const d of [-w, 0]) { g.beginPath(); g.moveTo(x + d, q); g.bezierCurveTo(x + d + l * .3, q - 7, x + d + l * .7, q + 7, x + d + l, q); g.stroke() } } g.restore(); g.fillStyle = '#a3652c'; g.fillRect(0, y, w, 5); g.fillRect((i % 2 ? .3 : .78) * w, y, 5, H) } },
};
const painted = n => once('paint' + n, async () => { const t = canvas(512, 512, PAINT[n]); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t });
export async function surface(n, rx = 1, ry = rx, o = {}) { const map = (await painted(n)).clone(); map.repeat.set(rx, ry); map.needsUpdate = true; const c = new THREE.Color(o.color ?? 0xffffff), hi = Math.max(1, c.r, c.g, c.b); c.multiplyScalar(1 / hi).lerp(new THREE.Color(1, 1, 1), .6); return new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, ...o, map, color: c }) }
export const mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; return o };

// a dark line round a shape: the same shape again, a little fatter, seen from inside
const INK = 0x14283c;
export function outline(g, w = .014, color = INK) { const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, toneMapped: false }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)} * clamp(-(modelViewMatrix * vec4(position, 1.)).z * .13, .7, 3.);`) }; m.customProgramCacheKey = () => 'ink' + w; const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = false; return o }
const shiny = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .45, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: .55, ...o });

// ---------- the kart: nose points along +z, wheels on y=0, Inky at the wheel ----------
const bend = (g, f) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z) } g.computeVertexNormals(); return g };
export async function car(color, driver = true) {
  const out = new THREE.Group(), g = new THREE.Group(), paint = shiny(color, { clearcoat: .45, clearcoatRoughness: .12, roughness: .4, envMapIntensity: .45 }), dark = new THREE.MeshStandardMaterial({ color: 0x27364a, roughness: .7 }), white = shiny(0xfffaf0), tail = new THREE.MeshStandardMaterial({ color: 0xc21d1d, emissive: 0xff2a14, emissiveIntensity: .5, roughness: .3 }), wheels = []; out.add(g);
  const add = (geo, m, x, y, z, ink = .02) => { const o = mesh(geo, m, x, y, z); if (ink) o.add(outline(geo, ink)); g.add(o); return o };
  // the shell: a rounded tub that narrows to a soft nose
  add(bend(new RoundedBoxGeometry(1.72, .62, 3.9, 10, .3), v => { const f = clamp(v.z / 1.95, -1, 1), n = Math.max(0, f); v.x *= 1 - n * n * .34 - Math.max(0, -f) ** 2 * .1; if (v.y > 0) v.y *= 1 - n * .35 + Math.max(0, -f) * .22 }), paint, 0, .62, 0);
  add(bend(new RoundedBoxGeometry(.5, .1, 3.3, 6, .05), v => { v.x *= 1 - clamp(v.z, 0, 1.7) * .22; v.y -= Math.max(0, v.z - .2) ** 2 * .045 }), white, 0, .885, .28, 0);
  add(new THREE.TorusGeometry(.56, .1, 14, 40).rotateX(Math.PI / 2).scale(1, 1, 1.12), dark, 0, .96, -.35, .015); add(new THREE.SphereGeometry(.56, 28, 12).scale(1, .12, 1.12), dark, 0, .93, -.35, 0);
  add(bend(new RoundedBoxGeometry(1.0, .42, .22, 8, .11), v => { v.z -= v.y * .22 }), dark, 0, 1.02, -1.04);
  add(new THREE.CapsuleGeometry(.13, 1.34, 8, 20).rotateZ(Math.PI / 2), white, 0, .42, 1.86); add(new THREE.CapsuleGeometry(.13, 1.5, 8, 20).rotateZ(Math.PI / 2), white, 0, .46, -1.94);
  add(bend(new RoundedBoxGeometry(1.86, .1, .5, 8, .05), v => { v.y += Math.abs(v.x) ** 3 * .1 }), paint, 0, 1.16, -1.8); for (const x of [-.5, .5]) add(new THREE.CapsuleGeometry(.055, .24, 6, 12), dark, x, 1.0, -1.76, 0);
  for (const x of [-.46, .46]) { add(new THREE.SphereGeometry(.19, 24, 18).scale(1, 1, .6), white, x, .74, 1.62, .015); add(new THREE.SphereGeometry(.1, 20, 14).scale(1, 1, .5), shiny(0xffe07a, { emissive: 0xffc23a, emissiveIntensity: .5 }), x, .75, 1.71, 0); add(new THREE.SphereGeometry(.14, 20, 14).scale(1.2, .8, .5), tail, x * 1.25, .74, -1.95, .012) }
  const st = add(new THREE.TorusGeometry(.2, .035, 10, 28).rotateX(-1.05), dark, 0, 1.12, .16, 0);
  const tyre = new THREE.LatheGeometry([[.16, -.17], [.33, -.17], [.41, -.12], [.43, 0], [.41, .12], [.33, .17], [.16, .17]].map(p => new THREE.Vector2(...p)), 32).rotateZ(Math.PI / 2), hub = new THREE.SphereGeometry(.23, 24, 14).scale(.86, 1, 1), nut = new THREE.SphereGeometry(.05, 10, 8);
  for (const [x, z] of [[-.93, 1.2], [.93, 1.2], [-.95, -1.25], [.95, -1.25]]) { const w = new THREE.Group(), k = z < 0 ? 1.08 : 1; w.add(mesh(tyre, dark), outline(tyre, .02), mesh(hub, white)); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; w.add(mesh(nut, paint, Math.sign(x) * .17, Math.cos(a) * .12, Math.sin(a) * .12, false)) } w.scale.setScalar(k); w.position.set(x, .43 * k, z); w.rotation.order = 'YXZ'; w.userData.front = z > 0; g.add(w); wheels.push(w) }
  let man = null; if (driver) { man = await Athlete.make('m', color); man.root.position.set(0, .56, -.36); man.root.scale.setScalar(1.12); g.add(man.root) }
  const steer = (s, dt = .016) => { st.rotation.z = s * -.9; man?.pose({ drop: man.hipY - .62, lean: .06, side: s * .16, twist: -s * .1, head: -s * .45, feet: [{ x: .14, y: .12, z: .3 }, { x: -.14, y: .12, z: .3 }], hands: [V(.2, .8 - s * .1, .46), V(-.2, .8 + s * .1, .46)] }) }; steer(0);
  return { group: out, body: g, wheels, paint, man, steer, brake: v => tail.emissiveIntensity = v ? 3 : .5 };
}

// ---------- trees: round leafy ones and soft pines ----------
const tint = (g, lo, hi, y0, y1) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(lo), b = new THREE.Color(hi), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.copy(a).lerp(b, clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)); c.set([k.r, k.g, k.b], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g };
const puff = (x, y, z, r) => new THREE.SphereGeometry(r, 18, 13).scale(1, .9, 1).translate(x, y, z), turned = pts => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0))).getPoints(pts.length * 2).map(p => new THREE.Vector2(Math.max(.001, p.x), p.y)), 18);
const TREES = [
  () => mergeGeometries([tint(turned([[.075, -.04], [.045, .06], [.036, .2], [.05, .42]]), '#8a5630', '#a96f41', 0, .3), ...[[0, .72, 0, .23], [.17, .56, .04, .18], [-.17, .55, -.03, .18], [.02, .54, .17, .17], [-.02, .53, -.17, .17]].map(p => tint(puff(...p), '#3f9a3c', '#8bdc58', .36, .92))]),
  () => mergeGeometries([tint(turned([[.06, -.04], [.04, .08], [.035, .26]]), '#83502d', '#9b633a', 0, .2), ...[[.15, .27, .38], [.38, .22, .34], [.6, .165, .36]].map(([y, r, h]) => tint(turned([[.001, y], [r * .8, y - .012], [r, y + .025], [r * .62, y + h * .45], [r * .2, y + h * .9], [.001, y + h]]), '#23785a', '#5cc58a', y, y + h))]),
];
export async function trees(list, scale = 1) {   // list: [x, y, z, size, which]
  const out = new THREE.Group(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
  for (const k of [0, 1]) { const all = list.filter(t => t[4] === k); if (!all.length) continue; const geo = TREES[k](), cells = new Map(); for (const t of all) { const c = all.length < 90 ? 0 : Math.floor(t[0] / 90) + ',' + Math.floor(t[2] / 90); cells.has(c) ? cells.get(c).push(t) : cells.set(c, [t]) } for (const l of cells.values()) { const im = new THREE.InstancedMesh(geo, m, l.length), o = new THREE.Object3D(); im.castShadow = all.length < 90; l.forEach((t, i) => { const s = t[3] * scale * .8; o.position.set(t[0], t[1], t[2]); o.rotation.y = i * 2.4; o.scale.set(s * (.92 + i % 5 * .05), s, s * (.92 + i % 5 * .05)); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }); im.computeBoundingSphere(); out.add(im) } } return out;
}

// ---------- Inky, as tall as a person, with the poses the games ask for ----------
const RINGS = 13, SIDES = 9, a1 = V(), b1 = V(), t1 = V(), n1 = V(), q1 = V();
// the corners of a tentacle's cross-section, worked out once
const CX = Array.from({ length: SIDES }, (_, j) => Math.cos(j / SIDES * Math.PI * 2)), SX = Array.from({ length: SIDES }, (_, j) => Math.sin(j / SIDES * Math.PI * 2));
class Tentacle {
  constructor(m, r0, r1) {
    this.r = [r0, r1]; const g = this.g = new THREE.BufferGeometry(), ix = []; this.p = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3); this.n = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3); g.setAttribute('position', this.p); g.setAttribute('normal', this.n);
    for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; ix.push(a, b, a + SIDES, b, b + SIDES, a + SIDES) } g.setIndex(ix); this.mesh = mesh(g, m); this.ink = outline(g); this.mesh.frustumCulled = this.ink.frustumCulled = false;
  }
  // a bezier from a to d; the last rings round off the tip
  set(a, b, c, d) {
    const [r0, r1] = this.r, P = this.p.array, N = this.n.array, body = RINGS - 4; n1.set(0, 0, 1);
    for (let i = 0; i < RINGS; i++) {
      const cap = Math.max(0, i - body) / 3, t = Math.min(1, i / body), u = 1 - t, th = cap * Math.PI / 2; q1.copy(a).multiplyScalar(u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
      t1.copy(b).sub(a).multiplyScalar(u * u).addScaledVector(a1.copy(c).sub(b), 2 * u * t).addScaledVector(a1.copy(d).sub(c), t * t); if (t1.lengthSq() < 1e-8) t1.set(0, -1, 0); t1.normalize(); n1.addScaledVector(t1, -n1.dot(t1)); if (n1.lengthSq() < 1e-6) n1.set(1, 0, 0).addScaledVector(t1, -t1.x); n1.normalize(); b1.crossVectors(t1, n1);
      const r = lerp(r0, r1, t), rr = r * Math.cos(th), s = Math.sin(th); q1.addScaledVector(t1, r * s);
      const co = Math.cos(th), qx = q1.x, qy = q1.y, qz = q1.z, nx = n1.x, ny = n1.y, nz = n1.z, bx = b1.x, by = b1.y, bz = b1.z, tx = t1.x * s, ty = t1.y * s, tz = t1.z * s; for (let j = 0, k = i * SIDES * 3; j < SIDES; j++, k += 3) { const x = CX[j], y = SX[j], ox = nx * x + bx * y, oy = ny * x + by * y, oz = nz * x + bz * y; P[k] = qx + ox * rr; P[k + 1] = qy + oy * rr; P[k + 2] = qz + oz * rr; N[k] = ox * co + tx; N[k + 1] = oy * co + ty; N[k + 2] = oz * co + tz }
    } this.p.needsUpdate = this.n.needsUpdate = true;
  }
}
let parts; const shapes = () => parts ||= {
  body: new THREE.LatheGeometry(new THREE.CatmullRomCurve3([[.001, -.15], [.18, -.13], [.28, -.04], [.31, .1], [.41, .26], [.52, .46], [.52, .64], [.41, .81], [.21, .91], [.001, .93]].map(p => V(p[0], p[1], 0))).getPoints(44).map(p => new THREE.Vector2(Math.max(.0005, p.x), p.y)), 40),
  eye: new THREE.SphereGeometry(1, 24, 18), mouth: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), shine: new THREE.SphereGeometry(1, 18, 12),
};
export class Athlete {
  static async make(kind, color) { const a = new Athlete(); a.init(color); return a }
  init(color) {
    const S = shapes(), m = shiny(color, { clearcoat: .2, roughness: .6, envMapIntensity: .45 }), flat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .35, ...o }), own = o => { o.userData.shared = true; o.traverse?.(c => c.userData.shared = true); return o };
    this.root = new THREE.Group(); const b = this.model = new THREE.Group(); b.rotation.order = 'YXZ'; this.root.add(b); b.add(own(mesh(S.body, m)), own(outline(S.body)));
    const white = flat(0xffffff, { emissive: 0xffffff, emissiveIntensity: .12 }), black = flat(0x14202e, { roughness: .15 }), eyes = this.eyes = new THREE.Group(); eyes.position.y = .5; b.add(eyes);
    for (const s of [1, -1]) { const e = own(mesh(S.eye, white, s * .2, 0, .435, false)), ink = own(outline(S.eye, .1)); e.scale.set(.145, .175, .08); e.rotation.y = s * .42; ink.scale.setScalar(1); e.add(ink); const p = own(mesh(S.eye, black, s * .16, -.012, .503, false)); p.scale.set(.066, .095, .032); p.rotation.y = s * .3; const g = own(mesh(S.eye, white, s * .16 + .022, .03, .532, false)); g.scale.set(.022, .026, .01); eyes.add(e, p, g) }
    const mo = own(mesh(S.mouth, flat(0x5d1a2b), 0, .285, .415, false)); mo.scale.set(.095, .07, .03); mo.rotation.x = .3; b.add(mo);
    const hi = own(mesh(S.shine, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(1, 1, 1), .62), toneMapped: false }), .25, .77, .22, false)); hi.scale.set(.1, .02, .055); hi.quaternion.setFromUnitVectors(V(0, 1, 0), V(.55, .66, .5).normalize()); hi.castShadow = false; b.add(hi);
    const t = (a, c) => { const k = new Tentacle(m, a, c); this.root.add(k.mesh, k.ink); return k }; this.arms = [t(.1, .07), t(.1, .07)]; this.legs = [t(.125, .085), t(.125, .085)]; this.more = [0, 1, 2, 3].map(() => t(.115, .06));
    this.hipY = .95; this.ankle = 0; this.phase = 0; this.look = V(0, 0, 1); this.off = Math.random() * 9; this.hand = new THREE.Group(); this.root.add(this.hand); this.points = {}; const head = new THREE.Group(); head.position.y = .45; b.add(head); this.bones = { Head: head };
    this.rest = { Head: { p: V(0, 1.4, 0) }, LUpperArm: { p: V(.3, 1.2, 0) }, RUpperArm: { p: V(-.3, 1.2, 0) } }; this.pose({ feet: [{ x: .13, y: 0, z: .03 }, { x: -.13, y: 0, z: .03 }], hands: [V(.42, .75, .12), V(-.42, .75, .12)] });
  }
  at(n) { return (this.points[n] || (n === 'Head' ? this.model.localToWorld(V(0, .45, 0)).applyMatrix4(this.root.matrixWorld.clone().invert()) : V(0, 1, 0))).clone() }
  // o: {x, z, drop, lean, side, twist, head, nod, feet:[l,r], hands:[l,r]}
  pose(o) {
    const b = this.model, now = performance.now() / 1000 + this.off, hip = this.hipY - (o.drop || 0), sit = hip < .72, y = 1 - clamp((o.drop || 0) * .22, -.1, .12) + Math.sin(now * 2.3) * .012; b.position.set(o.x || 0, hip, o.z || 0); b.rotation.set(clamp((o.lean || 0) * .75, -.7, .7) + (o.nod || 0) * .35, (o.twist || 0) * .6 + (o.head || 0) * .75, o.side || 0); b.scale.set(1 / Math.sqrt(y), y, 1 / Math.sqrt(y)); b.updateMatrix();
    const blink = now % 3.7; this.eyes.scale.y = blink < .13 ? .12 : 1; const from = (x, h, z) => V(x, h, z).applyMatrix4(b.matrix);
    for (const i of [0, 1]) {
      const s = i ? -1 : 1, h = o.hands[i].clone(), up = clamp((h.y - 1.45) / .3, 0, 1); if (Math.abs(h.x) < .66 && h.z < .4) h.x = lerp(h.x, s * .66, up); const a = from(s * .3, .15, .1), d = h.distanceTo(a); this.arms[i].set(a, V(a.x + s * (.1 + d * .28), a.y - .08 + (h.y - a.y) * .15, a.z + .05), V(lerp(a.x, h.x, .72) + s * .1, lerp(a.y, h.y, .72) - .06, lerp(a.z, h.z, .72) + .02), h); this.points[i ? 'RHand' : 'LHand'] = h.clone(); this.points[i ? 'RForearm' : 'LForearm'] = a.clone().lerp(h, .55);
      const f = o.feet[i], e = V(f.x * 1.75, f.y + .085, f.z + .1), l = from(s * .13, -.05, .06); this.legs[i].set(l, V(l.x + s * .1, l.y - hip * .3, l.z + (sit ? .15 : .03)), V(e.x - s * .01, e.y + .16 * Math.min(1, hip), e.z - .12), e);
    }
    this.more.forEach((k, i) => { const s = i % 2 ? -1 : 1, back = i > 1, g = o.feet[(i + (back ? 1 : 0)) % 2], w = Math.sin(now * 1.9 + i * 1.7) * .03, l = from(s * (back ? .1 : .21), -.05, back ? -.14 : -.02), e = sit ? V(s * (back ? .2 : .36), Math.max(.07, hip - .3), (back ? .0 : .2) + w) : V(s * (back ? .3 : .52) + w, .065 + Math.max(0, g.y) * .7, (back ? -.42 : -.06) + g.z * .55 + w); e.x += (o.x || 0) * .3; k.set(l, V(l.x + s * .1, l.y - .22 * Math.min(1, hip), l.z - (back ? .05 : 0)), V(lerp(l.x, e.x, .7), e.y + .06, lerp(l.z, e.z, .7)), e) });
    this.hand.position.copy(this.points.RHand);
  }
  // running legs and arms for a speed in m/s; returns a pose to adjust before calling pose()
  gait(dt, v, dir = 1, crouch = .06) {
    this.phase += dt * (v < .2 ? 0 : 2.2 + v * 1.05); const a = this.phase, k = clamp(v / 5, 0, 1), st = .2 + k * .42, foot = (ph, x) => { const s = Math.sin(ph), c = Math.cos(ph); return { x, y: Math.max(0, c) * (.06 + k * .32) * (v > .2 ? 1 : 0), z: (v > .2 ? s * st * dir : 0), pitch: v > .2 ? clamp(-s * .3 + Math.max(0, c) * .7 * k, -.3, 1) : 0 } }, sw = v > .2 ? Math.sin(a) * (.15 + k * .25) : 0;
    return { drop: crouch + k * .05 + Math.abs(Math.cos(a)) * .03 * k, lean: .06 + k * .16, twist: v > .2 ? -Math.sin(a) * .16 * k : 0, side: 0, head: 0, feet: [foot(a, .11 - k * .04), foot(a + Math.PI, -.11 + k * .04)], hands: [V(.27, 1.08 + k * .08 - sw * .1, .18 - sw), V(-.27, 1.08 + k * .08 + sw * .1, .18 + sw)] };
  }
  fists() {}
  aim() {}   // fingers, on the old people; a tentacle has none
}
