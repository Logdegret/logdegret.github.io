// Ping Pong: the players run by themselves, you time the swing. Two teams; in a team, a new player hits after every shot.
// Everybody shares one high view from behind one end. Halfway, the picture swings round, so nobody is on the far side all game.
import { THREE, V, world, sun, mesh, outline, clamp, lerp, rnd, Athlete } from '../kit.js';
import { COLORS, inky } from '../inky.js';
import { tone, noise } from '../sound.js';
// Sizes are far larger than life. HW, HL: half the table; TY: its height; NH: the net; R: the ball; BIG: the players; BLADE: from the hand to the middle of the bat
const HW = 6.2, HL = 7.4, TY = 1.75, NH = .85, R = .38, BIG = 1.75, BLADE = .52, SERVE_TIME = 7, INK = 0x14283c, BALL = 0xff8a1c;
const smooth = t => t * t * (3 - 2 * t), mixV = (a, b, t) => a.clone().lerp(b, t), over = (x, z) => Math.abs(x) < HW + .1 && Math.abs(z) < HL + .1;
// the bat hand, the way the bat points, and the way its face looks, in the player's own space (+z to the net, +x their left): back and through. The hit itself is worked out from the ball
const SWINGS = {
  fore: { back: [V(-.95, .95, -.35), V(-.8, .35, -.5), V(-.6, .1, .8)], way: V(-.8, .42, .25), thru: [V(.35, 1.62, .62), V(.35, .9, .1), V(.75, .2, .6)], twist: [-.9, .05, .6] },
  hand: { back: [V(.5, .95, .1), V(.75, .35, -.35), V(.5, .1, .8)], way: V(.82, .42, .2), thru: [V(-.75, 1.55, .55), V(-.45, .9, .1), V(-.7, .2, .7)], twist: [.85, .05, -.5] },
};
const sfx = {   // crisp and hollow; the bat gets a little higher as a rally goes on
  bat(p, up) { const f = 620 + p * 160 + up * 14; noise(.018, .5, 'highpass', 2600); tone(f * 1.5, .06, .34, 'triangle', 0, f); tone(f * .5, .07, .24, 'sine', 0, f * .36) },
  table() { noise(.012, .28, 'highpass', 3400); tone(1480, .05, .26, 'sine', 0, 1130); tone(2350, .028, .1, 'sine', 0, 1900) },
  net() { noise(.2, .4, 'lowpass', 900, 160); tone(150, .16, .28, 'sine', 0, 85) },
  floor() { noise(.02, .16, 'lowpass', 1600, 600); tone(760, .05, .13, 'sine', 0, 560) },
  smash() { noise(.3, .42, 'bandpass', 2600, 420, .9); tone(190, .24, .5, 'sine', 0, 52); noise(.04, .6, 'highpass', 1900) },
};
const paint = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t };
// soft dents, as if everything were pressed out of modelling clay
const dents = () => paint(512, 512, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { const x = rnd(w), y = rnd(h), r = rnd(14, 60), v = i % 2 ? 255 : 0; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${v},${v},${v},.16)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2) } }
}, false);
const blotches = base => paint(1024, 1024, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 110; i++) { const x = rnd(w), y = rnd(h), s = rnd(20, 80), a = rnd(3); g.fillStyle = i % 2 ? '#ffffff18' : '#4a3a5210'; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.beginPath(); g.ellipse(x + dx, y + dy, s, s * .55, a, 0, 7); g.fill() } } });
const joined = list => { const pos = [], nor = [], col = [], c = new THREE.Color(); for (const [g, color] of list) { const q = g.toNonIndexed(); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); c.set(color); for (let i = 0; i < q.attributes.position.count; i++) col.push(c.r, c.g, c.b) } const o = new THREE.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]]) o.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); return o };
const slab = (w, d, r, h) => { const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return h ? new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2) : new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2) };

