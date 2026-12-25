// The TV: makes the room, shows the menu, runs the games and keeps the night's scores.
import { hostRoom, newCode, newId, LOCAL } from './net.js';
import { snd, unlock } from './sound.js';
import qr from 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm';
const $ = s => document.querySelector(s), ui = $('#ui'), stage = $('#stage'), corner = $('#corner'), q = new URLSearchParams(location.search);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };
const GAMES = [
  { id: 'draw', title: 'Guess the Drawing', blurb: 'One draws on their phone, everyone else races to guess.', how: 'When it is your turn, pick a word and draw it on your phone. Everyone else types guesses. Faster guesses score more.', min: 2 },
  { id: 'race', title: 'Racing', blurb: 'Three laps in sports cars, each with your own view.', how: 'Tilt or slide to steer. Hold Gas to go and Brake for the tight corners.', min: 1 },
  { id: 'tennis', title: 'Tennis', blurb: 'Swing your phone like a racket.', how: 'Your player runs by themselves. Swing when the ball reaches you: early pulls it across the court, late sends it down the line.', min: 1 },
  { id: 'gauntlet', title: 'The Gauntlet', blurb: 'Quick rounds of nerve, balance, memory and mischief.', how: 'Each round has its own rules and its own controls. Watch the TV, then look at your phone.', min: 1 },
];
const COLORS = [['#d8342b', 'red'], ['#2f74d0', 'blue'], ['#f0b323', 'yellow'], ['#2f9a4b', 'green'], ['#e8782a', 'orange'], ['#8a4fc4', 'purple'], ['#24a6a4', 'teal'], ['#e0669c', 'pink']], POINTS = [10, 7, 5, 4, 3, 2, 1, 1];
let code = sessionStorage.getItem('cast-code'), key = sessionStorage.getItem('cast-key'); if (!code || !key) { code = newCode(); key = newId(); keep() }
function keep() { sessionStorage.setItem('cast-code', code); sessionStorage.setItem('cast-key', key) }
const players = new Map(); let room, game = null, n = Date.now(), sel = 0, tour = null, view = 'lobby', raf, leaderMenu = null;
const names = l => l.map(p => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
const active = () => [...players.values()].filter(p => p.on), leader = () => active()[0];

function connect() {
  room = hostRoom(code, key, {
    state() {}, in() {},
    taken(why) { if (why === 'moved') return sheet('Open in another tab', 'This room moved to another tab.'); code = newCode(); key = newId(); keep(); connect(); if (view === 'lobby') lobby() },
    out(id) { setTimeout(() => { const p = players.get(id); if (p && !room.direct(id) && Date.now() - p.seen > 3500) { p.on = false; if (view === 'lobby') { players.delete(id); lobby() } else game?.left?.(p) } }, 4000) },
    msg(id, d) { let p = players.get(id); if (d.t === 'hi') return hello(id, d); if (!p) return; p.seen = Date.now(); if (d.t === 'in') input(p, d) },
  });
}
function hello(id, d) {
  let p = players.get(id); const fresh = !p;
  if (!p) {
    if (active().length >= 8) return room.send(id, { t: 'ui', n: ++n, mode: 'wait', title: 'All 8 places are taken', text: 'You can join when somebody leaves.' });
    for (const [k, o] of players) if (!o.on && players.size >= 8) { players.delete(k); break }
    const used = new Set([...players.values()].map(o => o.color)), c = COLORS.find(c => !used.has(c[0])) || COLORS[0];
    p = { id, color: c[0], colorName: c[1], score: 0, last: null }; players.set(id, p);
  }
  Object.assign(p, { name: String(d.name || 'Player').slice(0, 12), kid: !!d.kid, on: true, seen: Date.now() });
  room.send(id, { t: 'me', color: p.color, name: p.name });
  if (fresh) snd.join();
  if (view === 'lobby') lobby(); else if (game && fresh) pad(p, 'wait', { title: 'You are in', text: 'You will play in the next game.' }); else if (p.last) room.send(id, p.last); 
  if (game && !fresh) game.back?.(p);
}
function pad(p, mode, o = {}) { const m = { t: 'ui', n: ++n, mode, ...o }; p.last = m; if (p.on) room.send(p.id, m) }
const padSet = (p, o) => p.on && room.send(p.id, { t: 'set', ...o });
function input(p, d) { if (view === 'game') return game?.input?.(p, d); if (d.k === 'pick' && leaderMenu && p === leader()) leaderMenu(d.i) }
// the first player's phone works as the remote, so nobody has to get up to touch the laptop
function remote(title, items, act) { leaderMenu = act; const l = leader(); for (const p of active()) if (p === l) pad(p, 'choose', { title, items }); else pad(p, 'wait', { title: 'Look at the TV', text: `${l.name} is choosing.` }) }

// ---------- screens ----------
function joinUrl() { const u = new URL('play.html', location.href); u.search = ''; if (q.get('host')) u.hostname = q.get('host'); u.searchParams.set('r', code); return u.href }
function lobby() {
  view = 'lobby'; corner.hidden = true; stage.replaceChildren(); const t = el('div', 'table lobby'), c = el('div', 'card'), r = el('div', 'right'), u = joinUrl(), people = active();
  const k = qr(0, 'M'); k.addData(u); k.make(); c.innerHTML = k.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); c.querySelector('svg').setAttribute('aria-label', 'QR code to join');
  c.prepend(el('h2', '', 'Scan to join')); c.querySelector('h2').style.marginBottom = '1rem'; c.append(el('div', 'code', code), el('p', '', 'or open ' + new URL(u).host + new URL(u).pathname));
  if (/^(localhost|127\.)/.test(new URL(u).hostname)) c.append(el('p', 'warn', 'Test address: phones can only join from the published site.'));
  const h = el('h1', '', 'Cast Games'), ppl = el('div', 'people'); for (const p of people) { const x = el('span', 'chip', ''); x.style.setProperty('--c', p.color); x.append(el('i'), el('span', '', p.name)); if (p.kid) x.append(el('small', '', 'extra help')); ppl.append(x) }
  if (!people.length) ppl.append(el('p', '', 'Point your phone’s camera at the code. No app needed.'));
  const g = el('div', 'prints'); GAMES.forEach((o, i) => { const b = el('button', 'print' + (i === sel ? ' on' : '') + (people.length < o.min ? ' no' : '')), im = el('img'); im.src = `assets/shot-${o.id}.webp`; im.alt = ''; im.onerror = () => im.replaceWith(el('div', 'ph')); b.append(im, el('b', '', o.title), el('span', '', people.length < o.min && people.length ? `Needs ${o.min} players` : o.blurb)); b.onclick = () => play(i); g.append(b) });
  const f = el('div', 'foot'), b = el('button', 'main', 'Start a tournament'); b.onclick = tournament; b.disabled = !people.length; f.append(b, el('p', '', people.length ? `${leader().name}’s phone is the remote.` : 'All four games, one podium.')); const cr = el('a', '', 'Credits'); cr.href = 'credits.html'; cr.style.marginLeft = 'auto'; f.append(cr);
  r.append(h, ppl, g, f); t.append(c, r); ui.replaceChildren(t);
  if (people.length) remote('Pick a game', [...GAMES.map(o => o.title), 'Tournament: all four'], i => i === GAMES.length ? tournament() : play(i));
}
function sheet(title, text, extra) { const s = el('div', 'sheet'); s.append(el('h1', '', title)); if (text) s.append(el('p', '', text)); if (extra) s.append(extra); ui.replaceChildren(s); return s }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function play(i) {
  if (view !== 'lobby' && view !== 'results') return; const o = GAMES[i]; if (active().length < o.min) { snd.bad(); return }
  unlock(); sel = i; view = 'intro'; leaderMenu = null; const c = el('div', 'count', ''), s = sheet(o.title, o.how, c); s.classList.add('table'); stage.replaceChildren();
  for (const p of active()) pad(p, 'wait', { title: o.title, text: o.how });
  let mod; try { [mod] = await Promise.all([import(`./games/${o.id}.js`), q.has('fast') ? 0 : sleep(5500)]) } catch (e) { console.error(e); sheet('This game did not load', 'Check the internet connection, then try again.'); await sleep(3500); return lobby() }
  const ps = active(); if (ps.length < o.min) return lobby();
  ui.replaceChildren(); view = 'game'; corner.hidden = false; corner.className = o.id; corner.replaceChildren('Join with ', el('b', '', code)); let over = false;
  const ctx = { stage, ui, el, players: ps, pad, padSet, snd, buzz: (p, ms = 40) => p.on && room.send(p.id, { t: 'buzz', ms }), sleep, test: q.has('fast'), get over() { return over },
    // groups: an array of arrays, best first; players who tied share a group
    end(groups) { if (over) return; over = true; cancelAnimationFrame(raf); setTimeout(() => { try { game?.dispose?.() } catch (e) { console.error(e) } game = null; results(o, groups) }, q.has('fast') ? 300 : 1800) } };
  try { game = await mod.start(ctx) } catch (e) { console.error(e); sheet('This game could not start', String(e.message || e)); await sleep(4000); game = null; return lobby() }
  window.cast.game = game; let last = performance.now(); const loop = now => { if (over || !game) return; raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; game.frame?.(dt, now / 1000) }; raf = requestAnimationFrame(loop);
}
function ranks(rows) { const r = el('div', 'ranks'); for (const [pos, p, gain, total] of rows) { const d = el('div'), i = el('i', 'dot'); i.style.setProperty('--c', p.color); d.append(el('span', '', pos), i, el('span', '', p.name), el('em', '', gain == null ? '' : `+${gain}`), el('small', '', total == null ? '' : `${total} points`)); r.append(d) } return r }
function results(o, groups) {
  view = 'results'; corner.hidden = true; let pos = 1; const rows = []; for (const g of groups) { for (const p of g) { const v = POINTS[pos - 1] || 1; p.score += v; rows.push([pos, p, v, p.score]) } pos += g.length }
  const first = groups[0] || [], s = sheet(first.length === 1 ? `${first[0].name} wins` : first.length ? `${names(first)} win` : o.title, '', ranks(rows)); snd.win(); snd.clap(1.5); stage.replaceChildren(); s.classList.add('table');
  const next = tour ? tour.shift() : null, bar = el('div', 'foot'); bar.style.margin = '0'; s.append(bar);
  const add = (t, act) => { const b = el('button', bar.children.length ? '' : 'main', t); b.onclick = act; bar.append(b); return [t, act] };
  const list = tour ? next != null ? [add('Next: ' + GAMES[next].title, () => play(next)), add('End the tournament', () => { tour = null; podium() })] : [add('See the podium', () => { tour = null; podium() })] : [add('Play again', () => play(GAMES.indexOf(o))), add('Choose another game', lobby)];
  if (active().length) remote('What next?', list.map(x => x[0]), i => list[i]?.[1]());
}
async function podium() {
  view = 'results'; const all = active().sort((a, b) => b.score - a.score), rows = all.map(p => [1 + all.filter(o => o.score > p.score).length, p, null, p.score]), top = all.filter(p => p.score === all[0]?.score), title = top.length ? `${names(top)} ${top.length > 1 ? 'share' : 'wins'} the tournament` : 'Tournament over';
  let show = null, gone = false; const done = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); show?.dispose(); show = null; for (const p of players.values()) p.score = 0; lobby() };
  const s = sheet(title, '', all.length ? ranks(rows) : null), b = el('button', 'main', 'Back to the games'); s.classList.add('table'); b.onclick = done; s.append(b); snd.win(); snd.clap(3); if (all.length) remote('Good game!', ['Back to the games'], done);
  // the list stays up if the podium can't be shown
  if (all.length) try {
    const box = el('div'); box.style.cssText = 'position:absolute;inset:0'; const made = await (await import('./podium.js')).start({ stage, ui: box, el }, rows); if (gone) return made.dispose();
    show = made; window.cast.game = made; s.classList.remove('table'); s.classList.add('finale'); s.querySelector('.ranks').remove(); s.before(box); let last = performance.now(); const loop = now => { if (gone) return; raf = requestAnimationFrame(loop); show.frame(Math.min(.05, (now - last) / 1000)); last = now }; raf = requestAnimationFrame(loop);
  } catch (e) { console.error(e) }
}
function tournament() { if (!active().length) return; unlock(); for (const p of players.values()) p.score = 0; tour = [0, 1, 3, 2].filter(i => active().length >= GAMES[i].min); play(tour.shift()) }

addEventListener('pointerdown', unlock); addEventListener('keydown', e => { unlock(); if (view === 'lobby') { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { sel = (sel + (e.key === 'ArrowRight' ? 1 : 3)) % 4; document.querySelectorAll('.print').forEach((b, i) => b.classList.toggle('on', i === sel)) } else if (e.key === 'Enter' && document.activeElement === document.body) play(sel) } else if (e.key === 'Escape' && view === 'game') { cancelAnimationFrame(raf); try { game?.dispose?.() } catch {} game = null; tour = null; lobby() } if (e.key === 'f' && view !== 'intro') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}) });
addEventListener('beforeunload', e => { if (view === 'game') e.preventDefault() });
window.cast = { players, get code() { return code }, get view() { return view }, play, podium, room: () => room };
connect(); lobby();
