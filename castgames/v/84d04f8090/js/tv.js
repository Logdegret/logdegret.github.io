// The TV: makes the room, shows the menu, runs the games and keeps the night's scores.
import { hostRoom, newCode, newId, LOCAL } from './net.js';
import { snd, unlock, volume as sounds } from './sound.js';
import * as music from './music.js';
import { menu, sky } from './menu.js';
import { inky } from './inky.js';
import { phoneViews } from './view.js';
const $ = s => document.querySelector(s), ui = $('#ui'), stage = $('#stage'), corner = $('#corner'), q = new URLSearchParams(location.search);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };
// own: the game has its own controller in js/pads
const GAMES = [
  { id: 'draw', kind: ['party'], hue: '#7ed957', title: 'Guess the Drawing', blurb: 'One draws, everyone else guesses.', how: 'On your turn, pick a word and draw it on your phone. Everyone else types guesses, and fast ones score more.', min: 2 },
  { id: 'race', kind: ['sport'], hue: '#ff5a3c', title: 'Racing', blurb: 'Three laps, each with your own view.', how: 'Tilt or slide to steer. Hold Gas to go and Brake for the tight corners.', min: 1 },
  { id: 'tennis', kind: ['sport'], hue: '#d7ee4a', title: 'Tennis', blurb: 'Swing your phone like a racket.', how: 'Your player runs by themselves. Swing your phone when the ball reaches you.', min: 1 },
  { id: 'gauntlet', kind: ['party'], hue: '#ffb52e', title: 'The Gauntlet', blurb: 'Quick rounds of nerve and mischief.', how: 'Each round has its own rules and its own controls. Watch the TV, then look at your phone.', min: 1 },
  { id: 'bowling', own: true, kind: ['sport'], hue: '#ff7a6b', title: 'Bowling', blurb: 'Swing your phone to roll the ball.', how: 'Line up, then swing your phone like a bowling ball. Twist your wrist to curve it.', min: 1 },
  { id: 'golf', own: true, kind: ['sport'], hue: '#6fe07a', title: 'Mini Golf', blurb: 'Putt your way round a garden course.', how: 'Turn to aim, then swing gently to putt. Fewest strokes wins.', min: 1 },
  { id: 'fishing', own: true, kind: ['sport'], hue: '#5cc8ff', title: 'Fishing', blurb: 'Cast, feel the bite and reel it in.', how: 'Flick your phone to cast. When it buzzes, pull up fast, then reel it in.', min: 1 },
  { id: 'boats', own: true, kind: ['party'], hue: '#4fe0d0', title: 'Boat Battle', blurb: 'Speedboats, big waves and hard bumps.', how: 'Tilt or slide to steer. Ram the other boats off course and stay afloat.', min: 1 },
  { id: 'cooking', own: true, kind: ['team'], hue: '#ff9838', title: 'Cooking Rush', blurb: 'One kitchen, too many orders.', how: 'Work together. Chop, stir and serve the dishes before the orders run out of time.', min: 1 },
  { id: 'rhythm', own: true, kind: ['team'], hue: '#ff7ad1', title: 'Rhythm', blurb: 'Tap and shake in time with the band.', how: 'Watch your lane on the TV. Tap, hold and shake your phone right on the beat.', min: 1 },
];
const COLORS = [['#f2382f', 'red'], ['#2b7dff', 'blue'], ['#ffc21a', 'yellow'], ['#2fb84f', 'green'], ['#ff7f24', 'orange'], ['#9a4df0', 'purple'], ['#16b8b2', 'teal'], ['#ff6bb0', 'pink']], POINTS = [10, 7, 5, 4, 3, 2, 1, 1];
let code = sessionStorage.getItem('cast-code'), key = sessionStorage.getItem('cast-key'); if (!code || !key) { code = newCode(); key = newId(); keep() }
function keep() { sessionStorage.setItem('cast-code', code); sessionStorage.setItem('cast-key', key) }
const players = new Map(), removed = new Map(); let loading = null, room, game = null, n = Date.now(), sel = 0, tour = null, view = 'lobby', raf, runs = 0, home = null;
const names = l => l.map(p => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
const active = () => [...players.values()].filter(p => p.on);

function connect() {
  room = hostRoom(code, key, {
    state() {}, in() {},
    taken(why) { if (why === 'moved') return sheet('Open in another tab', 'This room moved to another tab.'); code = newCode(); key = newId(); keep(); connect(); if (view === 'lobby') lobby() },
    out(id) { setTimeout(() => { const p = players.get(id); if (p && !room.direct(id) && Date.now() - p.seen > 3500) { p.on = false; if (view === 'lobby') { players.delete(id); lobby() } else game?.left?.(p) } }, 4000) },
    msg(id, d) { let p = players.get(id); if (d.t === 'hi') return removed.has(id) ? room.send(id, { t: 'kick' }) : hello(id, d); if (!p) return; p.seen = Date.now(); if (d.t === 'view') p.view = !!d.on; if (d.t === 'in') input(p, d) },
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
  if (view === 'lobby') lobby(); else {
    if (fresh && view !== 'intro') pad(p, 'wait', { title: 'You are in', text: 'You will play in the next game.' }); else if (p.last && !loading) room.send(id, p.last);
    if (loading) loadPad(p);
  }
  if (game && !fresh) game.back?.(p); people();
}
function pad(p, mode, o = {}) { const m = { t: 'ui', n: ++n, mode, ...o }; p.last = m; if (loading) p.queue = [m]; else if (p.on) room.send(p.id, m) }
const padSet = (p, o) => { const m = { t: 'set', ...o }; if (loading) p.queue?.push(m); else if (p.on) room.send(p.id, m) };
// while a game loads, every phone shows the loading screen; what the game sends meanwhile waits in p.queue
function loadPad(p) { p.queue ||= [{ t: 'ui', mode: 'wait', title: loading.title, text: loading.how }]; if (p.on) room.send(p.id, { t: 'ui', n: ++n, mode: 'load', title: loading.title, text: loading.how, pad: loading.own ? loading.id : '' }) }
function loaded(send) { loading = null; for (const p of players.values()) { const l = p.queue; p.queue = null; if (l && send) { for (const m of l) { if (m.t === 'ui') { m.n = ++n; p.last = m } if (p.on) room.send(p.id, m) } if (p.on) room.send(p.id, { t: 'buzz', ms: 60 }) } } }
const views = phoneViews(() => room, () => active().length);

// ---------- removing players ----------
function kick(p) {
  removed.set(p.id, p.name); room.block(p.id); room.send(p.id, { t: 'kick' }); setTimeout(() => removed.has(p.id) && room.drop(p.id), 600);   // time for the message to arrive
  p.on = false; p.kicked = true; players.delete(p.id); snd.click();
  if (view === 'lobby') lobby(); else if (view !== 'results') { if (!active().length) quit(); else try { game?.left?.(p) } catch (e) { console.error(e) } } people();
}
function allow(id) { removed.delete(id); room.allow(id); home?.gone(removed.size); people() }
let crowd = null; function people() {
  if (!crowd) return; const row = (name, color, label, act) => { const d = el('div'), i = el('span', 'who'), b = el('button', '', label); i.innerHTML = inky(color); b.ariaLabel = `${label}: ${name}`; b.onclick = act; d.append(i, el('b', '', name), b); return d };
  const l = active().map(p => row(p.name, p.color, 'Remove', () => kick(p))), g = [...removed].map(([id, name]) => row(name, '#8fb4cc', 'Let back in', () => allow(id)));
  crowd.replaceChildren(...(l.length ? l : [el('p', '', 'Nobody is here right now.')]), ...(g.length ? [el('h3', '', 'Removed'), ...g] : []));
}
function openPeople() {
  if (crowd) return; const d = el('dialog', 'far people'), row = el('div', 'row'), x = el('button', 'play', 'Done'); crowd = el('div', 'list'); people(); x.onclick = () => d.close(); d.onclose = () => { crowd = null; d.remove(); document.activeElement?.blur() };
  row.append(x); d.append(el('h2', '', 'Players'), el('p', '', 'A removed player can’t come back to this room until you let them in.'), crowd, row); document.body.append(d); d.showModal(); x.focus();
}

function input(p, d) { if (view === 'game') game?.input?.(p, d) }
const tell = (title, text) => { for (const p of active()) pad(p, 'wait', { title, text }) };

// ---------- screens ----------
function joinUrl() { const u = new URL('play.html', location.href); u.search = ''; if (q.get('host')) u.hostname = q.get('host'); u.searchParams.set('r', code); return u.href }
function lobby() {
  music.play('menu');  view = 'lobby'; corner.hidden = quitter.hidden = true; const people = active();
  if (home?.code !== code || !home.root.isConnected) { stage.replaceChildren(); home = menu({ el, games: GAMES, code, url: joinUrl(), sel, onPick: i => sel = i, onPlay: play, onTour: tournament, onPeople: openPeople }); home.code = code; ui.replaceChildren(home.root) }
  home.update(people); home.gone(removed.size); tell('You are in', 'Look at the TV. Pick a game on the computer and this phone becomes your controller.');
}
function sheet(title, text, extra) { const s = el('div', 'sheet'); s.append(el('h1', '', title)); if (text) s.append(el('p', '', text)); if (extra) s.append(extra); ui.replaceChildren(s); return s }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let cover = null; function uncover() { const c = cover; if (!c) return; cover = null; c.classList.add('done'); setTimeout(() => c.remove(), 350) }
function covered(o) { cover?.remove(); const c = cover = el('div', 'sheet dusk loading'), crew = el('div', 'crewline'), bar = el('div', 'bar'); c.setAttribute('role', 'status'); crew.innerHTML = active().map(p => inky(p.color)).join(''); bar.append(el('i')); c.append(sky(el), el('h1', '', o.title), el('p', '', o.how), crew, bar, el('b', '', 'Loading')); document.body.append(c) }
async function play(i) {
  if (view !== 'lobby' && view !== 'results') return; const o = GAMES[i]; if (active().length < o.min) { snd.bad(); return }
  unlock(); sel = i; view = 'intro'; music.play(tour && !tour.length && o.id !== 'rhythm' ? 'final' : o.id); const run = ++runs, gone = () => run !== runs; covered(o); ui.replaceChildren(); stage.replaceChildren(); quitter.hidden = leave.hidden = false;
  loading = o; for (const p of players.values()) p.queue = null; for (const p of active()) loadPad(p);
  const failed = async (h, t, ms) => { loaded(false); uncover(); quitter.hidden = corner.hidden = true; sheet(h, t); tell(h, t); await sleep(ms); if (gone()) return; game = tour = null; lobby() };
  let mod; try { [mod] = await Promise.all([import(`./games/${o.id}.js`), q.has('fast') ? 0 : sleep(5500)]) } catch (e) { if (gone()) return; console.error(e); return failed('This game did not load', 'Check the internet connection, then refresh this page.', 5000) }
  if (gone()) return; const ps = active(); if (ps.length < o.min) { tour = null; loaded(false); uncover(); return lobby() }
  view = 'game'; corner.hidden = false; corner.className = o.id; corner.replaceChildren('Join with ', el('b', '', code)); let over = false;
  const ctx = { stage, ui, el, players: ps, pad, padSet, snd, // soft: a rumble that can be skipped, so it never uses up the room's messages
    buzz: (p, ms = 40, soft) => p.on && !loading && (!soft || room.direct(p.id)) && room.send(p.id, { t: 'buzz', ms }), sleep, view: (p, rect, text) => { const c = stage.querySelector('canvas.gl'); if (c) views.show(p, c, rect, text) }, music: x => gone() || over || music.play(x), hurry: () => gone() || over || music.hurry(), test: q.has('fast'), get over() { return over },
    // groups: an array of arrays, best first; players who tied share a group
    end(groups, o2 = {}) { if (over || gone()) return; over = true; cancelAnimationFrame(raf); views.stop(); setTimeout(() => { if (gone()) return; try { game?.dispose?.() } catch (e) { console.error(e) } game = null; results(o, groups, o2.title) }, q.has('fast') ? 300 : 1800) } };
  let made; try { made = await mod.start(ctx) } catch (e) { if (gone()) return; console.error(e); return failed('This game could not start', String(e.message || e), 4000) }
  if (gone()) { try { made?.dispose?.() } catch (e) { console.error(e) } return }   // quit while it was loading
  game = window.cast.game = made; loaded(true); for (const p of ps) if (!p.on) try { game.left?.(p) } catch (e) { console.error(e) }
  // the first frames are the slow ones, so the loading screen goes away after them
  let last = performance.now(), shown = 0; const loop = now => { if (over || gone() || !game) return; raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; game.frame?.(dt, now / 1000); if (++shown === 3) uncover() }; raf = requestAnimationFrame(loop);
}
const fanfare = async () => { music.play('win'); if (!await music.has('win')) snd.win() };
function ranks(rows) { const r = el('div', 'ranks'); for (const [pos, p, gain, total] of rows) { const d = el('div'), i = el('i', 'dot'); i.style.setProperty('--c', p.color); d.append(el('span', '', pos), i, el('span', '', p.name), el('em', '', gain == null ? '' : `+${gain}`), el('small', '', total == null ? '' : `${total} points`)); r.append(d) } return r }
function results(o, groups, title) {
  view = 'results'; uncover(); groups = groups.map(g => g.filter(p => !p.kicked)).filter(g => g.length); corner.hidden = leave.hidden = true; let pos = 1; const rows = []; for (const g of groups) { for (const p of g) { const v = POINTS[pos - 1] || 1; p.score += v; rows.push([pos, p, v, p.score]) } pos += g.length }
  const first = groups[0] || [], s = sheet(title || (first.length === 1 ? `${first[0].name} wins` : first.length ? `${names(first)} win` : o.title), '', ranks(rows)); fanfare(); snd.clap(1.5); stage.replaceChildren(); s.classList.add('dusk'); s.prepend(sky(el));
  const next = tour ? tour.shift() : null, bar = el('div', 'foot'); bar.style.margin = '0'; s.append(bar);
  const add = (t, act) => { const b = el('button', bar.children.length ? '' : 'main', t); b.onclick = act; bar.append(b) };
  if (tour) { if (next != null) { add('Next: ' + GAMES[next].title, () => play(next)); add('End the tournament', () => { tour = null; podium() }) } else add('See the podium', () => { tour = null; podium() }) } else { add('Play again', () => play(GAMES.indexOf(o))); add('Choose another game', lobby) }
  for (const p of first) if (p.on) room.send(p.id, { t: 'buzz', ms: [90, 60, 90, 60, 250] });
  const place = ['', '1st', '2nd', '3rd']; for (const [at, p, v] of rows) if (p.on) pad(p, 'wait', { title: `You came ${place[at] || at + 'th'}`, text: `${v} points. Pick what’s next on the computer.` });
}
async function podium() {
  view = 'results'; quitter.hidden = true; const all = active().sort((a, b) => b.score - a.score), rows = all.map(p => [1 + all.filter(o => o.score > p.score).length, p, null, p.score]), top = all.filter(p => p.score === all[0]?.score), title = top.length ? `${names(top)} ${top.length > 1 ? 'share' : 'wins'} the tournament` : 'Tournament over';
  let show = null, gone = false; const done = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); show?.dispose(); show = null; for (const p of players.values()) p.score = 0; lobby() };
  const s = sheet(title, '', all.length ? ranks(rows) : null), b = el('button', 'main', 'Back to the games'); s.classList.add('dusk'); s.prepend(sky(el)); b.onclick = done; s.append(b); fanfare(); snd.clap(3); tell('Good game!', 'See the podium on the TV.');
  // the list stays up if the podium can't be shown
  if (all.length) try {
    const box = el('div'); box.style.cssText = 'position:absolute;inset:0'; const made = await (await import('./podium.js')).start({ stage, ui: box, el }, rows); if (gone) return made.dispose();
    show = made; window.cast.game = made; s.classList.remove('dusk'); s.querySelector('.sky').remove(); s.classList.add('finale'); s.querySelector('.ranks').remove(); s.before(box); let last = performance.now(); const loop = now => { if (gone) return; raf = requestAnimationFrame(loop); show.frame(Math.min(.05, (now - last) / 1000)); last = now }; raf = requestAnimationFrame(loop);
  } catch (e) { console.error(e) }
}
function tournament() { if (!active().length) return; unlock(); for (const p of players.values()) p.score = 0; tour = GAMES.map((o, i) => [Math.random(), i]).filter(([, i]) => active().length >= GAMES[i].min).sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1]); play(tour.shift()) }

