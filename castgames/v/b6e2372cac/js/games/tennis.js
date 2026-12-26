// Tennis: the players run by themselves, you time the swing. Two teams; with more than four people, each team swaps in after a point.
import { THREE, V, world, sun, surface, trees, mesh, clamp, lerp, rnd, Athlete } from '../kit.js';
const G = 9.8, BASE = 11.885, SIDE = 4.115, WIDE = 5.485, SERVE = 6.4, R = .034, CALL = ['0', '15', '30', '40'];
const smooth = t => t * t * (3 - 2 * t), mixV = (a, b, t) => a.clone().lerp(b, t);
// the racket hand and the way the racket points, in the player's own space (+z to the net, +x their left): back, hit, through
const SWINGS = {
  fore: { back: [V(-.62, 1.12, -.3), V(-.45, .75, -.75)], hit: [V(-.62, 1, .42), V(-1, .02, .25)], thru: [V(.22, 1.5, .34), V(.55, .55, -.45)], twist: [-.95, .1, .7] },
  hand: { back: [V(.42, 1.05, -.12), V(.6, .7, -.6)], hit: [V(.36, 1, .46), V(1, .02, .3)], thru: [V(-.5, 1.5, .3), V(-.55, .6, -.35)], twist: [1, .1, -.6] },
  over: { back: [V(-.4, 1.62, -.16), V(-.1, -.35, -.95)], hit: [V(-.26, 2.02, .22), V(-.05, 1, .12)], thru: [V(.26, .82, .46), V(.35, -.7, .35)], twist: [-.7, .1, .5] },
};
export function racket(color = 0x1b1d22) {
  const g = new THREE.Group(), fr = new THREE.MeshPhysicalMaterial({ color, roughness: .3, clearcoat: 1 }), hoop = mesh(new THREE.TorusGeometry(.125, .009, 10, 48), fr, 0, .52, 0); hoop.scale.set(1, 1.28, 1);
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.strokeStyle = '#f1f0e4'; x.lineWidth = 2.4; for (let i = 6; i < 256; i += 14) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.moveTo(0, i); x.lineTo(256, i); x.stroke() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const st = new THREE.Mesh(new THREE.CircleGeometry(.123, 32), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, roughness: .5 })); st.position.y = .52; st.scale.y = 1.28;
  const rod = (x0, y0, x1, y1, r, m) => { const d = Math.hypot(x1 - x0, y1 - y0), o = mesh(new THREE.CylinderGeometry(r, r, d, 10), m, (x0 + x1) / 2, (y0 + y1) / 2, 0); o.rotation.z = -Math.atan2(x1 - x0, y1 - y0); return o };
  g.add(hoop, st, rod(0, .19, -.06, .385, .008, fr), rod(0, .19, .06, .385, .008, fr), rod(0, -.08, 0, .2, .0165, new THREE.MeshStandardMaterial({ color: 0x26221f, roughness: .95 }))); return g;
}
export function tennisBall(r = R) {   // felt, with the curved white seam
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#cfe03a'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,190' : '120,135,10'},.16)`; g.fillRect(Math.random() * 256, Math.random() * 128, 2, 1) } g.strokeStyle = '#f7f6ea'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 256; i += 2) g.lineTo(i, 64 + Math.sin(i / 256 * Math.PI * 4) * 34); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ map: t, roughness: .95 }));
}
export async function start(ctx) {
  const { ui, el, players, pad, padSet, snd } = ctx, W = world(ctx, { fov: 34 }), { scene, camera } = W;
  sun(scene, V(-16, 30, 14), { span: 20, power: 3.1 });
  const [clay, grass] = await Promise.all([surface('clay', 9, 16, { color: 0xe88a5c }), surface('grass', 90, 90, { color: 0xb4c79a }), W.ready]); scene.fog = new THREE.Fog(0xc4d6e6, 60, 300);
  scene.add(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), grass, 0, -.05, 0, false), mesh(new THREE.PlaneGeometry(19, 37).rotateX(-Math.PI / 2), clay, 0, 0, 0, false));
  const chalk = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: .9 }), lineOf = (x, z, w, d) => scene.add(mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), chalk, x, .006, z, false));
  for (const s of [1, -1]) { lineOf(s * WIDE, 0, .05, BASE * 2); lineOf(s * SIDE, 0, .05, BASE * 2); lineOf(0, s * BASE, WIDE * 2 + .05, .1); lineOf(0, s * SERVE, SIDE * 2, .05); lineOf(0, s * (BASE - .1), .05, .2) } lineOf(0, 0, .05, SERVE * 2);
  // net: woven mesh that sags in the middle, a white tape and two posts
  const nc = document.createElement('canvas'); nc.width = nc.height = 64; { const g = nc.getContext('2d'); g.strokeStyle = '#1c1d1c'; g.lineWidth = 7; g.strokeRect(0, 0, 64, 64) } const nt = new THREE.CanvasTexture(nc); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(150, 11); nt.anisotropy = 8;
  const netG = new THREE.PlaneGeometry(12.8, 1, 40, 1), tapeG = new THREE.BoxGeometry(12.8, .06, .02, 40, 1, 1), sag = x => .914 + .156 * (x / 6.4) ** 2; { const p = netG.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0 ? sag(p.getX(i)) : 0); const q = tapeG.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + sag(q.getX(i)) - .03) }
  scene.add(mesh(netG, new THREE.MeshStandardMaterial({ map: nt, transparent: true, alphaTest: .15, side: THREE.DoubleSide, forceSinglePass: true, roughness: .9 })), mesh(tapeG, chalk)); const dark = new THREE.MeshStandardMaterial({ color: 0x20352a, roughness: .55, metalness: .3 }); for (const s of [1, -1]) scene.add(mesh(new THREE.CylinderGeometry(.05, .05, 1.1, 16), dark, s * 6.4, .55, 0));
  // windscreens on poles round the court, trees behind
  const cloth = new THREE.MeshStandardMaterial({ color: 0x2f9e78, roughness: .95, side: THREE.DoubleSide }), wall = (x, z, w, ry) => { const g = new THREE.PlaneGeometry(w, 2.3, 60, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(Math.sin(p.getX(i) * Math.PI / 3)) * .07 + Math.sin(p.getX(i) * 9) * .008); g.computeVertexNormals(); const o = mesh(g, cloth, x, 1.35, z); o.rotation.y = ry; scene.add(o); for (let i = 0; i <= w / 3; i++) { const d = -w / 2 + i * 3; scene.add(mesh(new THREE.CylinderGeometry(.035, .035, 3.1, 10), dark, x + Math.cos(ry) * d, 1.55, z - Math.sin(ry) * d)) } };
  wall(0, -18.6, 21, 0); wall(0, 18.6, 21, 0); wall(-10.5, 0, 36, Math.PI / 2); wall(10.5, 0, 36, Math.PI / 2);
  const wood = []; for (let i = 0; i < 130; i++) { const a = rnd(-Math.PI, Math.PI), d = rnd(26, 95); wood.push([Math.cos(a) * d * 1.1, -.1, Math.sin(a) * d, rnd(8, 13), i % 2]) } scene.add(await trees(wood));

  // ---------- teams ----------
  const teams = [[], []]; players.forEach((p, i) => teams[i % 2].push(p)); const per = players.length > 2 ? 2 : 1, botNames = ['Robin', 'Alex', 'Jo']; for (const t of teams) while (t.length < per) t.push({ bot: true, name: botNames.pop(), color: '#e8e4da' });
  const men = new Map(); let k = 0; for (const t of [0, 1]) for (const p of teams[t]) { const a = await Athlete.make(k++ % 2 ? 'f' : 'm', p.color); a.root.rotation.y = t ? 0 : Math.PI; a.fists(.8); const rk = racket(new THREE.Color(p.color).multiplyScalar(.6)); rk.scale.setScalar(1.4); a.hand.add(rk); scene.add(a.root); men.set(p, { p, a, rk, t, x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, sw: null, home: [0, 0], on: false }) }
  const style = el('style'); style.textContent = `.t-pane{position:absolute;overflow:hidden;pointer-events:none!important;box-shadow:inset 0 0 0 .14rem #0f3350}.t-pane.go{box-shadow:inset 0 0 0 .5rem var(--c)}.t-pane .me{position:absolute;left:1.1rem;bottom:.9rem;display:flex;align-items:center;gap:.5rem;background:#0f3350d9;border-radius:.8rem;padding:.3rem .9rem;font-weight:700;font-size:1.4rem}.t-pane .call{position:absolute;left:0;right:0;top:20%;text-align:center;font-weight:900;font-size:2.1rem;text-shadow:0 .15rem 0 #0f3350,0 0 .6rem #0f3350}`;
  const views = el('div', 'tags'), board = el('div', 'hud top pill'), note = el('div', 'hud big-note'); ui.append(style, views, board, note);
  const ball = tennisBall(R * 2.5); scene.add(ball); const marks = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(.07, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6d3018, transparent: true, opacity: 0, depthWrite: false })); m.scale.z = 1.7; scene.add(m); return m }); let mark = 0;
  const v = V(); let clock = 0, pts = [0, 0], games = [0, 0], serving = 0, st = 'wait', until = 0, flight = null, rally = 0, side = 1, over = false; const need = ctx.test ? 1 : 2, wins = new Map(players.map(p => [p, 0])), tally = new Map(players.map(p => [p, { hits: 0, ace: 0, win: 0, bad: 0 }])); let longest = 0; const count = (m, k) => { const o = tally.get(m?.p); if (o) o[k]++ };
  const court = t => teams[t].slice(0, per).map(p => men.get(p)), dir = t => t ? 1 : -1;   // the way team t hits: team 0 stands at +z
  const say = (t, ms = 1500) => { note.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => note.textContent = '', ms) };
  function score() { const c = t => { const s = el('span', '', `${teams[t].filter(p => !p.bot).map(p => p.name).join(' + ') || teams[t][0].name}`); s.style.cssText = `border-bottom:.25rem solid ${teams[t].find(p => !p.bot)?.color || '#e8e4da'}`; return s }; board.replaceChildren(c(0), el('b', '', `${games[0]}  ·  ${CALL[pts[0]]} – ${CALL[pts[1]]}  ·  ${games[1]}`), c(1)) }
  // split screen: one view for each side of the net, never more than two. In doubles, partners share theirs
  let panes = [], shown = ''; function split() {
    let sides = [0, 1].map(t => court(t)).filter(l => l.some(m => !m.p.bot)); if (!sides.length) sides = [court(0)]; const key = sides.map(l => l.map(m => m.p.id || m.p.name) + ':' + l[0].t).join(); if (key === shown) return; shown = key;
    const n = sides.length; views.replaceChildren(); panes = sides.map((team, i) => {
      const m = team[0], box = [i / n, 0, 1 / n, 1], d = el('div', 't-pane'), me = el('div', 'me'), call = el('div', 'call'), tags = new Map(); d.style.cssText = `--c:${m.p.color};left:${box[0] * 100}%;top:${box[1] * 100}%;width:${box[2] * 100}%;height:${box[3] * 100}%`;
      for (const o of men.values()) if (o !== m || team.length > 1) { const t = el('div', 'tag', o.p.name); t.style.setProperty('--c', o.p.color); tags.set(o, t); d.append(t) } for (const o of team) { const dot = el('i', 'dot'); dot.style.setProperty('--c', o.p.color); me.append(dot, el('span', '', o.p.name)) } d.append(me, call); views.append(d); return { m, team, box, d, call, tags, eye: new THREE.PerspectiveCamera(50, 1, .1, 600), x: null, z: 0 };
    });
  }
  function draw(dt) {
    const r = W.r, X = innerWidth, H = innerHeight; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; r.setScissorTest(true);
    for (const q of panes) {
      const m = q.m, b = -dir(m.t), e = q.eye, [bx, by, bw, bh] = q.box, w = bw * X, h = bh * H, k = 1 - Math.exp(-dt * 5), two = q.team.length > 1, far = q.team.map(o => Math.max(3, 18.1 - Math.abs(o.z))), mx = two ? (q.team[0].x * far[1] + q.team[1].x * far[0]) / (far[0] + far[1]) : m.x, mz = b * Math.max(...q.team.map(o => Math.abs(o.z))); if (q.x == null) { q.x = mx; q.z = mz } q.x = lerp(q.x, mx, k); q.z = lerp(q.z, mz, k);
      e.aspect = w / h; e.fov = e.aspect < 1.2 ? 56 : e.aspect > 2.4 ? 36 : 46; e.position.set(two ? q.x : q.x * .86, 3.5, b * (two ? 18.1 : clamp(Math.abs(q.z) + 5.6, 10, 18.1))); if (two) { // wide enough for both partners
        let need = 0; for (const o of q.team) need = Math.max(need, (Math.abs(o.x - e.position.x) + 1.2) / Math.max(3, Math.abs(e.position.z - o.z))); const f = clamp(Math.atan(need / e.aspect) * 360 / Math.PI, e.fov, 78); q.fov = q.fov ? lerp(q.fov, f, f > q.fov ? Math.min(1, k * 3) : k) : f; e.fov = q.fov }
      e.lookAt(two ? q.x : q.x * .55 + clamp(ball.position.x * .12, -.7, .7), .75, b * (Math.abs(q.z) - 7)); e.updateProjectionMatrix(); e.updateMatrixWorld();
      const y = H - (by + bh) * H; r.setViewport(bx * X, y, w, h); r.setScissor(bx * X, y, w, h); r.render(scene, e);
      const to = st === 'rally' && !flight?.hit && q.team.find(o => o === flight?.to), sv = st === 'serve' && q.team.find(o => o === court(serving)[0] && !o.toss), who = to || sv; q.d.classList.toggle('go', !!who); if (who) q.d.style.setProperty('--c', who.p.color); const c = who ? (q.team.length > 1 ? who.p.name + ': ' : '') + (sv ? 'Swing to serve' : 'Your ball') : ''; if (q.call.textContent !== c) q.call.textContent = c;
      for (const [o, t] of q.tags) { v.set(o.x, 2.1, o.z).project(e); t.hidden = v.z > 1 || !o.on; if (!t.hidden) { t.style.left = (v.x + 1) * 50 + '%'; t.style.top = (1 - v.y) * 50 + '%' } }
    }
  }
  function setup() {
    for (const m of men.values()) { m.on = false; m.sw = null } for (const t of [0, 1]) court(t).forEach((m, i) => { m.on = true; m.home = per === 1 ? [0, -dir(t) * 12.1] : i ? [side * dir(t) * 2.2, -dir(t) * 5.2] : [-side * dir(t) * 2.4, -dir(t) * 12.1]; [m.tx, m.tz] = m.home }); split();
    const s = court(serving)[0]; [s.tx, s.tz] = s.home = [-side * dir(serving) * (per === 1 ? .9 : 1.6), -dir(serving) * 12.25]; const r = court(1 - serving)[0]; r.home = [side * dir(1 - serving) * -(per === 1 ? 3 : 3.2) * -1, -dir(1 - serving) * 12.5]; r.home[0] = side * dir(serving) * 3; [r.tx, r.tz] = r.home; if (per === 2) { const o = court(1 - serving)[1]; o.home[0] = -side * dir(serving) * 2.2; o.tx = o.home[0]; const q = court(serving)[1]; q.home[0] = side * dir(serving) * 2.2; q.tx = q.home[0] }
    for (const m of men.values()) if (!m.p.bot) m.on ? pad(m.p, 'swing', { title: m === s ? 'Swing to serve' : 'Get ready' }) : pad(m.p, 'wait', { title: 'You are up next', text: 'You swap in after this point.' });
    flight = null; rally = 0; st = 'serve'; until = clock + (s.p.bot || !s.p.on ? 1.6 : 7); s.toss = 0; score();
  }
  // fly from a to land at b after T seconds, high enough to clear the net
  function fly(a, b, T, net) { for (let i = 0; i < 14; i++) { const u = a.z / (a.z - b.z), y = a.y + ((b.y - a.y) / T + G * T / 2) * u * T - G * (u * T) ** 2 / 2; if (net || y > sag(a.x) + .22 || a.z * b.z > 0) break; T *= 1.06 } return { a: a.clone(), v: V((b.x - a.x) / T, (b.y - a.y) / T + G * T / 2, (b.z - a.z) / T), t0: clock, T, b } }
  const pos = (f, t) => V(f.a.x + f.v.x * t, f.a.y + f.v.y * t - G * t * t / 2, f.a.z + f.v.z * t);
  function shoot(m, from, aim, power, serve) {
    const d = dir(m.t); rally++; count(m, 'hits'); let fault = '', T = lerp(1.2, .78, power) * (serve ? .82 : 1) * Math.max(.62, 1.06 - rally * .02), tx, tz;
    if (serve) { tx = side * dir(m.t) * lerp(1, 3.3, (aim + 1) / 2); tz = d * lerp(4.4, 5.9, power) } else { const lim = per === 2 ? WIDE : SIDE; tx = clamp(aim * lim * .86 + rnd(-.4, .4), -lim + .35, lim - .35); tz = d * lerp(7.4, 11, power * .7 + rnd(.3)); if (m.err > .9 && !m.p.kid && Math.random() < .4) { if (Math.random() < .5) { fault = 'net' } else { fault = 'out'; tz = d * rnd(12.3, 13.4) } } }
    flight = fly(from, V(tx, R, tz), T); if (fault === 'net') flight = fly(from, V(lerp(from.x, tx, .5), .55, 0), .5, true); Object.assign(flight, { by: m, fault, stage: 0 }); snd.hit(power); st = 'rally';
    for (const o of men.values()) if (o.on && o !== m) [o.tx, o.tz] = o.home; const back = m.home = per === 2 && Math.abs(m.home[1]) < 7 ? m.home : [clamp(m.x * .4, -2, 2), -d * 12.1]; [m.tx, m.tz] = back;
    if (fault === 'net') return;
    // after the bounce: where and when the other side can best meet it
    const vy = flight.v.y - G * flight.T, f2 = flight.next = { a: V(tx, R, tz), v: V(flight.v.x * .74, Math.abs(vy) * .74, flight.v.z * .7), t0: clock + flight.T }; let tc = f2.v.y / G * 1.15; const zt = (d * 13.4 - tz) / f2.v.z; tc = clamp(Math.min(Math.max(tc, .3), zt), .22, 1.5); const c = pos(f2, tc); c.y = clamp(c.y, .5, 1.6); flight.meet = f2.t0 + tc; flight.at = c;
    const us = court(1 - m.t), h = us.slice().sort((a, b) => Math.hypot(a.x - c.x, (a.z - c.z) * .8) - Math.hypot(b.x - c.x, (b.z - c.z) * .8))[0]; flight.to = h; const toLeft = (c.x - h.x) * dir(h.t) * 1 , left = toLeft > .12 && c.y < 1.55; h.kind = c.y > 1.52 && !left ? 'over' : left ? 'hand' : 'fore';   // their left is +x when facing +z
    const off = h.kind === 'hand' ? .95 : h.kind === 'over' ? -.3 : -1.12; h.tx = c.x - off * dir(h.t); h.tz = c.z - .42 * dir(h.t); h.tried = 0; h.err = 0; if (!h.p.bot) { padSet(h.p, { title: 'Your ball' }); ctx.buzz(h.p, 30) } for (const o of us) if (o !== h && !o.p.bot) padSet(o.p, { title: 'Get ready' }); if (!m.p.bot) padSet(m.p, { title: 'Good hit' });
    if (h.p.bot || !h.p.on) { h.plan = Math.random() < .05 + rally * .022 ? null : flight.meet + rnd(-.16, .14); h.pow = rnd(.25, .75) }
  }
  function swing(m, power, sx) {
    if (over || !m.on) return; if (st === 'serve' && m === court(serving)[0] && !m.toss) { m.toss = clock; m.kind = 'over'; m.sw = { t: clock + .82, kind: 'over' }; m.pow = power; m.aim = sx || rnd(-.8, .8); return }
    if (st !== 'rally' || !flight || flight.to !== m || flight.hit) { if (!m.sw) { m.sw = { t: clock + .1, kind: 'fore' }; snd.whoosh() } return }
    const w = m.p.kid ? .46 * clamp(1.1 - rally * .03, .34, 1) : .3 * Math.max(.4, 1 - rally * .035), e = clock - (flight.meet - .07); if (clock - m.tried < .4) return; m.tried = clock; if (e < -w * 1.25 || e > w) { m.sw = { t: clock + .1, kind: m.kind }; snd.whoosh(); if (!m.p.bot) padSet(m.p, { title: e < 0 ? 'Too early' : 'Too late' }); return }
    const reach = Math.hypot(m.x - m.tx, m.z - m.tz) - Math.max(0, flight.meet - clock) * 7; if (reach > 1.3) { m.sw = { t: flight.meet, kind: m.kind }; return }
    // early swings pull the ball across the body, late ones push it the other way; swipes can aim directly
    const n = clamp(e / w, -1, 1); m.err = Math.abs(n); const pull = (m.kind === 'hand' ? -1 : 1) * dir(m.t); m.aim = sx ? sx * -dir(m.t) * .95 : clamp(-n * pull * 1.15 + rnd(-.15, .15), -1, 1); m.pow = power; flight.hit = Math.max(clock + .02, flight.meet); m.sw = { t: flight.hit, kind: m.kind }; if (clock > flight.meet) m.sw.t = clock + .02;
  }
  function point(t, why) {
    if (st === 'done') return; st = 'done'; until = clock + (ctx.test ? 1.2 : 2.6); for (const m of court(t)) if (!m.p.bot) { wins.set(m.p, wins.get(m.p) + 1); ctx.buzz(m.p, 120) } pts[t]++; let text = why; longest = Math.max(longest, rally); if (why === 'Ace') count(flight?.by, 'ace'); else if (why === 'Winner' && flight?.to?.tried) count(flight.by, 'win'); else count(/^(Missed it|Winner)$/.test(why) ? flight?.to : flight?.by, 'bad'); if (rally > 5) snd.clap(.8);
    if (pts[t] > 3) { games[t]++; pts = [0, 0]; text = `Game ${teams[t].filter(p => !p.bot).map(p => p.name).join(' and ') || teams[t][0].name}`; serving = 1 - serving; side = 1; snd.win(); if (games[t] >= need) { over = true; score(); say(text, 4000); const rank = l => l.filter(p => !p.bot); const g = [rank(teams[t]), rank(teams[1 - t])].filter(x => x.length); const lost = !rank(teams[t]).length; return ctx.end(lost ? [[], ...g] : g, { title: lost ? 'The computer wins' : '', note: `${games[t]} ${games[t] === 1 ? 'game' : 'games'} to ${games[1 - t]}. The longest rally was ${longest} ${longest === 1 ? 'shot' : 'shots'}.`, cols: [['Points won', p => wins.get(p)], ['Shots', p => tally.get(p).hits], ['Aces', p => tally.get(p).ace], ['Winners', p => tally.get(p).win], ['Mistakes', p => tally.get(p).bad, { low: true }]] }) } } else { side = -side; if (pts[0] === 3 && pts[1] === 3) text += '. Next point wins' } say(text, 2300); score(); if (per < 2 || players.length > 4) for (const l of teams) if (l.length > per) l.push(l.shift());
  }
  setup(); for (const m of men.values()) { m.x = m.tx; m.z = m.tz }
  function sim(dt) {
    clock += dt; const s = court(serving)[0];
    if (st === 'done' && clock > until && !over) setup();
    if (st === 'serve') { if (!s.toss && clock > until) swing(s, .5); const h = s.a.root; if (!s.toss) { ball.position.copy(h.localToWorld(V(.24, 1.12, .34))) } else { const t = (clock - s.toss) / .82; ball.position.copy(h.localToWorld(V(lerp(.2, -.3, t), t < .25 ? lerp(1.12, 1.6, t / .25) : 1.6 + Math.sin(Math.min(1, (t - .25) / .75) * 2.4) * 1.45, lerp(.36, .34, t)))); if (t >= 1) { s.toss = 0; shoot(s, ball.position.clone(), s.aim, s.pow, true) } } }
    if (flight && st !== 'serve') {
      const f = flight, h = f.to; if (st === 'rally' && h && h.plan && clock > h.plan && !f.hit) { const p = h.plan; h.plan = 0; swing(h, h.pow) }
      if (st === 'rally' && f.hit && clock >= f.hit) { shoot(h, ball.position.clone(), h.aim, h.pow); return }
      let c = f.stage ? f.cur : f, t = clock - c.t0; const p = pos(c, t);
      if (f.fault === 'net' && !f.stage && t >= f.T) { f.stage = 1; f.cur = { a: p.clone(), v: V(0, .3, -f.v.z * .04), t0: clock }; snd.bounce(); point(1 - f.by.t, 'Into the net') }
      else if (p.y <= R && t > .05) { p.y = R; if (Math.hypot(c.v.x, c.v.z) > 1) { const m = marks[mark++ % marks.length]; m.position.set(p.x, .004 + mark % 14 * .0002, p.z); m.rotation.y = Math.atan2(c.v.x, c.v.z); m.material.opacity = .55 } const vy = Math.abs(c.v.y - G * t); if (vy > .6) snd.bounce(); f.stage++; if (f.stage === 1 && f.fault === 'out') point(1 - f.by.t, 'Out'); else if (f.stage === 2) point(f.by.t, rally === 1 ? 'Ace' : h?.tried ? 'Winner' : 'Missed it'); f.cur = f.stage === 1 && f.next ? f.next : { a: p.clone(), v: V(c.v.x * .7, vy * .68, c.v.z * .7), t0: clock } }
      if (Math.abs(p.z) > 18.3) { const c = f.cur || f; f.cur = { a: V(p.x, p.y, Math.sign(p.z) * 18.25), v: V(c.v.x * .3, .5, -c.v.z * .15), t0: clock }; f.stage ||= 1; if (st === 'rally') point(f.by.t, 'Winner') } ball.position.copy(p); ball.rotation.x += dt * 22;
    }
    for (const m of men.values()) { if (!m.on) { const i = teams[m.t].indexOf(m.p) - per; m.tx = 8.6; m.tz = -dir(m.t) * (4 + i * 1.6) } const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz), rush = flight?.to === m && st === 'rally' ? clamp(d / Math.max(.12, flight.meet - clock - .12), 1.5, 7.4) : Math.min(5, d * 3.2), v = d < .03 ? 0 : rush, k = Math.min(1, dt * 11); m.vx += ((d ? dx / d * v : 0) - m.vx) * k; m.vz += ((d ? dz / d * v : 0) - m.vz) * k; m.x += m.vx * dt; m.z += m.vz * dt }
  }
  const T = v => v.clone(); function animate(m, dt) {
    const a = m.a, f = dir(m.t); a.root.position.set(m.x, 0, m.z); const sp = Math.hypot(m.vx, m.vz), fw = m.vz * f, sd = m.vx * f, o = a.gait(dt, sp > .25 ? sp : 0, fw < -.4 && Math.abs(fw) > Math.abs(sd) ? -1 : 1, .1); m.hipTurn = lerp(m.hipTurn || 0, sp > 2.2 && Math.abs(sd) > Math.abs(fw) ? clamp(sd / sp, -1, 1) * 1.05 : 0, Math.min(1, dt * 8));
    if (m.hipTurn) for (const q of o.feet) { const x = q.x, z = q.z; q.x = x * Math.cos(m.hipTurn) + z * Math.sin(m.hipTurn); q.z = -x * Math.sin(m.hipTurn) + z * Math.cos(m.hipTurn) } o.hip = m.hipTurn * .8; o.feet[0].x += .07; o.feet[1].x -= .07; o.twist *= .5; const b = ball.position; o.head = clamp(Math.atan2((b.x - m.x) * f, Math.max(.6, (b.z - m.z) * f)), -.9, .9);
    let hand = V(-.16, 1.05, .4), way = V(.3, .85, .4), off = V(.12, 1.12, .42), wait = flight?.to === m && st === 'rally' && !m.sw && flight.meet - clock < .75; const S = SWINGS[m.sw?.kind || m.kind || 'fore'];
    if (wait) { const u = smooth(clamp((.75 - flight.meet + clock) / .4, 0, 1)); hand = mixV(hand, S.back[0], u); way = mixV(way, S.back[1], u); o.twist += S.twist[0] * u * .8; if (S === SWINGS.hand) off = mixV(off, hand, u) }
    if (m.sw) { const t = clock - m.sw.t, u = t < -.16 ? 0 : t < 0 ? 1 + t / .16 : 1 + Math.min(1, t / .26), pre = clamp((t + .55) / .36, 0, 1), [h0, w0] = [mixV(hand, S.back[0], smooth(pre)), mixV(way, S.back[1], smooth(pre))]; if (u <= 1) { const q = u * u; hand = mixV(h0, S.hit[0], q); way = mixV(w0, S.hit[1], q); o.twist += lerp(S.twist[0] * smooth(pre), S.twist[1], q) } else { const q = smooth(u - 1); hand = mixV(S.hit[0], S.thru[0], q); if (S !== SWINGS.over) hand.z += Math.sin(q * Math.PI) * .22; way = mixV(S.hit[1], S.thru[1], q); if (S !== SWINGS.over) way.z += Math.sin(q * Math.PI) * .9; o.twist += lerp(S.twist[1], S.twist[2], q) } const r = clamp((t - .32) / .3, 0, 1); if (r) { hand.lerp(V(-.16, 1.05, .4), r); way.lerp(V(.3, .85, .4), r); o.twist *= 1 - r } if (t > .62) m.sw = null; if (S === SWINGS.hand && t < .3) off = T(hand).add(way.clone().normalize().multiplyScalar(-.05)).add(V(.06, .02, 0)); if (S === SWINGS.over && t < -.05) { off = V(.2, 1.85, .4); o.side = -.12 } }
    if (st === 'serve' && m === court(serving)[0] && !m.toss) off = V(.24, 1.08, .32); o.hands = [off, hand]; o.drop = (o.drop || 0) + (m.on ? .05 : 0); way.normalize(); o.wrist = way; a.pose(o); a.hand.quaternion.setFromUnitVectors(V(0, 1, 0), way); m.rk.rotation.y = Math.PI / 2 * (Math.abs(way.x) > .7 ? 0 : .5) ;
  }
  return {
    get panes() { return panes }, men, get state() { return { st, clock, pts, games, rally, meet: flight?.meet, to: flight?.to?.p, server: court(serving)[0].p, over } }, sim, swing: (p, w) => swing(men.get(p), w), camera, scene,
    frame(dt) { W.pace(dt); const n = Math.ceil(dt / .017); for (let i = 0; i < n; i++) sim(dt / n); for (const m of men.values()) animate(m, dt); draw(dt) },
    input(p, d) { const m = men.get(p); if (m && d.k === 'swing') swing(m, clamp(+d.p || 0, 0, 1), clamp(+d.x || 0, -1, 1)) }, dispose() { clearTimeout(say.t); W.r.shadowMap.autoUpdate = true; W.dispose() },
  };
}
