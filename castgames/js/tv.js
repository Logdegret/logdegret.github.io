// The TV: makes the room, shows the menu, runs the games and keeps the night's scores.
import { hostRoom, newCode, newId, LOCAL } from './net.js';
import { snd, unlock } from './sound.js';
import { menu, sky } from './menu.js';
const $ = s => document.querySelector(s), ui = $('#ui'), stage = $('#stage'), corner = $('#corner'), q = new URLSearchParams(location.search);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };
const GAMES = [
  { id: 'draw', kind: ['party'], hue: '#7ed957', title: 'Guess the Drawing', blurb: 'One draws, everyone else guesses.', how: 'On your turn, pick a word and draw it on your phone. Everyone else types guesses, and fast ones score more.', min: 2 },
  { id: 'race', kind: ['sport'], hue: '#ff5a3c', title: 'Racing', blurb: 'Three laps, each with your own view.', how: 'Tilt or slide to steer. Hold Gas to go and Brake for the tight corners.', min: 1 },
  { id: 'tennis', kind: ['sport'], hue: '#d7ee4a', title: 'Tennis', blurb: 'Swing your phone like a racket.', how: 'Your player runs by themselves. Swing your phone when the ball reaches you.', min: 1 },
  { id: 'gauntlet', kind: ['party'], hue: '#ffb52e', title: 'The Gauntlet', blurb: 'Quick rounds of nerve and mischief.', how: 'Each round has its own rules and its own controls. Watch the TV, then look at your phone.', min: 1 },
  { id: 'bowling', kind: ['sport'], hue: '#ff7a6b', title: 'Bowling', blurb: 'Swing your phone to roll the ball.', how: 'Line up, then swing your phone like a bowling ball. Twist your wrist to curve it.', min: 1 },
  { id: 'golf', kind: ['sport'], hue: '#6fe07a', title: 'Mini Golf', blurb: 'Putt your way round a garden course.', how: 'Turn to aim, then swing gently to putt. Fewest strokes wins.', min: 1 },
  { id: 'fishing', kind: ['sport'], hue: '#5cc8ff', title: 'Fishing', blurb: 'Cast, feel the bite and reel it in.', how: 'Flick your phone to cast. When it buzzes, pull up fast, then reel it in.', min: 1 },
  { id: 'boats', kind: ['party'], hue: '#4fe0d0', title: 'Boat Battle', blurb: 'Speedboats, big waves and hard bumps.', how: 'Tilt or slide to steer. Ram the other boats off course and stay afloat.', min: 1 },
  { id: 'cooking', kind: ['team'], hue: '#ff9838', title: 'Cooking Rush', blurb: 'One kitchen, too many orders.', how: 'Work together. Chop, stir and serve the dishes before the orders run out of time.', min: 1 },
  { id: 'rhythm', kind: ['team'], hue: '#ff7ad1', title: 'Rhythm', blurb: 'Tap and shake in time with the band.', how: 'Watch your lane on the TV. Tap, hold and shake your phone right on the beat.', min: 1 },
];
const COLORS = [['#f2382f', 'red'], ['#2b7dff', 'blue'], ['#ffc21a', 'yellow'], ['#2fb84f', 'green'], ['#ff7f24', 'orange'], ['#9a4df0', 'purple'], ['#16b8b2', 'teal'], ['#ff6bb0', 'pink']], POINTS = [10, 7, 5, 4, 3, 2, 1, 1];
let code = sessionStorage.getItem('cast-code'), key = sessionStorage.getItem('cast-key'); if (!code || !key) { code = newCode(); key = newId(); keep() }
function keep() { sessionStorage.setItem('cast-code', code); sessionStorage.setItem('cast-key', key) }
const players = new Map(); let room, game = null, n = Date.now(), sel = 0, tour = null, view = 'lobby', raf, runs = 0, home = null;
const names = l => l.map(p => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
const active = () => [...players.values()].filter(p => p.on);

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
function input(p, d) { if (view === 'game') game?.input?.(p, d) }
const tell = (title, text) => { for (const p of active()) pad(p, 'wait', { title, text }) };

// ---------- screens ----------
function joinUrl() { const u = new URL('play.html', location.href); u.search = ''; if (q.get('host')) u.hostname = q.get('host'); u.searchParams.set('r', code); return u.href }
function lobby() {
  view = 'lobby'; corner.hidden = quitter.hidden = true; const people = active();
  if (home?.code !== code || !home.root.isConnected) { stage.replaceChildren(); home = menu({ el, games: GAMES, code, url: joinUrl(), sel, onPick: i => sel = i, onPlay: play, onTour: tournament }); home.code = code; ui.replaceChildren(home.root) }
  home.update(people); tell('You are in', 'Look at the TV. Pick a game on the computer and this phone becomes your controller.');
}
function sheet(title, text, extra) { const s = el('div', 'sheet'); s.append(el('h1', '', title)); if (text) s.append(el('p', '', text)); if (extra) s.append(extra); ui.replaceChildren(s); return s }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function play(i) {
  if (view !== 'lobby' && view !== 'results') return; const o = GAMES[i]; if (active().length < o.min) { snd.bad(); return }
  unlock(); sel = i; view = 'intro'; const c = el('div', 'count', ''), s = sheet(o.title, o.how, c); s.classList.add('dusk'); s.prepend(sky(el)); stage.replaceChildren();
  for (const p of active()) pad(p, 'wait', { title: o.title, text: o.how });
  let mod; try { [mod] = await Promise.all([import(`./games/${o.id}.js`), q.has('fast') ? 0 : sleep(5500)]) } catch (e) { console.error(e); sheet('This game did not load', 'Check the internet connection, then try again.'); await sleep(3500); return lobby() }
  const ps = active(); if (ps.length < o.min) return lobby();
  ui.replaceChildren(); view = 'game'; corner.hidden = false; quitter.hidden = false; corner.className = o.id; corner.replaceChildren('Join with ', el('b', '', code)); let over = false; const run = ++runs, gone = () => run !== runs;
  const ctx = { stage, ui, el, players: ps, pad, padSet, snd, buzz: (p, ms = 40) => p.on && room.send(p.id, { t: 'buzz', ms }), sleep, test: q.has('fast'), get over() { return over },
    // groups: an array of arrays, best first; players who tied share a group
    end(groups, o2 = {}) { if (over || gone()) return; over = true; cancelAnimationFrame(raf); setTimeout(() => { if (gone()) return; try { game?.dispose?.() } catch (e) { console.error(e) } game = null; results(o, groups, o2.title) }, q.has('fast') ? 300 : 1800) } };
  let made; try { made = await mod.start(ctx) } catch (e) { if (gone()) return; console.error(e); sheet('This game could not start', String(e.message || e)); await sleep(4000); game = null; return lobby() }
  if (gone()) { try { made?.dispose?.() } catch (e) { console.error(e) } return }   // quit while it was loading
  game = window.cast.game = made; let last = performance.now(); const loop = now => { if (over || gone() || !game) return; raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; game.frame?.(dt, now / 1000) }; raf = requestAnimationFrame(loop);
}
function ranks(rows) { const r = el('div', 'ranks'); for (const [pos, p, gain, total] of rows) { const d = el('div'), i = el('i', 'dot'); i.style.setProperty('--c', p.color); d.append(el('span', '', pos), i, el('span', '', p.name), el('em', '', gain == null ? '' : `+${gain}`), el('small', '', total == null ? '' : `${total} points`)); r.append(d) } return r }
function results(o, groups, title) {
  view = 'results'; corner.hidden = quitter.hidden = true; let pos = 1; const rows = []; for (const g of groups) { for (const p of g) { const v = POINTS[pos - 1] || 1; p.score += v; rows.push([pos, p, v, p.score]) } pos += g.length }
  const first = groups[0] || [], s = sheet(title || (first.length === 1 ? `${first[0].name} wins` : first.length ? `${names(first)} win` : o.title), '', ranks(rows)); snd.win(); snd.clap(1.5); stage.replaceChildren(); s.classList.add('dusk'); s.prepend(sky(el));
  const next = tour ? tour.shift() : null, bar = el('div', 'foot'); bar.style.margin = '0'; s.append(bar);
  const add = (t, act) => { const b = el('button', bar.children.length ? '' : 'main', t); b.onclick = act; bar.append(b) };
  if (tour) { if (next != null) { add('Next: ' + GAMES[next].title, () => play(next)); add('End the tournament', () => { tour = null; podium() }) } else add('See the podium', () => { tour = null; podium() }) } else { add('Play again', () => play(GAMES.indexOf(o))); add('Choose another game', lobby) }
  const place = ['', '1st', '2nd', '3rd']; for (const [at, p, v] of rows) if (p.on) pad(p, 'wait', { title: `You came ${place[at] || at + 'th'}`, text: `${v} points. Pick what’s next on the computer.` });
}
async function podium() {
  view = 'results'; const all = active().sort((a, b) => b.score - a.score), rows = all.map(p => [1 + all.filter(o => o.score > p.score).length, p, null, p.score]), top = all.filter(p => p.score === all[0]?.score), title = top.length ? `${names(top)} ${top.length > 1 ? 'share' : 'wins'} the tournament` : 'Tournament over';
  let show = null, gone = false; const done = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); show?.dispose(); show = null; for (const p of players.values()) p.score = 0; lobby() };
  const s = sheet(title, '', all.length ? ranks(rows) : null), b = el('button', 'main', 'Back to the games'); s.classList.add('dusk'); s.prepend(sky(el)); b.onclick = done; s.append(b); snd.win(); snd.clap(3); tell('Good game!', 'See the podium on the TV.');
  // the list stays up if the podium can't be shown
  if (all.length) try {
    const box = el('div'); box.style.cssText = 'position:absolute;inset:0'; const made = await (await import('./podium.js')).start({ stage, ui: box, el }, rows); if (gone) return made.dispose();
    show = made; window.cast.game = made; s.classList.remove('dusk'); s.querySelector('.sky').remove(); s.classList.add('finale'); s.querySelector('.ranks').remove(); s.before(box); let last = performance.now(); const loop = now => { if (gone) return; raf = requestAnimationFrame(loop); show.frame(Math.min(.05, (now - last) / 1000)); last = now }; raf = requestAnimationFrame(loop);
  } catch (e) { console.error(e) }
}
function tournament() { if (!active().length) return; unlock(); for (const p of players.values()) p.score = 0; tour = GAMES.map((o, i) => [Math.random(), i]).filter(([, i]) => active().length >= GAMES[i].min).sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1]); play(tour.shift()) }

// moving the mouse during a game shows a way out
const quitter = el('button', 'quit', 'Back to the games'); quitter.hidden = true; quitter.onclick = quit; document.body.append(quitter);
let still; addEventListener('pointermove', () => { document.body.classList.add('mouse'); clearTimeout(still); still = setTimeout(() => document.body.classList.remove('mouse'), 2500) });
function quit() { if (view !== 'game') return; runs++; cancelAnimationFrame(raf); try { game?.dispose?.() } catch (e) { console.error(e) } game = null; tour = null; lobby() }
addEventListener('pointerdown', unlock); addEventListener('keydown', e => { unlock(); if (view === 'lobby') home?.key(e); else if (e.key === 'Escape') quit(); if (e.key === 'f' && view !== 'intro') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}) });
addEventListener('beforeunload', e => { if (view === 'game') e.preventDefault() });
window.cast = { players, get code() { return code }, get view() { return view }, play, podium, room: () => room };
connect(); lobby();