// moving the mouse during a game shows a way out
const quitter = el('div', 'quit'), leave = el('button', '', 'Back to the games'), who = el('button', '', 'Players'); quitter.hidden = true; leave.onclick = quit; who.onclick = openPeople; quitter.append(leave, who); document.body.append(quitter);
// music and sound volume: in the corner of the menu, and whenever the mouse moves
const mixer = el('div', 'mixer'), knob = el('button', 'knob'), panel = el('div', 'panel'); knob.ariaLabel = 'Music and sound volume'; knob.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.6L12.5 19V5L7.6 9.5z"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.4a8 8 0 0 1 0 11.2" fill="none"/></svg>'; panel.hidden = true;
for (const [name, v] of [['Music', music.volume], ['Sounds', sounds]]) { const l = el('label', '', name), i = el('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = Math.round(v.get() * 100); i.oninput = () => v.set(i.value / 100); if (name === 'Sounds') i.onchange = () => snd.good(); i.onkeydown = e => e.stopPropagation(); l.append(i); panel.append(l) }
knob.onclick = () => { panel.hidden = !panel.hidden; knob.ariaExpanded = !panel.hidden; knob.blur() }; addEventListener('pointerdown', e => { if (!mixer.contains(e.target)) panel.hidden = true }); mixer.append(panel, knob); document.body.append(mixer);
let still; addEventListener('pointermove', () => { document.body.classList.add('mouse'); clearTimeout(still); still = setTimeout(() => document.body.classList.remove('mouse'), 2500) });
function quit() { if (view !== 'game' && view !== 'intro') return; runs++; cancelAnimationFrame(raf); views.stop(); loaded(false); uncover(); try { game?.dispose?.() } catch (e) { console.error(e) } game = null; tour = null; lobby() }
addEventListener('pointerdown', unlock); addEventListener('keydown', e => { unlock(); if (document.querySelector('dialog[open]')) return; if (view === 'lobby') home?.key(e); else if (e.key === 'Escape') quit(); if (e.key === 'f' && view !== 'intro') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}) });
addEventListener('beforeunload', e => { if (view === 'game') e.preventDefault() });
window.cast = { get awake() { return !!lock && !lock.released }, players, music,  get code() { return code }, get view() { return view }, play, podium, room: () => room };
// the computer stays awake while this page is on screen; the browser lets go whenever the page is hidden, so ask again
let lock = null, asking = false; async function awake() { if (document.hidden || asking || lock && !lock.released || !navigator.wakeLock) return; asking = true; try { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => setTimeout(awake, 1000) } catch {} asking = false }
document.addEventListener('visibilitychange', awake); addEventListener('pointerdown', awake); addEventListener('keydown', awake); awake();
connect(); lobby();
