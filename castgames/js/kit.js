// The 3D parts every game shares: one renderer, photo materials, light, the car, the athletes, trees.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
export { THREE };
const A = new URL('../assets/', import.meta.url).href, cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f().catch(e => { cache.delete(k); throw e })); return cache.get(k) };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b == null ? Math.random() * a : a + Math.random() * (b - a);
let gl; export function renderer() {
  if (!gl) { gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); gl.domElement.className = 'gl'; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap } return gl;
}
// a scene that fills the stage. Resolution drops by itself when a computer can't keep up.
export function world(ctx, { env = 'sky', fov = 45, bg = true, exposure = .9 } = {}) {
  const r = renderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, .05, 1500); ctx.stage.append(r.domElement); r.toneMappingExposure = exposure; r.setScissorTest(false);
  let scale = Math.min(1.5, devicePixelRatio), slow = 0, fast = 0; const size = () => { r.setPixelRatio(scale); r.setSize(innerWidth, innerHeight, false); r.setViewport(0, 0, innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() }; size(); addEventListener('resize', size);
  const w = { r, scene, camera, ready: environment(env).then(t => { scene.environment = t.env; if (bg) scene.background = t.bg }), pace(dt) { if (dt > .024) slow++; else slow = Math.max(0, slow - .5); if (slow > 50 && scale > .6) { scale *= .8; slow = 0; size() } }, render() { r.render(scene, camera) }, size,
    dispose() { removeEventListener('resize', size); r.setScissorTest(false); scene.traverse(o => { if (o.isMesh && !o.userData.shared) { o.geometry?.dispose() } if (o.isLight && o.shadow?.map) o.shadow.map.dispose() }); r.domElement.remove() } };
  return w;
}
export const environment = n => once('env' + n, async () => { const t = await new RGBELoader().loadAsync(A + n + '.hdr'); t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(renderer()), e = p.fromEquirectangular(t).texture; p.dispose(); return { bg: t, env: e } });
export function sun(scene, dir = V(40, 60, 25), { power = 3.2, span = 30, map = 2048, target } = {}) { const l = new THREE.DirectionalLight(0xfff1dc, power); l.position.copy(dir); l.castShadow = true; l.shadow.mapSize.set(map, map); Object.assign(l.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 260 }); l.shadow.bias = -.0004; l.shadow.normalBias = .03; scene.add(l, l.target); if (target) l.target.position.copy(target); return l }
const pic = (n, srgb) => once(n + srgb, async () => { const t = await new THREE.TextureLoader().loadAsync(A + n + '.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t });
export async function surface(n, rx = 1, ry = rx, o = {}) { const [c, nm, arm] = await Promise.all([pic(n, true), pic(n + '-n', false), pic(n + '-arm', false)]), f = t => { const k = t.clone(); k.repeat.set(rx, ry); k.needsUpdate = true; return k }; return new THREE.MeshStandardMaterial({ map: f(c), normalMap: f(nm), roughnessMap: f(arm), aoMap: null, roughness: 1, metalness: 0, ...o }) }
const glb = n => once('glb' + n, () => { const l = new GLTFLoader(), d = new DRACOLoader(); d.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/'); l.setDRACOLoader(d); return l.loadAsync(A + n + '.glb') });
export const mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; return o };

// ---------- the car: nose points along +z, wheels on y=0 ----------
export async function car(color) {
  const g = (await glb('car')).scene.clone(true), paint = new THREE.MeshPhysicalMaterial({ color, metalness: .35, roughness: .32, clearcoat: 1, clearcoatRoughness: .04 }), wheels = [], tail = new THREE.MeshStandardMaterial({ color: 0x500000, emissive: 0xff1408, emissiveIntensity: .5, roughness: .3 });
  g.traverse(o => { if (!o.isMesh) return; o.userData.shared = true; o.castShadow = true; o.receiveShadow = false; const n = o.material.name; if (n === 'paint') o.material = paint; else if (n === 'tail') o.material = tail; else if (n === 'glass') { o.material = o.material.clone(); Object.assign(o.material, { transparent: true, opacity: .72, roughness: .03, metalness: 0, envMapIntensity: 1.4 }); o.castShadow = false } });
  g.children.slice().forEach(o => { if (/^Wheel/.test(o.name)) { o.userData.front = /Front/.test(o.name); o.rotation.order = 'YXZ'; wheels.push(o) } });
  const out = new THREE.Group(); out.add(g); return { group: out, body: g, wheels, paint, brake: v => tail.emissiveIntensity = v ? 4 : .5 };
}

// ---------- trees: photographs of a real tree model that turn to face whichever camera is looking ----------
export async function trees(list, scale = 1) {   // list: [x, y, z, size, which]
  const out = new THREE.Group(), geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, .5 - .165, 0);
  for (const k of [0, 1]) { const l = list.filter(t => t[4] === k); if (!l.length) continue; const m = new THREE.MeshBasicMaterial({ map: await pic('tree' + (k + 1), true), alphaTest: .45, color: 0xc9cfbf, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec4 at = modelMatrix * vec4(instanceMatrix[3].xyz, 1.); vec3 look = cameraPosition - at.xyz; vec3 side = normalize(vec3(look.z, 0., -look.x) + 1e-5); float sz = length(instanceMatrix[0].xyz); at.xyz += side * position.x * sz * (instanceMatrix[0].x < 0. ? -1. : 1.) + vec3(0., position.y * sz, 0.); vec4 mvPosition = viewMatrix * at; gl_Position = projectionMatrix * mvPosition;`) };
    const im = new THREE.InstancedMesh(geo, m, l.length), x = new THREE.Matrix4(); im.frustumCulled = false; l.forEach((t, i) => { x.makeScale((i % 2 ? -1 : 1) * t[3] * scale, t[3] * scale, t[3] * scale); x.setPosition(t[0], t[1], t[2]); im.setMatrixAt(i, x) }); out.add(im) } return out;
}

// ---------- athletes ----------
const Q = () => new THREE.Quaternion(), UP = V(0, 1, 0);
export class Athlete {
  static async make(kind, color) { const a = new Athlete(); a.init(cloneRig((await glb('person-' + kind)).scene), kind, color); return a }
  init(model, kind, color) {
    this.root = new THREE.Group(); this.root.add(model); this.model = model; this.bones = {}; this.kind = kind; const tint = new THREE.Color(color);
    model.traverse(o => {
      if (o.isBone) this.bones[o.name.replace(/^Bip01_?/, '').replace(/_/g, '')] = o; if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.userData.shared = true;
      const m = o.material = o.material.clone(); m.roughness = .8; m.metalness = 0; if (m.name === 'hair') { m.alphaTest = .4; m.transparent = false; m.side = THREE.DoubleSide }
      // the shirt takes the player's colour: it is found by its colour in the photo texture, and keeps its folds and shading
      if (m.name === 'body') { m.onBeforeCompile = s => { s.uniforms.tint = { value: tint }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 tint;').replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)); ` + (kind === 'm' ? 'float k = smoothstep(1.25, 1.7, c.b / (c.r + .003)); diffuseColor.rgb = mix(c, tint * (.25 + c.b * 3.4), k); }' : 'float in_ = step(.32, vMapUv.x) * step(vMapUv.x, .68); float k = in_ * (1. - smoothstep(.12, .3, (hi - lo) / (hi + .001))) * smoothstep(.02, .06, hi); diffuseColor.rgb = mix(c, tint * (.12 + hi * 2.3), k); }')) }; m.customProgramCacheKey = () => 'shirt' + kind }
    });
    this.root.updateMatrixWorld(true); this.rest = {}; for (const [n, b] of Object.entries(this.bones)) this.rest[n] = { q: b.getWorldQuaternion(Q()), p: b.getWorldPosition(V()), l: b.quaternion.clone(), lp: b.position.clone() };
    const d = (a, b) => this.rest[a].p.distanceTo(this.rest[b].p); this.leg = [d('LThigh', 'LCalf'), d('LCalf', 'LFoot')]; this.arm = [d('LUpperArm', 'LForearm'), d('LForearm', 'LHand')]; this.hipY = this.rest.Pelvis.p.y; this.ankle = this.rest.LFoot.p.y;
    this.hand = new THREE.Group(); this.root.add(this.hand); this.phase = 0; this.look = V(0, 0, 1);
  }
  // turn a bone so it points along dir (in the athlete's own space, +z forward, +x to their left)
  aim(n, child, dir, twist) { const b = this.bones[n], r = this.rest, d0 = r[child].p.clone().sub(r[n].p).normalize(), q = Q().setFromUnitVectors(d0, dir.clone().normalize()); if (twist) q.premultiply(Q().setFromAxisAngle(dir.clone().normalize(), twist)); this.setQ(n, q.multiply(r[n].q)) }
  setQ(n, q) { const b = this.bones[n]; b.parent.updateWorldMatrix(true, false); const inv = this.root.getWorldQuaternion(Q()).invert().multiply(b.parent.getWorldQuaternion(Q())).invert(); b.quaternion.copy(inv.multiply(q)); b.updateMatrixWorld(true) }
  turn(n, e) { this.setQ(n, Q().setFromEuler(e).multiply(this.rest[n].q)) }
  at(n) { return this.root.worldToLocal(this.bones[n].getWorldPosition(V())) }
  limb(a, b, c, len, to, pole) { const s = this.at(a), d = to.clone().sub(s), L = Math.min(d.length(), (len[0] + len[1]) * .999); d.normalize(); const x = (len[0] ** 2 - len[1] ** 2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, len[0] ** 2 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), k = s.clone().addScaledVector(d, x).addScaledVector(p, h); this.aim(a, b, k.clone().sub(s)); this.aim(b, c, s.clone().addScaledVector(d, L).sub(k)); return k }
  // o: {drop, lean, side, twist, feet:[l,r], hands:[l,r], head}
  pose(o) {
    const p = this.bones.Pelvis; p.quaternion.copy(this.rest.Pelvis.l); p.position.copy(this.rest.Pelvis.lp); this.bones.Spine.quaternion.copy(this.rest.Spine.l); p.updateMatrixWorld(true);
    const want = this.root.localToWorld(V(o.x || 0, this.hipY - (o.drop || 0), o.z || 0)); p.position.copy(p.parent.worldToLocal(want)); p.updateMatrixWorld(true);
    const E = (k) => new THREE.Euler((o.lean || 0) * k, (o.twist || 0) * k, (o.side || 0) * k, 'YXZ'); this.turn('Pelvis', new THREE.Euler((o.lean || 0) * .25, (o.hip ?? (o.twist || 0) * .35), 0, 'YXZ')); this.turn('Spine1', E(.65)); this.turn('Spine2', E(1)); this.turn('Neck', new THREE.Euler((o.lean || 0) * .5, (o.twist || 0) * .5 + (o.head || 0) * .5, 0, 'YXZ')); this.turn('Head', new THREE.Euler(o.nod || 0, o.head || 0, 0, 'YXZ'));
    for (const [i, s] of [[0, 'L'], [1, 'R']]) { const f = o.feet[i]; this.limb(s + 'Thigh', s + 'Calf', s + 'Foot', this.leg, V(f.x, f.y + this.ankle, f.z), V((i ? -1 : 1) * .12, 0, 1)); this.turn(s + 'Foot', new THREE.Euler(f.pitch || 0, (i ? -1 : 1) * .12, 0, 'YXZ')); const h = o.hands[i]; this.limb(s + 'UpperArm', s + 'Forearm', s + 'Hand', this.arm, h, V((i ? -1 : 1) * .6, -.8, -.5)); const w = this.at(s + 'Hand').sub(this.at(s + 'Forearm')); this.aim(s + 'Hand', s + 'Finger2' in this.rest ? s + 'Finger2' : s + 'Forearm', (o.wrist && i ? o.wrist : w)) }
    this.hand.position.copy(this.at('RHand'));
  }
  // running legs and arms for a speed in m/s; returns a pose to adjust before calling pose()
  gait(dt, v, dir = 1, crouch = .06) {
    this.phase += dt * (v < .2 ? 0 : 2.2 + v * 1.05); const a = this.phase, k = clamp(v / 5, 0, 1), st = .2 + k * .42, foot = (ph, x) => { const s = Math.sin(ph), c = Math.cos(ph); return { x, y: Math.max(0, c) * (.06 + k * .32) * (v > .2 ? 1 : 0), z: (v > .2 ? s * st * dir : 0), pitch: v > .2 ? clamp(-s * .3 + Math.max(0, c) * .7 * k, -.3, 1) : 0 } }, sw = v > .2 ? Math.sin(a) * (.15 + k * .25) : 0;
    return { drop: crouch + k * .05 + Math.abs(Math.cos(a)) * .03 * k, lean: .06 + k * .16, twist: v > .2 ? -Math.sin(a) * .16 * k : 0, side: 0, head: 0, feet: [foot(a, .11 - k * .04), foot(a + Math.PI, -.11 + k * .04)], hands: [V(.27, 1.08 + k * .08 - sw * .1, .18 - sw), V(-.27, 1.08 + k * .08 + sw * .1, .18 + sw)] };
  }
  fists(v = 1) { for (const [n, b] of Object.entries(this.bones)) { const m = n.match(/^([LR])Finger([1-4])(\d?)$/); if (m) b.quaternion.copy(this.rest[n].l).multiply(Q().setFromAxisAngle(V(0, 0, 1), -v * (m[3] ? 1.15 : .95))) } }
}