function bat() {
  const g = new THREE.Group(), m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o }), disc = (r, h) => new THREE.CylinderGeometry(r, r, h, 40).rotateX(Math.PI / 2).scale(1, 1.08, 1);
  const wood = disc(.4, .07), rim = mesh(wood, m(0xf0c27c), 0, BLADE, 0); rim.add(outline(wood, .028)); const grip = new THREE.CapsuleGeometry(.065, .26, 6, 14), stick = mesh(grip, m(0xb9743a), 0, .03, 0); stick.add(outline(grip, .022));
  g.add(rim, stick, mesh(disc(.365, .04), m(0xff3d4f), 0, BLADE, .035), mesh(disc(.365, .04), m(0x2b3150), 0, BLADE, -.035)); return g;
}
// ---------- the arena ----------
function arena(scene, bump) {
  const joy = { t: { value: 0 }, up: { value: 0 } }, mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, bumpMap: bump, bumpScale: 2, ...o }), cube = new THREE.BoxGeometry(1, 1, 1);
  const step = mat(0x7a4fd0), bench = mat(0xf6ead6), wallM = mat(0x3b3fc4), gold = mat(0xffc02e);
  // spectators: small Inkys that hop when there is something to cheer about
  const hop = m => { m.onBeforeCompile = s => { s.uniforms.uT = joy.t; s.uniforms.uUp = joy.up; s.vertexShader = 'uniform float uT, uUp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float hp = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7; transformed.y += abs(sin(uT * (6. + sin(hp * 5.)) + hp)) * uUp + sin(uT * 1.6 + hp) * .025;`) }; m.customProgramCacheKey = () => 'pingpong-hop'; return m };
  const skin = hop(new THREE.MeshStandardMaterial({ roughness: .75 })), faceM = hop(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }));
  const body = new THREE.LatheGeometry(new THREE.CatmullRomCurve3([[.001, 0], [.36, .02], [.35, .16], [.45, .42], [.43, .68], [.27, .88], [.001, .95]].map(p => V(p[0], p[1], 0))).getPoints(11).map(p => new THREE.Vector2(Math.max(.001, p.x), p.y)), 16);
  const ball = (x, y, z, sx, sy, sz) => new THREE.SphereGeometry(1, 8, 6).scale(sx, sy, sz).translate(x, y, z), face = joined([...[1, -1].flatMap(s => [[ball(s * .17, .58, .39, .13, .16, .07), '#ffffff'], [ball(s * .14, .57, .45, .06, .085, .04), '#14202e']]), [ball(0, .36, .41, .07, .05, .04), '#5d1a2b']]);
  const tints = COLORS.map(c => new THREE.Color(c[0]).lerp(new THREE.Color('#e6c9b4'), .3)), size = 1.3;
  // x, z: the middle of the front row; turn: the way it faces; len: how long the rows are
  const stand = (x, z, turn, len, rows) => {
    const g = new THREE.Group(), risers = new THREE.InstancedMesh(cube, step, rows), tops = new THREE.InstancedMesh(cube, bench, rows), o = new THREE.Object3D(), seats = []; g.position.set(x, 0, z); g.rotation.y = turn;
    for (let i = 0; i < rows; i++) {
      const y = 1.3 + i * .95, d = -.8 - i * 1.6; o.rotation.set(0, 0, 0); o.position.set(0, y / 2, d); o.scale.set(len, y, 1.6); o.updateMatrix(); risers.setMatrixAt(i, o.matrix); o.position.set(0, y + .05, d + .15); o.scale.set(len, .18, 1.05); o.updateMatrix(); tops.setMatrixAt(i, o.matrix);
      const n = Math.floor(len / 1.45); for (let k = 0; k < n; k++) if (Math.random() > .06) seats.push([(k - (n - 1) / 2) * 1.45 + (i % 2 ? .36 : -.36) + rnd(-.1, .1), y + .14, d + .12]);
    }
    const many = new THREE.InstancedMesh(body, skin, seats.length), eyes = new THREE.InstancedMesh(face, faceM, seats.length); seats.forEach((s, i) => { o.position.set(...s); o.rotation.set(0, rnd(-.25, .25), 0); o.scale.setScalar(size * rnd(.9, 1.12)); o.updateMatrix(); many.setMatrixAt(i, o.matrix); eyes.setMatrixAt(i, o.matrix); many.setColorAt(i, tints[Math.random() * tints.length | 0]) });
    for (const m of [risers, tops, many, eyes]) { m.receiveShadow = m !== eyes; m.castShadow = false; m.frustumCulled = false; g.add(m) }
    const w = mesh(cube, wallM, 0, .75, .14); w.scale.set(len, 1.5, .28); const t = mesh(cube, gold, 0, 1.55, .14); t.scale.set(len, .22, .52); g.add(w, t);
    const h = 1.3 + rows * .95, back = mesh(cube, wallM, 0, h / 2 + 3, -.4 - rows * 1.6); back.scale.set(len, h + 6, .4); g.add(back); scene.add(g); return g;
  };
  stand(-13.6, 0, Math.PI / 2, 44, 7); stand(13.6, 0, -Math.PI / 2, 44, 7); const ends = [stand(0, 14.6, Math.PI, 27, 7), stand(0, -14.6, 0, 27, 7)];
  return { joy, ends, mat };
}
export async function start(ctx) {
  const { ui, el, players, pad, padSet, snd } = ctx, W = world(ctx, { fov: 44, sharp: true, bg: false }), { scene, camera } = W; scene.background = new THREE.Color(0x3b3fc4);
  const light = sun(scene, V(-7, 26, 6), { span: 17, power: 3 }); await W.ready;
  const bump = dents(), { joy, ends, mat } = arena(scene, bump), flat = (g, m, x, y, z) => { const o = mesh(g, m, x, y, z, false); scene.add(o); return o }, plane = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const ground = (map, rx, ry) => { map.repeat.set(rx, ry); const b = bump.clone(); b.repeat.set(rx * 2, ry * 2); b.needsUpdate = true; return new THREE.MeshStandardMaterial({ map, bumpMap: b, bumpScale: 3, roughness: .92 }) };
  flat(plane(60, 60), ground(blotches('#cbbfd2'), 4, 4), 0, 0, 0); const line = new THREE.MeshStandardMaterial({ color: 0x241a4a, roughness: .9 }); flat(slab(24.4, 26, 2.2), line, 0, .008, 0); const inner = slab(23.9, 25.5, 2); { const p = inner.attributes.position, u = inner.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 12, p.getZ(i) / 12) } flat(inner, ground(blotches('#f4dccb'), 1, 1), 0, .016, 0);

  // ---------- the table ----------
  const blue = new THREE.MeshPhysicalMaterial({ color: 0x1590dd, roughness: .5, clearcoat: .25, clearcoatRoughness: .4, envMapIntensity: .5 }), white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7, emissive: 0xffffff, emissiveIntensity: .12 }), top = slab(HW * 2, HL * 2, .35, .34), tbl = mesh(top, blue, 0, TY - .34, 0), leg = mat(0x3b3fc4);
  const rim = slab(HW * 2 + .22, HL * 2 + .22, .46, .52); scene.add(tbl, mesh(rim, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, toneMapped: false }), 0, TY - .43, 0, false)); const strip = (x, z, w, d) => flat(plane(w, d), white, x, TY + .012, z); for (const s of [1, -1]) { strip(s * (HW - .3), 0, .28, HL * 2 - .32); strip(0, s * (HL - .3), HW * 2 - .32, .28) } strip(0, 0, .17, HL * 2 - .8);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const g = new THREE.CapsuleGeometry(.26, TY - .75, 6, 16), o = mesh(g, leg, x * (HW - 1), TY / 2 - .15, z * (HL - 1.6)); o.add(outline(g, .03)); scene.add(o) }
  // net: thick white tape and a wide mesh that can be seen through
  const nt = paint(64, 64, g => { g.strokeStyle = '#14283c'; g.lineWidth = 9; g.strokeRect(0, 0, 64, 64) }); nt.repeat.set(40, 2.6); const netW = HW + .55, tapeG = new THREE.BoxGeometry(netW * 2, .27, .16), tape = mesh(tapeG, white, 0, TY + NH - .06, 0); tape.add(outline(tapeG, .03));
  scene.add(tape, mesh(new THREE.PlaneGeometry(netW * 2, NH), new THREE.MeshStandardMaterial({ map: nt, transparent: true, opacity: .8, side: THREE.DoubleSide, forceSinglePass: true, roughness: .9 }), 0, TY + NH / 2, 0, false));
  for (const s of [1, -1]) { const pg = new THREE.CapsuleGeometry(.15, NH + .1, 6, 14), kg = new THREE.SphereGeometry(.23, 18, 12), post = mesh(pg, leg, s * netW, TY + NH / 2 - .1, 0), knob = mesh(kg, mat(0xffc02e), 0, NH / 2 + .2, 0); knob.add(outline(kg, .025)); post.add(outline(pg, .025), knob); scene.add(post) }
  // the umpire on a high chair
  const ump = await Athlete.make('m', '#ffcf96'); { const wood = mat(0xc98645), g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = mesh(geo, m, x, y, z); o.add(outline(geo, .02)); g.add(o) }; g.position.set(-11.2, 0, 0); for (const x of [-.6, .6]) for (const z of [-.6, .6]) add(new THREE.CylinderGeometry(.1, .13, 1.7, 10), wood, x, .85, z); add(new THREE.BoxGeometry(1.8, .22, 1.8), wood, 0, 1.75, 0); scene.add(g); ump.root.position.set(-11.1, 1.45, 0); ump.root.rotation.y = Math.PI / 2; ump.root.scale.setScalar(1.35); scene.add(ump.root) }

  // ---------- teams ----------
  const teams = [[], []]; players.forEach((p, i) => teams[i % 2].push(p)); const botNames = ['Robin', 'Alex']; if (players.length === 1 || players.length === 3) teams[1].push({ bot: true, name: botNames.pop(), color: COLORS.map(c => c[0]).find(c => !players.some(p => p.color === c)) || '#ffb87a' });
  const men = new Map(), line2 = [[], []];   // line2[t]: who hits next in team t, in order
  for (const t of [0, 1]) for (const p of teams[t]) { const a = await Athlete.make('m', p.color), b = bat(), i = line2[t].length; a.root.rotation.y = t ? 0 : Math.PI; a.root.scale.setScalar(BIG); a.hand.add(b); scene.add(a.root); const m = { p, a, t, x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, sw: null, wait: i % 2 ? 1 : -1, kind: 'fore', whiff: 0, tried: -9, hop: rnd(6) }; men.set(p, m); line2[t].push(m) }
  const auto = m => m.p.bot || !m.p.on, dir = t => t ? 1 : -1, real = t => teams[t].some(p => !p.bot), nameOf = t => { const l = teams[t]; return l.length > 2 ? `Team ${l[0].name}` : l.map(p => p.name).join(' + ') };   // dir: the way team t hits. Team 0 stands at +z

  // ---------- what is drawn over the picture ----------
  const style = el('style'); style.textContent = `.pingpong-tag{position:absolute;display:grid;justify-items:center;gap:.25rem;white-space:nowrap;transform:translate(-50%,-100%)}.pingpong-tag b{background:#fff;color:#14283c;border:.24rem solid var(--c);border-radius:2rem;padding:.12rem .85rem;font-weight:900;font-size:1.45rem;line-height:1.25;box-shadow:0 .2rem 0 #14283c55}.pingpong-tag.idle{opacity:.85}.pingpong-tag.idle b{font-size:1.2rem}
.pingpong-tag i{font-style:normal;font-weight:900;font-size:1.9rem;line-height:1.2;color:#14283c;background:#ffd84a;border-radius:.8rem;padding:.12rem .9rem;box-shadow:0 .2rem 0 #14283c55}.pingpong-tag i:empty{display:none}.pingpong-tag i.now{background:#ff4d6d;color:#fff;font-size:2.3rem}
.pingpong-board{position:absolute;left:1.4rem;top:1.4rem;display:grid;gap:.45rem;max-width:27%}.pingpong-board div{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:.8rem;background:#0f3350e6;border-radius:1rem;padding:.3rem .4rem .3rem .9rem;color:#fff;font-weight:700;border:.2rem solid #0000}.pingpong-board .serves{border-color:#ffd84a}.pingpong-board .pingpong-crew{display:flex;gap:.2rem}.pingpong-board .pingpong-crew svg{width:1.8rem;height:1.9rem;overflow:visible}.pingpong-board small{display:block;font-size:1.25rem;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pingpong-board b{font:400 3.3rem/1 var(--show);background:#ffd84a;color:#14283c;border-radius:.7rem;min-width:4.2rem;text-align:center;padding:.25rem .4rem}.pingpong-board .up b{animation:pingpong-up .5s}
.pingpong-rally{position:absolute;left:1.4rem;top:12.6rem;transform-origin:0 50%;font:400 2.3rem/1 var(--show);color:#14283c;background:#ffd84a;border-radius:1rem;padding:.55rem 1.4rem;box-shadow:0 .3rem 0 #14283c66;opacity:0;transition:opacity .25s}.pingpong-rally.on{opacity:1}.pingpong-rally.hot{background:#ff4d6d;color:#fff}
.pingpong-note{position:absolute;left:0;right:0;top:35%;text-align:center;font:400 5.6rem/1.02 var(--show);color:#fff;-webkit-text-stroke:.7rem #14283c;paint-order:stroke fill;pointer-events:none!important}.pingpong-note:empty{display:none}.pingpong-note span{display:block;animation:pingpong-up .4s}.pingpong-note small{display:block;font-size:2.9rem;-webkit-text-stroke-width:.5rem;margin-top:.7rem;color:#ffe37a}
.pingpong-pop{position:absolute;transform:translate(-50%,-50%);font:400 2.8rem/1 var(--show);color:#fff;-webkit-text-stroke:.5rem #14283c;paint-order:stroke fill;white-space:nowrap;animation:pingpong-pop .8s forwards}.pingpong-pop.great{color:#ffe14a;font-size:3.3rem}.pingpong-pop.smash{color:#ff7d92;font-size:5rem}
@keyframes pingpong-up{0%{transform:scale(.6)}55%{transform:scale(1.12)}100%{transform:none}}@keyframes pingpong-pop{0%{transform:translate(-50%,-50%) scale(.4)}18%{transform:translate(-50%,-70%) scale(1.15)}30%{transform:translate(-50%,-80%)}75%{opacity:1}100%{transform:translate(-50%,-170%);opacity:0}}`;
  const views = el('div', 'tags'), board = el('div', 'pingpong-board'), note = el('div', 'pingpong-note'), count = el('div', 'pingpong-rally'); ui.append(style, views, board, count, note);
  const rows = [0, 1].map(t => { const d = el('div'), l = el('span'), c = el('span', 'pingpong-crew'), b = el('b', '', '0'); c.innerHTML = teams[t].map(p => inky(p.color)).join(''); l.append(c, el('small', '', nameOf(t))); d.append(l, b); board.append(d); return { d, b } });
  const tags = new Map(); for (const m of men.values()) { const t = el('div', 'pingpong-tag'), c = el('i'); t.style.setProperty('--c', m.p.color); t.append(c, el('b', '', m.p.name)); views.append(t); tags.set(m, [t, c]) }
  let noteUntil = 0; const say = (text, sub = '', s = 1.6) => { const a = el('span', '', text); if (sub) a.append(el('small', '', sub)); note.replaceChildren(a); noteUntil = clock + s };
  const v = V(), place = (o, x, y, z) => { v.set(x, y, z).project(camera); o.style.left = (v.x + 1) * 50 + '%'; o.style.top = (1 - v.y) * 50 + '%' }, pop = (text, cls, at) => { const o = el('div', 'pingpong-pop ' + cls, text); place(o, at.x, at.y + 1, at.z); if (v.y > .62) o.style.top = '19%'; o.onanimationend = () => o.remove(); views.append(o) };

  // the ball, its shadow and trail, the ring where it will bounce, the ring that closes in when it is time to swing, and the bursts
  const ballG = new THREE.SphereGeometry(R, 28, 20), ball = mesh(ballG, new THREE.MeshStandardMaterial({ color: BALL, roughness: .5, emissive: BALL, emissiveIntensity: .28 })); ball.add(outline(ballG, .034)); scene.add(ball);
  const soft = (g, color, opacity, top) => { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: !top, toneMapped: false, side: THREE.DoubleSide })); o.renderOrder = top ? 9 : 2; o.visible = false; scene.add(o); return o }, down = g => g.rotateX(-Math.PI / 2), ringG = (a, b) => new THREE.RingGeometry(a, b, 56);
  const under = soft(down(new THREE.CircleGeometry(1, 36)), 0x0b1c38, .45), edge = soft(down(ringG(.66, 1.12)), INK, .9), land = soft(down(ringG(.74, 1.02)), 0xffd23f, 1), aimE = soft(ringG(.83, 1.09), INK, .85, true), aimR = soft(ringG(.87, 1.04), 0xffffff, 1, true), goal = soft(ringG(.8, 1), 0xffffff, .85, true), feet = soft(down(ringG(.8, 1)), 0xffffff, .95); under.visible = true;
  const trail = Array.from({ length: 13 }, (_, i) => soft(new THREE.SphereGeometry(R * (.95 - i * .055), 12, 10), 0xffc23a, .45 * (1 - i / 13))), past = [];
  const starG = (() => { const s = new THREE.Shape(); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, r = i % 2 ? .52 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) } return new THREE.ShapeGeometry(s) })(), stars = Array.from({ length: 4 }, () => { const o = soft(starG, 0xffffff, 1, true); o.userData.t = 9; return o }), ripples = Array.from({ length: 6 }, () => { const o = soft(down(ringG(.8, 1)), 0xffffff, 1); o.userData.t = 9; return o }); let starN = 0, ripN = 0;
  const burst = (at, big) => { const o = stars[starN++ % 4]; o.position.copy(at); o.material.color.set(big ? 0xffd23f : 0xffffff); Object.assign(o.userData, { t: 0, big: big ? 2.6 : 1.25, turn: rnd(6) }) }, ripple = at => { const o = ripples[ripN++ % 6]; o.position.set(at.x, over(at.x, at.z) ? TY + .03 : .04, at.z); o.userData.t = 0 };
  const N = 220, bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.3, .2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), N), dummy = new THREE.Object3D(), fall = Array.from({ length: N }, (_, i) => { bits.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length][0])); return [rnd(-12, 12), rnd(9, 24), rnd(-11, 11), rnd(3, 5.5), rnd(6)] }); bits.frustumCulled = false; bits.visible = false; scene.add(bits);

  // ---------- the state of play ----------
  const need = ctx.test ? 2 : 7, cap = ctx.test ? 2 : 10, pts = [0, 0], tally = new Map(players.map(p => [p, { won: 0, best: 0, smash: 0, bad: 0, shots: 0 }])), add = (m, k, n = 1) => { const o = tally.get(m?.p); if (o) o[k] += n };
  let clock = 0, st = 'serve', until = 0, serving = Math.random() < .5 || !real(1) ? 0 : 1, f = null, free = null, rally = 0, longest = 0, champ = -1, ended = false, swapped = false, last = [null, null], took = new Set(), kick = 0, squash = 0, hurried = false, close = 0;
  let end = 0, turnA = 0; const facing = () => end ? -1 : 1, near = m => (m.t === 0) === (Math.cos(turnA) > 0);   // facing: 1 when screen right is +x
  const vel = V(), server = () => line2[serving][0], tell = (m, o) => { if (!m.p.bot) padSet(m.p, o) };
  function score(t) { rows.forEach((r, i) => { r.b.textContent = pts[i]; r.d.classList.toggle('serves', i === serving && champ < 0); r.d.classList.toggle('up', i === t) }) }
  // what every phone says while nobody has to swing
  function idle(m) { const i = line2[m.t].indexOf(m); tell(m, i ? { now: 'wait', title: i === 1 ? 'You are next' : 'Wait for your turn' } : { now: 'ready', title: 'Get ready' }) }
  function rotate(m) { const l = line2[m.t]; if (l[0] !== m || l.length < 2) return; l.push(l.shift()); m.wait = l[0].x < 0 ? 1 : -1 }
  const home = m => { const l = line2[m.t], i = l.indexOf(m), s = -dir(m.t); if (champ === m.t) return [(i - (l.length - 1) / 2) * 3.4, s * (HL + 2)]; if (!i) return st === 'serve' && m === server() ? [dir(m.t) * .9, s * (HL + 1.75)] : [0, s * (HL + 2)]; const k = l.slice(1, i).filter(o => o.wait === m.wait).length; return [m.wait * (8.4 + k * .9), s * (HL + .4 - k * 3)] };
  function setup() {
    f = free = null; rally = 0; took.clear(); last = [null, null]; st = 'serve'; for (const m of men.values()) { m.sw = null; m.whiff = 0; m.toss = 0 }
    const s = server(); until = clock + (auto(s) ? 1.5 : SERVE_TIME); for (const m of men.values()) m === s ? tell(m, { now: 'serve', title: 'Swing to serve' }) : idle(m); if (!auto(s)) ctx.buzz(s.p, 60); score();
  }
  // a hop from a to b in T seconds; h: how high it curves above the straight line, always enough to clear the net
  function hop(a, b, T, h, t0, low) { if (a.z * b.z < 0 && !low) { const u = a.z / (a.z - b.z), want = TY + NH + R + .22; h = Math.max(h, (want - lerp(a.y, b.y, u)) / (4 * u * (1 - u))) } return { a: a.clone(), b: b.clone(), T, h, t0 } }
  function at(f, now, out) { const s = f.segs[f.i]; let t = now - s.t0; if (f.i === f.segs.length - 1 && f.to && now > f.meet) t = s.T + (now - f.meet) * .5; const u = t / s.T; return out.set(lerp(s.a.x, s.b.x, u), 0, lerp(s.a.z, s.b.z, u)).setY(lerp(s.a.y, s.b.y, u) + 4 * s.h * u * (1 - u)) }   // past the player the ball hangs a little, so a late swing can still save it
  // how long before and after the ball arrives a swing still counts
  const room = m => { const behind = clamp(pts[1 - m.t] - pts[m.t], 0, 4); return ((m.p.kid ? .46 * Math.max(.72, 1.05 - rally * .015) : .31 * Math.max(.28, 1.05 - rally * .028)) + behind * .02) * (f?.kind === 'smash' ? .88 : 1) * (m.p.kid ? 1 : .82 ** m.whiff) };
  function shoot(m, from, aim, kind, power, fault, serve) {
    const d = dir(m.t); rally++; took.add(m.p); last[m.t] = m; add(m, 'shots'); longest = Math.max(longest, rally); for (const p of took) { const o = tally.get(p); if (o) o.best = Math.max(o.best, rally) }
    const pace = Math.max(.5, 1.06 - rally * .02), a = from.clone(), y = TY + R; let bx = clamp(aim, -1, 1) * (HW - 1.15), bz = d * (kind === 'smash' ? 5.7 : kind === 'drop' ? 2.5 : lerp(4.1, 5.6, power)), T1 = (kind === 'smash' ? .44 : kind === 'drop' ? .86 : lerp(.8, .64, power)) * pace, T2 = (kind === 'smash' ? .36 : kind === 'drop' ? .62 : .5) * pace, segs = [], t0 = clock;
    sfx.bat(power, Math.min(rally, 24)); burst(from, kind === 'smash'); squash = 1; if (!m.p.bot) ctx.buzz(m.p, kind === 'smash' ? 110 : 45);
    if (kind === 'smash') { sfx.smash(); kick = 1; joy.up.value = Math.max(joy.up.value, .35); add(m, 'smash'); pop('Smash!', 'smash', from) }
    f = { by: m, to: null, kind, fault, i: 0, hit: 0, meet: 0 };
    if (fault === 'net') segs.push(hop(a, V(lerp(a.x, bx, .5), TY + NH * .55, -d * (R + .1)), T1 * .6, .3, t0, true));
    else if (fault === 'out') { const side = Math.abs(aim) > .75 && Math.random() < .6; segs.push(hop(a, side ? V(Math.sign(aim) * (HW + 1.7), R, d * rnd(3, 6)) : V(bx, R, d * (HL + 1.6)), T1 * 1.35, 1.4, t0)) }
    else {
      if (serve) { const own = V(lerp(a.x, bx, .3), y, -d * 3.9); segs.push(hop(a, own, .36, .25, t0)); t0 += .36; segs.push(hop(own, V(bx, y, bz), .62, 1, t0)); t0 += .62; T2 = .5 } else { segs.push(hop(a, V(bx, y, bz), T1, kind === 'drop' ? 1.9 : kind === 'smash' ? .1 : .75, t0)); t0 += T1 }
      const b = segs.at(-1).b, prev = segs.at(-1).a, cz = d * (kind === 'drop' ? HL - .7 : HL + .55), c = V(clamp(b.x + (b.x - prev.x) / (b.z - prev.z) * (cz - b.z) * .8, -HW - .6, HW + .6), TY + (kind === 'smash' ? 1.35 : 1.05), cz); segs.push(hop(b, c, T2, kind === 'drop' ? 1.1 : .55, t0)); f.meet = t0 + T2; f.c = c;
      const h = f.to = line2[1 - m.t][0]; h.whiff = 0; h.tried = -9; const e = dir(h.t), left = (c.x - h.x) * e; h.kind = left > .35 ? 'hand' : 'fore'; h.tx = c.x - (h.kind === 'hand' ? .95 : -1.1) * BIG * e; h.tz = -e * Math.max(HL + 1.25, Math.abs(cz) + .6 * BIG); f.wide = clamp(Math.abs(h.tx - h.x) / 8, 0, 1);
      if (auto(h)) think(h); else { tell(h, { now: 'yours', title: 'Your ball', ms: Math.round((f.meet - clock) * 1000) }); ctx.buzz(h.p, 15, true) }
    }
    f.segs = segs; f.at = clock; if (!f.fault) st = 'rally'; else st = 'fly'; rotate(m); if (line2[m.t].length > 1 && !m.p.bot) after(.75, () => idle(m)); if (line2[m.t][0] !== m) idle(line2[m.t][0]);
    count.textContent = `Rally ${rally}`; count.classList.toggle('on', rally > 3); count.classList.toggle('hot', rally > 9); if (rally > 3) count.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], 220); if (rally === 10) { say('What a rally!', '', 1.1); snd.clap(.7); joy.up.value = .4 }
  }
  const later = []; function after(s, g) { later.push([clock + s, g]) }   // timers that follow the game's own clock, so they end with it
  // a computer player, or one who takes over for somebody who left: good enough for a rally, never perfect, and kinder when it is ahead
  function think(h) { h.left = false; const lead = pts[h.t] - pts[1 - h.t], miss = clamp(.045 + rally * .014 + (f.kind === 'smash' ? .17 : f.kind === 'drop' ? .06 : 0) + f.wide * .1 + lead * .035 + (teams[1 - h.t].some(p => p.kid) ? .07 : 0), .03, .6); h.miss = Math.random() < miss; h.plan = f.meet + (h.miss ? rnd(.1, .2) : rnd(-.13, .1)); const r = Math.random(); h.pow = r < .13 ? .8 : r < .23 ? .1 : rnd(.35, .55); h.aimed = rnd(-.95, .95) }
  function swing(m, power, sx = 0) {
    if (champ >= 0 || !Number.isFinite(power)) return;
    if (st === 'serve') { if (m === server() && !m.toss) { if (Math.abs(turnA - (end ? Math.PI : 0)) > .2) return; m.toss = clock; m.kind = 'fore'; m.pow = clamp(power, .3, .7); m.aim = sx ? sx * facing() * .9 : rnd(-.6, .6); m.sw = { t: clock + .62, kind: 'fore' }; m.c = null; tell(m, { now: 'ready', title: 'Good serve' }); return } }
    if (st !== 'rally' || !f || f.to !== m || f.hit) { if (!m.sw && !m.toss) { m.sw = { t: clock + .1, kind: 'fore', air: true }; noise(.16, .07, 'bandpass', 600, 1500, 1.2, 0, .06) } return }
    if (clock - m.tried < .3) return; m.tried = clock; const w = room(m), e = clock - f.meet - .04, n = e < 0 ? e / (w * 1.3) : e / w;
    if (n < -1) { m.whiff++; m.sw = { t: clock + .1, kind: m.kind, air: true }; snd.whoosh(); tell(m, { now: 'yours', title: 'Too early!' }); return } if (n > 1) return;
    const off = Math.abs(n), smash = power > .6 && off < .36, drop = power < .22, kind = smash ? 'smash' : drop ? 'drop' : 'drive'; let fault = '';
    if (!m.p.kid && !auto(m) && (off > .88 && Math.random() < .5 || power > .6 && off > .68 && Math.random() < .45)) fault = n < 0 ? 'out' : 'net';
    // early swings pull the ball across the body, late ones push it the other way; swipes aim where they point on the TV
    const pull = (m.kind === 'hand' ? -1 : 1) * dir(m.t) * -n * (off < .2 ? .3 : 1); m.aim = clamp(auto(m) ? m.aimed ?? 0 : sx ? sx * facing() * .92 + pull * .25 : pull * 1.1 + rnd(-.22, .22), -1, 1);
    f.hit = Math.max(clock + .02, f.meet); m.sw = { t: f.hit, kind: m.kind, smash }; m.shot = { kind, power, fault }; m.good = off < .28 ? 'Perfect!' : n < -.55 ? 'A bit early' : n > .55 ? 'A bit late' : 'Good hit';
    tell(m, { now: 'hit', title: smash ? 'Smash!' : drop ? 'Drop shot!' : m.good });
  }
  function point(t, why) {
    if (st === 'done' || champ >= 0) return; st = 'done'; pointTeam = t; pts[t]++; const by = last[t]; add(by, 'won'); until = clock + (ctx.test ? 1.3 : 2.1) + (rally > 9 ? .5 : 0); count.classList.remove('on'); for (const m of men.values()) m.toss = 0;
    const a = pts[t], b = pts[1 - t], won = a >= cap || a >= need && (ctx.test || a - b >= 2); for (const m of men.values()) { tell(m, { now: m.t === t ? 'won' : 'lost', title: m.t === t ? 'Your point!' : 'Their point' }); if (m.t === t && !m.p.bot) ctx.buzz(m.p, 90) }
    serving = Math.floor((a + b) / 2) % 2 === 0 ? first : 1 - first; score(t); snd.clap(clamp(.35 + rally * .07, .35, 1.2));
    if (won) { champ = t; note.style.top = '62%'; score(t); until = clock + (ctx.test ? 2 : 4.2); say(`${nameOf(t)} ${teams[t].length === 2 ? 'win' : 'wins'}!`, `${a} to ${b}`, 9); bits.visible = true; snd.win(); snd.clap(1.5); for (const m of men.values()) { tell(m, { now: m.t === t ? 'won' : 'lost', title: m.t === t ? 'You win!' : 'Good game!' }); if (m.t === t && !m.p.bot) ctx.buzz(m.p, [90, 60, 90, 60, 250]) } return }
    snd.good(); const next = (x, y) => x + 1 >= cap || x + 1 >= need && (ctx.test || x + 1 - y >= 2), mp = next(a, b) ? t : next(b, a) ? 1 - t : -1; say(why, mp >= 0 ? `Match point for ${nameOf(mp)}` : `Point for ${nameOf(t)}`, ctx.test ? 1.2 : 1.9); if (mp >= 0 && !hurried) { hurried = true; ctx.hurry?.() }
  }
  const first = serving;
  function finish() { if (ended) return; ended = true; const l = t => teams[t].filter(p => !p.bot), win = l(champ), lose = l(1 - champ), k = f => p => tally.get(p)[f]; ctx.end(win.length ? [win, ...lose.length ? [lose] : []] : [[], lose], { title: win.length ? '' : 'The computer wins', note: `${pts[champ]} to ${pts[1 - champ]}. The longest rally was ${longest} ${longest === 1 ? 'shot' : 'shots'}.`, cols: [['Points won', k('won')], ['Best rally', k('best')], ['Smashes', k('smash')], ['Mistakes', k('bad'), { low: true }]] }) }
  let shake = 0, pointTeam = -1; const letGo = s => { free = { v: vel.clone().multiplyScalar(s) }; f.i = 99 };

  function sim(dt) {
    clock += dt; for (let i = later.length; i--;) if (later[i][0] <= clock) later.splice(i, 1)[0][1](); if (noteUntil && clock > noteUntil) { noteUntil = 0; note.replaceChildren() }
    if (st === 'done' && clock > until) { if (champ >= 0) return finish(); if (!swapped && real(0) && real(1) && Math.max(...pts) >= Math.ceil(need / 2)) { swapped = true; end = 1 - end; say('Switch sides!', '', 1.6); snd.whoosh() } setup() }
    if (champ >= 0 && clock > until - (ctx.test ? 1.6 : 3.4)) end = champ ? 0 : 1; turnA += clamp((end ? Math.PI : 0) - turnA, -dt * 2.3, dt * 2.3); close = lerp(close, champ >= 0 ? 1 : 0, Math.min(1, dt * 1.6));   // at the end the picture goes to the winners' faces
    if (st === 'serve') {
      const s = server(), g = s.a.root; if (!s.toss && clock > until) swing(s, .45);
      if (!s.toss) ball.position.copy(g.localToWorld(V(.42, 1.32, .72))); else { const u = clamp((clock - s.toss) / .62, 0, 1), c = s.c ||= V(s.x + 1.0 * BIG * -dir(s.t), TY + 1.05, -dir(s.t) * (HL + .75)), p = g.localToWorld(V(.42, 1.32, .72)); ball.position.lerpVectors(p, c, u); ball.position.y += Math.sin(u * Math.PI) * 1.9; if (u >= 1) { s.toss = 0; shoot(s, c, s.aim, 'drive', s.pow, '', true) } }
    } else if (f && !free) {
      const h = f.to, p0 = ball.position.clone(); if (h && st === 'rally' && !f.hit) { if (!h.plan && auto(h) && h.left) think(h); if (h.plan && clock > h.plan) { h.plan = 0; if (h.miss) h.sw = { t: clock + .06, kind: h.kind, air: true }; else swing(h, h.pow) } }
      if (st === 'rally' && f.hit && clock >= f.hit) { const s = h.shot, from = ball.position.clone(); h.plan = 0; if (s.kind !== 'smash' && !h.p.bot) pop(s.kind === 'drop' ? 'Drop shot!' : h.good, h.good === 'Perfect!' ? 'great' : '', from); if (s.fault) add(h, 'bad'); shoot(h, from, h.aim, s.kind, s.power, s.fault); return }
      let s = f.segs[f.i]; if (clock >= s.t0 + s.T && f.i < f.segs.length - 1) { f.i++; sfx.table(); ripple(s.b); squash = .8 } s = f.segs[f.i]; at(f, clock, ball.position); if (dt) vel.copy(ball.position).sub(p0).divideScalar(dt);
      if (f.fault && clock >= s.t0 + s.T) { ball.position.copy(s.b); if (f.fault === 'net') { sfx.net(); vel.set(vel.x * .1, .6, -vel.z * .09); letGo(1); shake = 1; point(1 - f.by.t, 'Into the net') } else { sfx.floor(); ripple(s.b); vel.y = Math.abs(vel.y) * .6; letGo(1); point(1 - f.by.t, 'Out!') } }
      else if (h && !f.hit && clock > f.meet + Math.max(.2, room(h)) + .07) { add(h, 'bad'); letGo(1.6); h.plan = 0; rotate(h); point(f.by.t, f.kind === 'smash' ? 'What a smash!' : rally === 1 ? 'Ace!' : h.whiff ? 'Too early!' : 'Missed it!') }
    }
    if (free) { const p = ball.position, q = free.v, y0 = p.y; q.y -= 24 * dt; p.addScaledVector(q, dt); const floor = over(p.x, p.z) && y0 >= TY + R - .05 ? TY + R : R; if (p.y < floor) { p.y = floor; if (q.y < -1.2) { floor > 1 ? sfx.table() : sfx.floor(); ripple(p) } q.y = Math.abs(q.y) > 1 ? -q.y * .62 : 0; q.x *= .8; q.z *= .8 } if (Math.abs(p.z) > 13.9) { p.z = Math.sign(p.z) * 13.9; q.z *= -.4 } if (Math.abs(p.x) > 12.9) { p.x = Math.sign(p.x) * 12.9; q.x *= -.4 } }
    for (const m of men.values()) {
      const mine = f?.to === m && st === 'rally'; if (!mine) [m.tx, m.tz] = home(m); const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz), want = mine ? clamp(d / Math.max(.1, f.meet - clock - .14), 2, 17) : Math.min(line2[m.t][0] === m ? 11 : 9, d * 4), s = d < .03 ? 0 : want, k = Math.min(1, dt * 13);
      m.vx += ((d ? dx / d * s : 0) - m.vx) * k; m.vz += ((d ? dz / d * s : 0) - m.vz) * k; m.x += m.vx * dt; m.z += m.vz * dt; const o = -dir(m.t), a = line2[m.t][0]; if (a !== m) { const g = Math.hypot(m.x - a.x, m.z - a.z); if (g < 2.4) m.z += o * (2.4 - g) * dt * 9 } if (Math.abs(m.x) < HW + 1.2) m.z = o * Math.max(HL + 1.1, m.z * o);
    }
  }
  const Y = V(), Z = V(), X = V(), basis = new THREE.Matrix4();
  function animate(m, dt) {
    const a = m.a, d = dir(m.t), party = champ >= 0 ? champ === m.t : st === 'done' && pointTeam === m.t, sad = champ >= 0 && champ !== m.t; m.cheer = lerp(m.cheer || 0, party ? 1 : 0, Math.min(1, dt * 7)); m.low = lerp(m.low || 0, sad ? 1 : 0, Math.min(1, dt * 4));
    const sp = Math.hypot(m.vx, m.vz) / BIG, fw = m.vz * d, sd = m.vx * d, bounce = Math.abs(Math.sin(clock * 8 + m.hop)), o = a.gait(dt, sp > .3 ? sp : 0, fw < -.5 && Math.abs(fw) > Math.abs(sd) ? -1 : 1, .1); a.root.position.set(m.x, m.cheer * bounce * .75 + (m.sw?.smash ? Math.max(0, .3 - Math.abs(clock - m.sw.t - .05)) * 2 : 0), m.z);
    m.hipTurn = lerp(m.hipTurn || 0, sp > 1.6 && Math.abs(sd) > Math.abs(fw) ? clamp(sd / (sp * BIG), -1, 1) : 0, Math.min(1, dt * 9)); if (m.hipTurn) for (const q of o.feet) { const x = q.x, z = q.z; q.x = x * Math.cos(m.hipTurn) + z * Math.sin(m.hipTurn); q.z = -x * Math.sin(m.hipTurn) + z * Math.cos(m.hipTurn) } o.feet[0].x += .06; o.feet[1].x -= .06; o.twist *= .5;
    const b = ball.position; o.head = clamp(Math.atan2((b.x - m.x) * d, Math.max(1, (b.z - m.z) * d)), -.8, .8) * (1 - m.cheer);
    const rest = [V(-.62, 1.2, .5), V(-.05, 1, .3), V(.1, -.1, 1)]; let [hand, way, face] = rest, off = V(.55, 1.12, .5); const S = SWINGS[m.sw?.kind || m.kind], mine = f?.to === m && st === 'rally' && !m.sw, mix = (q, t) => { hand = mixV(hand, q[0], t); way = mixV(way, q[1], t); face = mixV(face, q[2], t) };
    if (mine) { const u = smooth(clamp((.62 - f.meet + clock) / .35, 0, 1)); mix(S.back, u); o.twist += S.twist[0] * u }
    if (m.sw) {
      const t = clock - m.sw.t, pre = smooth(clamp((t + .5) / .3, 0, 1)); mix(S.back, pre); o.twist += S.twist[0] * pre;
      // the bat meets the ball exactly where the ball is, whatever the player had to do to get there
      if (!m.hitAt || t < 0) { const w = S.way.clone().normalize(), c = m.toss ? m.c : f?.to === m && !m.sw.air ? clock > f.meet ? ball.position : f.c : null; m.hitAt = c ? V((c.x - m.x) * d / BIG, (c.y) / BIG, (c.z - m.z) * d / BIG).sub(w.clone().multiplyScalar(BLADE)) : V(m.sw.kind === 'hand' ? .4 : -.55, 1.3, .7); m.hitAt.clamp(V(-1.5, .7, .1), V(1.5, 1.9, 1.5)) }
      const hit = [m.hitAt, S.way, V(0, -.05, 1)], thru = S.thru; if (t > -.11) { if (t < 0) { const u = (t + .11) / .11; mix(hit, u * u); o.twist = lerp(o.twist, S.twist[1], u) } else { const u = smooth(clamp(t / .2, 0, 1)); [hand, way, face] = hit.map(q => q.clone()); mix(thru, u); hand.z += Math.sin(u * Math.PI) * .25; o.twist = lerp(S.twist[1], S.twist[2], u); const r = smooth(clamp((t - .26) / .26, 0, 1)); mix(rest, r); o.twist *= 1 - r } }
      if (t > .55) { m.sw = null; m.hitAt = null }
    }
    if (st === 'serve' && m === server()) off = m.toss ? V(.42, 1.32 + Math.sin(clamp((clock - m.toss) / .3, 0, 1) * Math.PI) * .4, .6) : V(.42, 1.14, .68);
    if (m.cheer > .02) { hand.lerp(V(-.72, 1.95 + bounce * .12, .15), m.cheer); way.lerp(V(-.25, 1, .1), m.cheer); off.lerp(V(.72, 1.95 + bounce * .12, .15), m.cheer); o.side = Math.sin(clock * 4 + m.hop) * .1 * m.cheer; o.twist *= 1 - m.cheer } if (m.low > .02) { hand.lerp(V(-.6, .7, .3), m.low); off.lerp(V(.6, .6, .3), m.low); o.nod = m.low * .8; o.drop += m.low * .12 }
    o.hands = [off, hand]; a.pose(o); Y.copy(way).normalize(); Z.copy(face).addScaledVector(Y, -face.dot(Y)).normalize(); X.crossVectors(Y, Z); a.hand.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
  }
  function look(dt) {
    const a = innerWidth / innerHeight, k = Math.max(1, 1.6 / a), c = Math.cos(turnA), s = Math.sin(turnA); kick = Math.max(0, kick - dt * 3.2); camera.aspect = a; light.position.set(-7 * c, 23, 12 * c); const jig = kick * kick * .35, dist = 18.6 * k;
    const z = smooth(close), out = lerp(dist, (champ >= 0 && teams[champ].length > 2 ? 5 : 2.4) * k, z), aim = lerp(.9, -HL - 2, z);
    camera.position.set(s * out + Math.sin(clock * 61) * jig, lerp(16.6 * k, 6.6, z), c * out + Math.sin(clock * 47) * jig); camera.lookAt(s * aim, lerp(.6, 1.9, z), c * aim); camera.fov = 44 - kick * 1.6; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); ends[0].visible = camera.position.z < 6; ends[1].visible = camera.position.z > -6;
  }
  function draw(dt) {
    look(dt); joy.t.value += dt; joy.up.value = lerp(joy.up.value, champ >= 0 ? .7 : st === 'done' ? .45 : 0, Math.min(1, dt * (st === 'done' ? 9 : 2)));
    const b = ball.position, top = over(b.x, b.z) && b.y > TY ? TY : 0, up = b.y - top; under.position.set(b.x, top + .035, b.z); under.scale.setScalar(R * (1.15 + clamp(up, 0, 5) * .16)); under.material.opacity = .5 - clamp(up, 0, 5) * .06;
    const flying = f && st !== 'serve'; if (flying) { past.unshift(b.clone()); past.length = Math.min(past.length, 28) } else past.length = 0; const hot = f?.kind === 'smash'; trail.forEach((o, i) => { const p = past[(i + 1) * 2 - 1]; o.visible = !!p && !free; if (p) o.position.copy(p); o.material.color.set(hot ? 0xff3d6a : 0xffc23a) });
    squash = Math.max(0, squash - dt * 7); const sq = 1 + squash * .3; ball.scale.set(sq, 1 / sq, sq);
    // where it will bounce
    const s = f && !free && st === 'rally' && f.segs[f.i], next = s && f.i === f.segs.length - 2 ? s : null, u = next ? clamp((clock - s.t0) / s.T, 0, 1) : 0; land.visible = edge.visible = !!next; if (next) for (const [o, y] of [[edge, .02], [land, .026]]) { o.position.set(next.b.x, TY + y, next.b.z); o.scale.setScalar(lerp(1.25, .62, u)) }
    // when to swing
    const to = st === 'rally' && f?.to && !f.hit ? f.to : null, mine = to && !auto(to) ? to : null, left = mine ? f.meet - clock : 0, sv = st === 'serve' && !server().toss && !auto(server()) ? server() : null; aimR.visible = aimE.visible = goal.visible = !!mine; feet.visible = !!(mine || sv);
    if (mine) { const r = R * 1.35 + clamp(left, 0, 1.3) * 2.6; for (const o of [aimR, aimE, goal]) { o.position.copy(f.c); o.quaternion.copy(camera.quaternion) } aimR.scale.setScalar(r); aimE.scale.setScalar(r); goal.scale.setScalar(R * 1.5); aimR.material.color.set(left < .17 ? '#ffe14a' : mine.p.color) } const w = mine || sv; if (w) { feet.position.set(w.x, .045, w.z); feet.scale.setScalar(1.5 + Math.sin(clock * 7) * .08); feet.material.color.set(w.p.color) }
    for (const o of stars) { const q = o.userData; q.t += dt; const k = q.t / .2; o.visible = k < 1; if (k < 1) { o.quaternion.copy(camera.quaternion); o.rotateZ(q.turn); o.scale.setScalar(q.big * (.4 + smooth(k) * .7)); o.material.opacity = 1 - k * k } } for (const o of ripples) { const k = (o.userData.t += dt) / .35; o.visible = k < 1; o.scale.setScalar(.4 + k * 1.1); o.material.opacity = .9 * (1 - k) }
    shake = Math.max(0, shake - dt * 2.5); tape.position.z = Math.sin(clock * 40) * .09 * shake;
    { const g = ump.gait(dt, 0), t = st === 'done' ? pointTeam : -1; g.feet = [{ x: .16, y: .1, z: .35 }, { x: -.16, y: .1, z: .35 }]; g.drop = .35; g.head = clamp(-b.z * .07, -.7, .7); g.hands = [t === 1 ? V(.75, 1.75, .2) : V(.45, .85, .35), t === 0 ? V(-.75, 1.75, .2) : V(-.45, .85, .35)]; ump.pose(g) }
    if (bits.visible) { fall.forEach((q, i) => { q[1] -= dt * q[3]; if (q[1] < .05) q[1] = rnd(12, 20); dummy.position.set(q[0] + Math.sin(clock * 2 + q[4]) * .5, q[1], q[2]); dummy.rotation.set(clock * 3 + q[4], clock * 2 + q[4], 0); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix) }); bits.instanceMatrix.needsUpdate = true }
    W.render();
    for (const [m, [t, c]] of tags) { const n = near(m), i = line2[m.t].indexOf(m); t.classList.toggle('idle', i > 0); n ? place(t, m.x, 0, m.z - dir(m.t) * .5) : place(t, m.x, 1.95 * BIG + m.cheer * .7, m.z); const now = m === mine && left < .2, text = m === mine ? now ? 'Swing!' : 'Your ball' : m === sv ? 'Swing to serve' : ''; if (text) t.style.top = `max(6.4rem, ${t.style.top})`; if (c.textContent !== text) c.textContent = text; c.classList.toggle('now', now) }
  }
  for (const m of men.values()) if (!m.p.bot) pad(m.p, 'custom', { pad: 'pingpong', now: 'ready', title: 'Get ready' }); setup(); for (const m of men.values()) { [m.tx, m.tz] = home(m); m.x = m.tx; m.z = m.tz }
  return {
    scene, camera, men, sim, swing: (p, w, x) => swing(men.get(p), w, x), get state() { return { st, clock, pts, rally, champ, end, server: server().p.id, to: f?.to?.p.id, left: f?.to ? f.meet - clock : null, hit: f?.hit, longest, tally: [...tally.values()] } },
    frame(dt) { if (ended) return; W.pace(dt); const n = Math.ceil(dt / .017); for (let i = 0; i < n && !ended; i++) sim(dt / n); for (const m of men.values()) animate(m, dt); draw(dt) },
    input(p, d) { const m = men.get(p); if (m && d?.k === 'swing') swing(m, clamp(+d.p || 0, 0, 1), clamp(+d.x || 0, -1, 1)) },
    left(p) { const m = men.get(p); if (m) { m.left = true; if (st === 'serve' && m === server()) until = Math.min(until, clock + 1.2) } },
    back(p) { const m = men.get(p); if (m) { m.left = false; if (f?.to !== m) m.plan = 0; st === 'serve' && m === server() ? tell(m, { now: 'serve', title: 'Swing to serve' }) : idle(m) } },
    dispose() { ended = true; later.length = 0; W.dispose() },
  };
}
