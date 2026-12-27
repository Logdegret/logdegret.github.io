// Tennis: the players run by themselves, you time the swing. Two teams; with more than four people, each team swaps in after a point.
// Everybody shares one high view of the whole court. The teams change ends after each game, so nobody is always on the far side.
import { THREE, V, world, sun, mesh, outline, clamp, lerp, rnd, Athlete } from '../kit.js';
import { COLORS } from '../inky.js';
const G = 9.8, BASE = 11.885, X = 1.42, SIDE = 4.115 * X, WIDE = 5.485 * X, SERVE = 6.4, POST = 6.4 * X, R = .034, CALL = ['0', '15', '30', '40'], BIG = 1.5, BALL = .2;   // X: the court is wider than a real one, so it fills a TV. BIG: how much larger than life the players are; BALL: how large the ball looks
const smooth = t => t * t * (3 - 2 * t), mixV = (a, b, t) => a.clone().lerp(b, t);
// the racket hand and the way the racket points, in the player's own space (+z to the net, +x their left): back, hit, through
const SWINGS = {
  fore: { back: [V(-.62, 1.12, -.3), V(-.45, .75, -.75)], hit: [V(-.62, 1, .42), V(-1, .02, .25)], thru: [V(.22, 1.5, .34), V(.55, .55, -.45)], twist: [-.95, .1, .7] },
  hand: { back: [V(.42, 1.05, -.12), V(.6, .7, -.6)], hit: [V(.36, 1, .46), V(1, .02, .3)], thru: [V(-.5, 1.5, .3), V(-.55, .6, -.35)], twist: [1, .1, -.6] },
  over: { back: [V(-.4, 1.62, -.16), V(-.1, -.35, -.95)], hit: [V(-.26, 2.02, .22), V(-.05, 1, .12)], thru: [V(.26, .82, .46), V(.35, -.7, .35)], twist: [-.7, .1, .5] },
};
export function racket(color = 0x1b1d22, thick = 1) {
  const g = new THREE.Group(), fr = new THREE.MeshPhysicalMaterial({ color, roughness: .3, clearcoat: 1 }), hoop = mesh(new THREE.TorusGeometry(.125, .009 * thick, 10, 48), fr, 0, .52, 0); hoop.scale.set(1, 1.28, 1);
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.strokeStyle = '#f1f0e4'; x.lineWidth = 2.4; for (let i = 6; i < 256; i += 14) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.moveTo(0, i); x.lineTo(256, i); x.stroke() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const st = new THREE.Mesh(new THREE.CircleGeometry(.123, 32), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, roughness: .5 })); st.position.y = .52; st.scale.y = 1.28;
  const rod = (x0, y0, x1, y1, r, m) => { const d = Math.hypot(x1 - x0, y1 - y0), o = mesh(new THREE.CylinderGeometry(r, r, d, 10), m, (x0 + x1) / 2, (y0 + y1) / 2, 0); o.rotation.z = -Math.atan2(x1 - x0, y1 - y0); return o };
  g.add(hoop, st, rod(0, .19, -.06, .385, .008 * thick, fr), rod(0, .19, .06, .385, .008 * thick, fr), rod(0, -.08, 0, .2, .0165 * Math.sqrt(thick), new THREE.MeshStandardMaterial({ color: 0x26221f, roughness: .95 }))); return g;
}
export function tennisBall(r = R) {   // felt, with the curved white seam
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#cfe03a'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,190' : '120,135,10'},.16)`; g.fillRect(Math.random() * 256, Math.random() * 128, 2, 1) } g.strokeStyle = '#f7f6ea'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 256; i += 2) g.lineTo(i, 64 + Math.sin(i / 256 * Math.PI * 4) * 34); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ map: t, roughness: .95 }));
}
// ---------- the stadium ----------
const paint = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t };
// soft dents, as if everything were pressed out of modelling clay
const dents = () => paint(512, 512, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = rnd(w), y = rnd(h), r = rnd(14, 60), v = i % 2 ? 255 : 0; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${v},${v},${v},.16)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2) } }
}, false);
const floor = base => paint(1024, 1024, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { const x = rnd(w), y = rnd(h), s = rnd(18, 70), a = rnd(3); g.fillStyle = i % 2 ? '#ffffff14' : '#4a3a5212'; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.beginPath(); g.ellipse(x + dx, y + dy, s, s * .55, a, 0, 7); g.fill() } } });
const joined = (list) => { const pos = [], nor = [], col = [], c = new THREE.Color(); for (const [g, color] of list) { const q = g.toNonIndexed(); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); c.set(color); for (let i = 0; i < q.attributes.position.count; i++) col.push(c.r, c.g, c.b) } const o = new THREE.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]]) o.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); return o };
function stadium(scene, bump) {
  const joy = { t: { value: 0 }, up: { value: 0 } }, mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, bumpMap: bump, bumpScale: 2, ...o });
  const green = mat(0x1c7a52), bench = mat(0xf3ead9), wallM = mat(0x3b3fc4), gold = mat(0xffc02e), cube = new THREE.BoxGeometry(1, 1, 1);
  // spectators: small Inkys that hop when there is something to cheer about
  const hop = m => { m.onBeforeCompile = s => { s.uniforms.uT = joy.t; s.uniforms.uUp = joy.up; s.vertexShader = 'uniform float uT, uUp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float hp = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7; transformed.y += abs(sin(uT * (6. + sin(hp * 5.)) + hp)) * uUp + sin(uT * 1.6 + hp) * .025;`) }; m.customProgramCacheKey = () => 'tennis-hop'; return m };
  const skin = hop(new THREE.MeshStandardMaterial({ roughness: .75 })), faceM = hop(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }));
  const body = new THREE.LatheGeometry(new THREE.CatmullRomCurve3([[.001, 0], [.36, .02], [.35, .16], [.45, .42], [.43, .68], [.27, .88], [.001, .95]].map(p => V(p[0], p[1], 0))).getPoints(11).map(p => new THREE.Vector2(Math.max(.001, p.x), p.y)), 16);
  const ball = (x, y, z, sx, sy, sz) => new THREE.SphereGeometry(1, 8, 6).scale(sx, sy, sz).translate(x, y, z), face = joined([1, -1].flatMap(s => [[ball(s * .17, .58, .39, .13, .16, .07), '#ffffff'], [ball(s * .14, .57, .45, .06, .085, .04), '#14202e']]));
  const tints = COLORS.map(c => new THREE.Color(c[0]).lerp(new THREE.Color('#e6c9b4'), .36)), ends = [];
  // where: the middle of the front row; turn: the way it faces; len: how long the rows are
  const stand = (x, z, turn, len, rows) => {
    const g = new THREE.Group(), risers = new THREE.InstancedMesh(cube, green, rows), tops = new THREE.InstancedMesh(cube, bench, rows), o = new THREE.Object3D(), seats = []; g.position.set(x, 0, z); g.rotation.y = turn;
    for (let i = 0; i < rows; i++) {
      const y = 1.35 + i * .78, d = -.65 - i * 1.3; o.rotation.set(0, 0, 0); o.position.set(0, y / 2, d); o.scale.set(len, y, 1.3); o.updateMatrix(); risers.setMatrixAt(i, o.matrix); o.position.set(0, y + .05, d + .12); o.scale.set(len, .16, .86); o.updateMatrix(); tops.setMatrixAt(i, o.matrix);
      const n = Math.floor(len / 1.12); for (let k = 0; k < n; k++) if (Math.random() > .07) seats.push([(k - (n - 1) / 2) * 1.12 + (i % 2 ? .28 : -.28) + rnd(-.1, .1), y + .12, d + .1]);
    }
    const many = new THREE.InstancedMesh(body, skin, seats.length), eyes = new THREE.InstancedMesh(face, faceM, seats.length); seats.forEach((s, i) => { o.position.set(...s); o.rotation.set(0, rnd(-.25, .25), 0); o.scale.setScalar(rnd(.88, 1.12)); o.updateMatrix(); many.setMatrixAt(i, o.matrix); eyes.setMatrixAt(i, o.matrix); many.setColorAt(i, tints[Math.random() * tints.length | 0]) });
    for (const m of [risers, tops, many, eyes]) { m.receiveShadow = m !== eyes; m.castShadow = false; m.computeBoundingSphere(); g.add(m) }
    const w = mesh(cube, wallM, 0, .7, .12); w.scale.set(len, 1.4, .24); const t = mesh(cube, gold, 0, 1.45, .12); t.scale.set(len, .2, .46); g.add(w, t); scene.add(g); return g;
  };
  stand(-13.2, 0, Math.PI / 2, 58, 9); stand(13.2, 0, -Math.PI / 2, 58, 9); ends.push(stand(0, 18.6, Math.PI, 26.2, 11), stand(0, -18.6, 0, 26.2, 11));
  return { joy, ends, mat };
}
export async function start(ctx) {
  const { ui, el, players, pad, padSet, snd } = ctx, W = world(ctx, { fov: 34, sharp: true }), { scene, camera } = W;
  sun(scene, V(-13, 34, 9), { span: 23, power: 3.1 }); await W.ready;
  const bump = dents(), { joy, ends, mat } = stadium(scene, bump), flat = (w, d, m, x, y, z) => { const o = mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x, y, z, false); scene.add(o); return o };
  const ground = (map, rx, ry) => { map.repeat.set(rx, ry); const b = bump.clone(); b.repeat.set(rx * 2, ry * 2); b.needsUpdate = true; return new THREE.MeshStandardMaterial({ map, bumpMap: b, bumpScale: 3, roughness: .92 }) };
  flat(26.4, 74, ground(floor('#a99fb0'), 2.6, 7.4), 0, 0, 0); flat(WIDE * 2, BASE * 2, ground(floor('#e2dad2'), 1.1, 2.4), 0, .008, 0);
  const ink = new THREE.MeshStandardMaterial({ color: 0x241a4a, roughness: .9 }), lineOf = (x, z, w, d) => flat(w, d, ink, x, .018, z);
  for (const s of [1, -1]) { lineOf(s * WIDE, 0, .15, BASE * 2 + .15); lineOf(s * SIDE, 0, .13, BASE * 2); lineOf(0, s * BASE, WIDE * 2 + .15, .17); lineOf(0, s * SERVE, SIDE * 2, .14); lineOf(0, s * (BASE - .3), .14, .5) } lineOf(0, 0, .14, SERVE * 2);
  // net: a thick white tape that sags in the middle, wide mesh that can be seen through, two chunky posts
  const nt = paint(64, 64, g => { g.strokeStyle = '#241a4a'; g.lineWidth = 7; g.strokeRect(0, 0, 64, 64) }); nt.repeat.set(62, 3.4);
  const netG = new THREE.PlaneGeometry(POST * 2, 1, 40, 1), tapeG = new THREE.BoxGeometry(POST * 2, .16, .09, 40, 1, 1), sag = x => .914 + .156 * (x / POST) ** 2; { const p = netG.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0 ? sag(p.getX(i)) : 0); const q = tapeG.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + sag(q.getX(i)) - .03) }
  const chalk = mat(0xfffaf0), strap = mesh(new THREE.BoxGeometry(.16, .9, .07), chalk, 0, .45, 0); scene.add(mesh(netG, new THREE.MeshStandardMaterial({ map: nt, transparent: true, opacity: .75, side: THREE.DoubleSide, forceSinglePass: true, roughness: .9 }), 0, 0, 0, false), mesh(tapeG, chalk), strap);
  for (const s of [1, -1]) { const pg = new THREE.CapsuleGeometry(.14, 1.1, 6, 16), post = mesh(pg, mat(0x3b3fc4), s * (POST + .1), .6, 0), kg = new THREE.SphereGeometry(.2, 20, 14); post.add(outline(pg, .02), mesh(kg, mat(0xffc02e), 0, .74, 0)); scene.add(post) }
  // the umpire on a high chair under a parasol, and two helpers with spare balls
  const extra = async (color, x, y, z, turn, size, pose) => { const a = await Athlete.make('m', color); a.root.position.set(x, y, z); a.root.rotation.y = turn; a.root.scale.setScalar(size); a.pose(pose); const m = a.model.children[0].material; m.emissive.set(color); m.emissiveIntensity = .22; scene.add(a.root); return a }, still = (h1, h2, o = {}) => ({ feet: [{ x: .13, y: 0, z: .03 }, { x: -.13, y: 0, z: .03 }], hands: [h1, h2], ...o });
  { const wood = mat(0xc98645), g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = mesh(geo, m, x, y, z); o.add(outline(geo, .02)); g.add(o); return o }; g.position.set(-11, 0, 0); for (const x of [-.6, .6]) for (const z of [-.6, .6]) add(new THREE.CylinderGeometry(.09, .12, 2.3, 10), wood, x, 1.15, z); add(new THREE.BoxGeometry(1.7, .2, 1.7), wood, 0, 2.35, 0); add(new THREE.CylinderGeometry(.06, .06, 3.2, 10), wood, -.75, 3.9, 0); add(new THREE.ConeGeometry(1.7, .8, 10), mat(0xff4d3d), -.35, 5.4, 0); scene.add(g) }
  const crew = [await extra('#ffcf96', -10.9, 2.2, 0, Math.PI / 2, 1.05, still(V(.42, .75, .3), V(-.42, .75, .3)))]; for (const s of [1, -1]) { crew.push(await extra('#ffcf96', s * 11.4, 0, s * -8.5, -s * Math.PI / 2, 1, still(V(.2, .95, .55), V(-.2, .95, .55)))); const b = tennisBall(.26); b.position.set(s * 11.4 - s * .62, .98, s * -8.5); scene.add(b) }

  // ---------- teams ----------
  const teams = [[], []]; players.forEach((p, i) => teams[i % 2].push(p)); const per = players.length > 2 ? 2 : 1, botNames = ['Robin', 'Alex', 'Jo']; for (const t of teams) while (t.length < per) t.push({ bot: true, name: botNames.pop(), color: '#ffb87a' });
  // the same dents as everything else
  const dress = a => { a.root.scale.setScalar(BIG); const m = a.model.children[0].material; m.bumpMap = bump; m.bumpScale = 1.5 };
  const men = new Map(); let k = 0; for (const t of [0, 1]) for (const p of teams[t]) { const a = await Athlete.make(k++ % 2 ? 'f' : 'm', p.color); a.root.rotation.y = t ? 0 : Math.PI; a.fists(.8); const rk = racket(new THREE.Color(p.color).multiplyScalar(.45), 2.4); rk.scale.setScalar(1.9); dress(a); a.hand.add(rk); scene.add(a.root); men.set(p, { p, a, rk, t, x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, sw: null, home: [0, 0], on: false }) }
  const style = el('style'); style.textContent = `.tennis-tag{position:absolute;transform:translate(-50%,-100%);display:grid;justify-items:center;gap:.25rem;white-space:nowrap}.tennis-tag b{background:#fff;color:#14283c;border:.24rem solid var(--c);border-radius:2rem;padding:.12rem .85rem;font-weight:900;font-size:1.45rem;line-height:1.25;box-shadow:0 .2rem 0 #14283c55}.tennis-tag i{font-style:normal;font-weight:900;font-size:1.5rem;line-height:1.2;color:#14283c;background:#ffd84a;border-radius:.7rem;padding:.1rem .8rem;box-shadow:0 .2rem 0 #14283c55}.tennis-tag i:empty{display:none}`;
  const views = el('div', 'tags'), board = el('div', 'hud top pill'), note = el('div', 'hud big-note'); board.style.cssText = 'left:1.4rem;transform:none;display:grid;grid-template-columns:minmax(0,auto) auto 3.2rem;gap:.35rem .9rem;max-width:26%;font-size:1.35rem'; ui.append(style, views, board, note);
  const ball = tennisBall(BALL); ball.add(outline(ball.geometry, .03)); scene.add(ball); const marks = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(.16, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a4a68, transparent: true, opacity: 0, depthWrite: false })); m.scale.z = 1.7; scene.add(m); return m }); let mark = 0;
  const v = V(); let clock = 0, pts = [0, 0], games = [0, 0], serving = 0, st = 'wait', until = 0, change = false, flight = null, rally = 0, side = 1, over = false; const need = ctx.test ? 1 : 2, wins = new Map(players.map(p => [p, 0])), tally = new Map(players.map(p => [p, { hits: 0, ace: 0, win: 0, bad: 0 }])); let longest = 0; const count = (m, k) => { const o = tally.get(m?.p); if (o) o[k]++ };
  const court = t => teams[t].slice(0, per).map(p => men.get(p)), dir = t => t ? 1 : -1;   // the way team t hits: team 0 stands at +z
  const say = (t, ms = 1500) => { note.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => note.textContent = '', ms) };
  function score() { board.replaceChildren(...[0, 1].flatMap(t => { const n = el('span', '', teams[t].filter(p => !p.bot).map(p => p.name).join(' + ') || teams[t][0].name), c = teams[t].find(p => !p.bot)?.color || teams[t][0].color; n.style.cssText = `border-left:.5rem solid ${c};padding-left:.6rem;overflow:hidden;text-overflow:ellipsis`; const g = el('b', '', games[t]), q = el('b', '', CALL[pts[t]]); q.style.cssText = 'text-shadow:none;background:#ffd84a;color:#14283c;border-radius:.4rem;text-align:center;padding:0 .5rem'; return [n, g, q] })) }
  // the ball's shadow, its trail, the ring where it will land and the ring that closes in when it is time to swing
  const soft = (g, color, opacity, y) => { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })); o.position.y = y; o.renderOrder = 2; scene.add(o); return o }, disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), hoop = new THREE.RingGeometry(.8, 1, 56).rotateX(-Math.PI / 2), thin = new THREE.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2);
  const under = soft(disc, 0x1c1238, .4, .03), edge = soft(new THREE.RingGeometry(.72, 1.08, 56).rotateX(-Math.PI / 2), 0x241a4a, .9, .031), land = soft(hoop, 0xffc81e, 1, .034), aimR = soft(thin, 0xffffff, .95, .036), near2 = soft(disc, 0xffffff, .3, .033), trail = Array.from({ length: 12 }, (_, i) => soft(new THREE.SphereGeometry(BALL * (.9 - i * .06), 12, 10), 0xf4ff7a, .42 * (1 - i / 12), -5)), past = [];
  // ---------- the camera: high behind one end, with the whole court in view. Computers always play on the far side ----------
  const real = t => teams[t].some(p => !p.bot); let end = real(0) ? 0 : 1, turned = -1; const facing = () => end ? -1 : 1;   // 1: screen right is +x
  const tags = new Map(); for (const m of men.values()) { const t = el('div', 'tennis-tag'), c = el('i'); t.style.setProperty('--c', m.p.color); t.append(c, el('b', '', m.p.name)); views.append(t); tags.set(m, [t, c]) }
  function look() {
    if (turned !== end) { turned = end; ends.forEach((g, i) => g.visible = i !== end); past.length = 0 } const f = facing(), a = innerWidth / innerHeight; camera.aspect = a; camera.position.set(0, 18.2, f * 26.6); camera.lookAt(0, 0, f * 1.75); camera.fov = a > 1.55 ? 40.5 : Math.min(75, Math.atan(Math.tan(40.5 * Math.PI / 360) * 1.55 / a) * 360 / Math.PI); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  function draw(dt) {
    look(); joy.t.value += dt; joy.up.value = lerp(joy.up.value, st === 'done' ? .5 : 0, Math.min(1, dt * (st === 'done' ? 9 : 2)));
    const b = ball.position, seen = b.clone(); seen.y += BALL - R; under.position.set(b.x, .03, b.z); under.scale.setScalar(BALL * (1.25 + clamp(b.y, 0, 4) * .18)); under.material.opacity = .5 - clamp(b.y, 0, 4) * .07;
    if (flight && st !== 'serve') { past.unshift(seen.clone()); past.length = Math.min(past.length, 24) } else past.length = 0; trail.forEach((o, i) => { const p = past[(i + 1) * 2 - 1]; o.visible = !!p; if (p) o.position.copy(p) });
    const f = st === 'rally' && flight, falling = f && !f.stage && !f.fault, k = falling ? clamp((clock - f.t0) / f.T, 0, 1) : 0; land.visible = edge.visible = !!falling; if (falling) for (const o of [land, edge]) { o.position.x = f.b.x; o.position.z = f.b.z; o.scale.setScalar(lerp(1.15, .62, k)) }
    const to = f && !f.fault && !f.hit && f.to?.on && !f.to.p.bot ? f.to : null, server = st === 'serve' && court(serving)[0], left = to ? f.meet - clock : 0; aimR.visible = near2.visible = !!to; if (to) { for (const o of [aimR, near2]) { o.position.x = to.x; o.position.z = to.z; o.material.color.set(to.p.color) } near2.scale.setScalar(1.05); aimR.scale.setScalar(1.05 + clamp(left, 0, 1) * 1.9) }
    ball.position.copy(seen); W.render(); ball.position.copy(b.clone().setY(seen.y - BALL + R));
    for (const [m, [t, c]] of tags) { v.set(m.x, 1.98 * BIG, m.z).project(camera); t.style.left = (v.x + 1) * 50 + '%'; t.style.top = (1 - v.y) * 50 + '%'; t.style.opacity = m.on ? 1 : .75; const say = m === to ? (left < .16 ? 'Swing!' : 'Your ball') : m === server && !m.toss && !m.p.bot ? 'Swing to serve' : ''; if (c.textContent !== say) c.textContent = say }
  }
  function setup() {
    for (const m of men.values()) { m.on = false; m.sw = null } for (const t of [0, 1]) court(t).forEach((m, i) => { m.on = true; m.home = per === 1 ? [0, -dir(t) * 12.1] : i ? [side * dir(t) * 2.2 * X, -dir(t) * 5.2] : [-side * dir(t) * 2.4 * X, -dir(t) * 12.1]; [m.tx, m.tz] = m.home });
    const s = court(serving)[0]; [s.tx, s.tz] = s.home = [-side * dir(serving) * (per === 1 ? .9 : 1.6) * X, -dir(serving) * 12.25]; const r = court(1 - serving)[0]; r.home = [side * dir(1 - serving) * -(per === 1 ? 3 : 3.2) * -1, -dir(1 - serving) * 12.5]; r.home[0] = side * dir(serving) * 3 * X; [r.tx, r.tz] = r.home; if (per === 2) { const o = court(1 - serving)[1]; o.home[0] = -side * dir(serving) * 2.2 * X; o.tx = o.home[0]; const q = court(serving)[1]; q.home[0] = side * dir(serving) * 2.2 * X; q.tx = q.home[0] }
    for (const m of men.values()) if (!m.p.bot) m.on ? pad(m.p, 'swing', { title: m === s ? 'Swing to serve' : 'Get ready' }) : pad(m.p, 'wait', { title: 'You are up next', text: 'You swap in after this point.' });
    flight = null; rally = 0; st = 'serve'; until = clock + (s.p.bot || !s.p.on ? 1.6 : 7); s.toss = 0; score();
  }
  // fly from a to land at b after T seconds, high enough to clear the net
  function fly(a, b, T, net) { for (let i = 0; i < 14; i++) { const u = a.z / (a.z - b.z), y = a.y + ((b.y - a.y) / T + G * T / 2) * u * T - G * (u * T) ** 2 / 2; if (net || y > sag(a.x) + .22 || a.z * b.z > 0) break; T *= 1.06 } return { a: a.clone(), v: V((b.x - a.x) / T, (b.y - a.y) / T + G * T / 2, (b.z - a.z) / T), t0: clock, T, b } }
  const pos = (f, t) => V(f.a.x + f.v.x * t, f.a.y + f.v.y * t - G * t * t / 2, f.a.z + f.v.z * t);
  function shoot(m, from, aim, power, serve) {
    const d = dir(m.t); rally++; count(m, 'hits'); let fault = '', T = lerp(1.2, .78, power) * (serve ? .82 : 1) * Math.max(.62, 1.06 - rally * .02), tx, tz;
    if (serve) { tx = side * dir(m.t) * lerp(1, 3.3, (aim + 1) / 2) * X; tz = d * lerp(4.4, 5.9, power) } else { const lim = per === 2 ? WIDE : SIDE; tx = clamp(aim * lim * .86 + rnd(-.4, .4), -lim + .35, lim - .35); tz = d * lerp(7.4, 11, power * .7 + rnd(.3)); if (m.err > .9 && !m.p.kid && Math.random() < .4) { if (Math.random() < .5) { fault = 'net' } else { fault = 'out'; tz = d * rnd(12.3, 13.4) } } }
    flight = fly(from, V(tx, R, tz), T); if (fault === 'net') flight = fly(from, V(lerp(from.x, tx, .5), .55, 0), .5, true); Object.assign(flight, { by: m, fault, stage: 0 }); snd.hit(power); st = 'rally';
    for (const o of men.values()) if (o.on && o !== m) [o.tx, o.tz] = o.home; const back = m.home = per === 2 && Math.abs(m.home[1]) < 7 ? m.home : [clamp(m.x * .4, -2 * X, 2 * X), -d * 12.1]; [m.tx, m.tz] = back;
    if (fault === 'net') return;
    // after the bounce: where and when the other side can best meet it
    const vy = flight.v.y - G * flight.T, f2 = flight.next = { a: V(tx, R, tz), v: V(flight.v.x * .74, Math.abs(vy) * .74, flight.v.z * .7), t0: clock + flight.T }; let tc = f2.v.y / G * 1.15; const zt = (d * 13.4 - tz) / f2.v.z; tc = clamp(Math.min(Math.max(tc, .3), zt), .22, 1.5); const c = pos(f2, tc); c.y = clamp(c.y, .5, 2.2); flight.meet = f2.t0 + tc; flight.at = c;
    const us = court(1 - m.t), h = us.slice().sort((a, b) => Math.hypot(a.x - c.x, (a.z - c.z) * .8) - Math.hypot(b.x - c.x, (b.z - c.z) * .8))[0]; flight.to = h; const toLeft = (c.x - h.x) * dir(h.t) * 1 , left = toLeft > .12 && c.y < 2.1; h.kind = c.y >= 2.1 ? 'over' : left ? 'hand' : 'fore';   // their left is +x when facing +z
    const off = h.kind === 'hand' ? .95 : h.kind === 'over' ? -.3 : -1.12; h.tx = c.x - off * BIG * dir(h.t); h.tz = c.z - .42 * BIG * dir(h.t); h.tried = 0; h.err = 0; if (!h.p.bot) { padSet(h.p, { title: 'Your ball' }); ctx.buzz(h.p, 30) } for (const o of us) if (o !== h && !o.p.bot) padSet(o.p, { title: 'Get ready' }); if (!m.p.bot) padSet(m.p, { title: 'Good hit' });
    if (h.p.bot || !h.p.on) { h.plan = Math.random() < .05 + rally * .022 ? null : flight.meet + rnd(-.16, .14); h.pow = rnd(.25, .75) }
  }
  function swing(m, power, sx) {
    if (over || !m.on) return; if (st === 'serve' && m === court(serving)[0] && !m.toss) { m.toss = clock; m.kind = 'over'; m.sw = { t: clock + .82, kind: 'over' }; m.pow = power; m.aim = sx ? sx * facing() * side * dir(m.t) : rnd(-.8, .8); return }
    if (st !== 'rally' || !flight || flight.to !== m || flight.hit) { if (!m.sw) { m.sw = { t: clock + .1, kind: 'fore' }; snd.whoosh() } return }
    const w = m.p.kid ? .46 * clamp(1.1 - rally * .03, .34, 1) : .3 * Math.max(.4, 1 - rally * .035), e = clock - (flight.meet - .07); if (clock - m.tried < .4) return; m.tried = clock; if (e < -w * 1.25 || e > w) { m.sw = { t: clock + .1, kind: m.kind }; snd.whoosh(); if (!m.p.bot) padSet(m.p, { title: e < 0 ? 'Too early' : 'Too late' }); return }
    const reach = Math.hypot(m.x - m.tx, m.z - m.tz) - Math.max(0, flight.meet - clock) * 9; if (reach > 1.3) { m.sw = { t: flight.meet, kind: m.kind }; return }
    // early swings pull the ball across the body, late ones push it the other way; swipes aim where they point on the TV
    const n = clamp(e / w, -1, 1); m.err = Math.abs(n); const pull = (m.kind === 'hand' ? -1 : 1) * dir(m.t); m.aim = sx ? sx * facing() * .95 : clamp(-n * pull * 1.15 + rnd(-.15, .15), -1, 1); m.pow = power; flight.hit = Math.max(clock + .02, flight.meet); m.sw = { t: flight.hit, kind: m.kind }; if (clock > flight.meet) m.sw.t = clock + .02;
  }
  function point(t, why) {
    if (st === 'done') return; st = 'done'; until = clock + (ctx.test ? 1.2 : 2.6); for (const m of court(t)) if (!m.p.bot) { wins.set(m.p, wins.get(m.p) + 1); ctx.buzz(m.p, 120) } pts[t]++; let text = why; longest = Math.max(longest, rally); if (why === 'Ace') count(flight?.by, 'ace'); else if (why === 'Winner' && flight?.to?.tried) count(flight.by, 'win'); else count(/^(Missed it|Winner)$/.test(why) ? flight?.to : flight?.by, 'bad'); if (rally > 5) snd.clap(.8);
    if (pts[t] > 3) { games[t]++; pts = [0, 0]; text = `Game ${teams[t].filter(p => !p.bot).map(p => p.name).join(' and ') || teams[t][0].name}`; serving = 1 - serving; side = 1; snd.win(); change = real(0) && real(1); if (games[t] >= need) { over = true; score(); say(text, 4000); const rank = l => l.filter(p => !p.bot); const g = [rank(teams[t]), rank(teams[1 - t])].filter(x => x.length); const lost = !rank(teams[t]).length; return ctx.end(lost ? [[], ...g] : g, { title: lost ? 'The computer wins' : '', note: `${games[t]} ${games[t] === 1 ? 'game' : 'games'} to ${games[1 - t]}. The longest rally was ${longest} ${longest === 1 ? 'shot' : 'shots'}.`, cols: [['Points won', p => wins.get(p)], ['Shots', p => tally.get(p).hits], ['Aces', p => tally.get(p).ace], ['Winners', p => tally.get(p).win], ['Mistakes', p => tally.get(p).bad, { low: true }]] }) } } else { side = -side; if (pts[0] === 3 && pts[1] === 3) text += '. Next point wins' } say(text, 2300); score(); if (per < 2 || players.length > 4) for (const l of teams) if (l.length > per) l.push(l.shift());
  }
  setup(); for (const m of men.values()) { m.x = m.tx; m.z = m.tz }
  function sim(dt) {
    clock += dt; const s = court(serving)[0];
    if (st === 'done' && clock > until && !over) { if (change) { change = false; end = 1 - end; say('Changing ends') } setup() }
    if (st === 'serve') { if (!s.toss && clock > until) swing(s, .5); const h = s.a.root; if (!s.toss) { ball.position.copy(h.localToWorld(V(.24, 1.12, .34))) } else { const t = (clock - s.toss) / .82; ball.position.copy(h.localToWorld(V(lerp(.2, -.3, t), t < .25 ? lerp(1.12, 1.6, t / .25) : 1.6 + Math.sin(Math.min(1, (t - .25) / .75) * 2.4) * 1.45, lerp(.36, .34, t)))); if (t >= 1) { s.toss = 0; shoot(s, ball.position.clone(), s.aim, s.pow, true) } } }
    if (flight && st !== 'serve') {
      const f = flight, h = f.to; if (st === 'rally' && h && h.plan && clock > h.plan && !f.hit) { const p = h.plan; h.plan = 0; swing(h, h.pow) }
      if (st === 'rally' && f.hit && clock >= f.hit) { shoot(h, ball.position.clone(), h.aim, h.pow); return }
      let c = f.stage ? f.cur : f, t = clock - c.t0; const p = pos(c, t);
      if (f.fault === 'net' && !f.stage && t >= f.T) { f.stage = 1; f.cur = { a: p.clone(), v: V(0, .3, -f.v.z * .04), t0: clock }; snd.bounce(); point(1 - f.by.t, 'Into the net') }
      else if (p.y <= R && t > .05) { p.y = R; if (Math.hypot(c.v.x, c.v.z) > 1) { const m = marks[mark++ % marks.length]; m.position.set(p.x, .004 + mark % 14 * .0002, p.z); m.rotation.y = Math.atan2(c.v.x, c.v.z); m.material.opacity = .55 } const vy = Math.abs(c.v.y - G * t); if (vy > .6) snd.bounce(); f.stage++; if (f.stage === 1 && f.fault === 'out') point(1 - f.by.t, 'Out'); else if (f.stage === 2) point(f.by.t, rally === 1 ? 'Ace' : h?.tried ? 'Winner' : 'Missed it'); f.cur = f.stage === 1 && f.next ? f.next : { a: p.clone(), v: V(c.v.x * .7, vy * .68, c.v.z * .7), t0: clock } }
      if (Math.abs(p.z) > 18.3) { const c = f.cur || f; f.cur = { a: V(p.x, p.y, Math.sign(p.z) * 18.25), v: V(c.v.x * .3, .5, -c.v.z * .15), t0: clock }; f.stage ||= 1; if (st === 'rally') point(f.by.t, 'Winner') } ball.position.copy(p); ball.rotation.x += dt * 22;
    }
    for (const m of men.values()) { if (!m.on) { const i = teams[m.t].indexOf(m.p) - per; m.tx = 10.6; m.tz = -dir(m.t) * (3.5 + i * 2.6) } const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz), rush = flight?.to === m && st === 'rally' ? clamp(d / Math.max(.12, flight.meet - clock - .12), 1.5, 9.4) : Math.min(5, d * 3.2), v = d < .03 ? 0 : rush, k = Math.min(1, dt * 11); m.vx += ((d ? dx / d * v : 0) - m.vx) * k; m.vz += ((d ? dz / d * v : 0) - m.vz) * k; m.x += m.vx * dt; m.z += m.vz * dt }
  }
  const T = v => v.clone(); function animate(m, dt) {
    const a = m.a, f = dir(m.t); a.root.position.set(m.x, 0, m.z); const sp = Math.hypot(m.vx, m.vz), fw = m.vz * f, sd = m.vx * f, o = a.gait(dt, sp > .25 ? sp : 0, fw < -.4 && Math.abs(fw) > Math.abs(sd) ? -1 : 1, .1); m.hipTurn = lerp(m.hipTurn || 0, sp > 2.2 && Math.abs(sd) > Math.abs(fw) ? clamp(sd / sp, -1, 1) * 1.05 : 0, Math.min(1, dt * 8));
    if (m.hipTurn) for (const q of o.feet) { const x = q.x, z = q.z; q.x = x * Math.cos(m.hipTurn) + z * Math.sin(m.hipTurn); q.z = -x * Math.sin(m.hipTurn) + z * Math.cos(m.hipTurn) } o.hip = m.hipTurn * .8; o.feet[0].x += .07; o.feet[1].x -= .07; o.twist *= .5; const b = ball.position; o.head = clamp(Math.atan2((b.x - m.x) * f, Math.max(.6, (b.z - m.z) * f)), -.9, .9);
    let hand = V(-.16, 1.05, .4), way = V(.3, .85, .4), off = V(.12, 1.12, .42), wait = flight?.to === m && st === 'rally' && !m.sw && flight.meet - clock < .75; const K = m.sw?.kind || m.kind || 'fore', S0 = SWINGS[K]; if (flight?.to === m && flight.at) m.level = clamp(flight.at.y / BIG - 1, -.5, .35); const S = K === 'over' || !m.level ? S0 : { ...S0, hit: [S0.hit[0].clone().add(V(0, m.level, 0)), S0.hit[1]] };
    if (wait) { const u = smooth(clamp((.75 - flight.meet + clock) / .4, 0, 1)); hand = mixV(hand, S.back[0], u); way = mixV(way, S.back[1], u); o.twist += S.twist[0] * u * .8; if (K === 'hand') off = mixV(off, hand, u) }
    if (m.sw) { const t = clock - m.sw.t, u = t < -.16 ? 0 : t < 0 ? 1 + t / .16 : 1 + Math.min(1, t / .26), pre = clamp((t + .55) / .36, 0, 1), [h0, w0] = [mixV(hand, S.back[0], smooth(pre)), mixV(way, S.back[1], smooth(pre))]; if (u <= 1) { const q = u * u; hand = mixV(h0, S.hit[0], q); way = mixV(w0, S.hit[1], q); o.twist += lerp(S.twist[0] * smooth(pre), S.twist[1], q) } else { const q = smooth(u - 1); hand = mixV(S.hit[0], S.thru[0], q); if (K !== 'over') hand.z += Math.sin(q * Math.PI) * .22; way = mixV(S.hit[1], S.thru[1], q); if (K !== 'over') way.z += Math.sin(q * Math.PI) * .9; o.twist += lerp(S.twist[1], S.twist[2], q) } const r = clamp((t - .32) / .3, 0, 1); if (r) { hand.lerp(V(-.16, 1.05, .4), r); way.lerp(V(.3, .85, .4), r); o.twist *= 1 - r } if (t > .62) m.sw = null; if (K === 'hand' && t < .3) off = T(hand).add(way.clone().normalize().multiplyScalar(-.05)).add(V(.06, .02, 0)); if (K === 'over' && t < -.05) { off = V(.2, 1.85, .4); o.side = -.12 } }
    if (st === 'serve' && m === court(serving)[0] && !m.toss) off = V(.24, 1.08, .32); o.hands = [off, hand]; o.drop = (o.drop || 0) + (m.on ? .05 : 0); way.normalize(); o.wrist = way; a.pose(o); a.hand.quaternion.setFromUnitVectors(V(0, 1, 0), way); m.rk.rotation.y = Math.PI / 2 * (Math.abs(way.x) > .7 ? 0 : .5) ;
  }
  return {
    men, look: e => { if (e != null) end = e; return end }, get state() { return { st, clock, pts, games, rally, meet: flight?.meet, to: flight?.to?.p, server: court(serving)[0].p, over } }, sim, swing: (p, w) => swing(men.get(p), w), camera, scene,
    frame(dt) { W.pace(dt); const n = Math.ceil(dt / .017); for (let i = 0; i < n; i++) sim(dt / n); for (const m of men.values()) animate(m, dt); draw(dt) },
    input(p, d) { const m = men.get(p); if (m && d.k === 'swing') swing(m, clamp(+d.p || 0, 0, 1), clamp(+d.x || 0, -1, 1)) }, dispose() { clearTimeout(say.t); W.dispose() },
  };
}
