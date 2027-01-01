// The TV: makes the room, shows the menu, runs the games and keeps the night's scores.
import { hostRoom, newCode, newId, LOCAL } from './net.js';
import { snd, unlock, blocked, volume as sounds } from './sound.js';
import * as music from './music.js';
import { menu, sky } from './menu.js';
import { inky, COLORS } from './inky.js';
import { ranks, table, winners, nth } from './results.js';
import { phoneViews } from './view.js';
import { hosting } from './host.js';
import { isLang } from './langs.js';
const $ = s => document.querySelector(s), ui = $('#ui'), stage = $('#stage'), corner = $('#corner'), q = new URLSearchParams(location.search);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (cls === 'dot') e.innerHTML = inky('inherit'); if (text != null) e.textContent = text; return e };   // a dot is a small Inky in the colour --c
// own: the game has its own controller in js/pads
const GAMES = [
  { id: 'draw', kind: ['party'], hue: '#7ed957', title: 'Guess the Drawing', blurb: 'One draws, everyone else guesses.', how: 'On your turn, pick a word and draw it on your phone. Everyone else types guesses in their own language, and fast ones score more.', min: 2 },
  { id: 'race', kind: ['sport'], hue: '#ff5a3c', title: 'Racing', blurb: 'Three laps, each with your own view.', how: 'Tilt or slide to steer. Hold Gas to go and Brake for the tight corners.', min: 1 },
  { id: 'tennis', kind: ['sport'], hue: '#d7ee4a', title: 'Tennis', blurb: 'Swing your phone like a racket.', how: 'Your player runs by themselves. Swing your phone when the ball reaches you.', min: 1 },
  { id: 'pingpong', own: true, kind: ['sport'], hue: '#ff6f91', title: 'Ping Pong', blurb: 'Fast rallies on a tiny table.', how: 'Swing your phone like a bat when the ball reaches you. Swing left or right to aim.', min: 1 },
  { id: 'gauntlet', kind: ['party'], hue: '#ffb52e', title: 'The Gauntlet', blurb: 'Quick rounds of nerve and mischief.', how: 'Each round has its own rules and its own controls. Watch the TV, then look at your phone.', min: 1 },
  { id: 'bowling', own: true, kind: ['sport'], hue: '#ff7a6b', title: 'Bowling', blurb: 'Swing your phone to roll the ball.', how: 'Line up, then swing your phone like a bowling ball. Twist your wrist to curve it.', min: 1 },
  { id: 'golf', own: true, kind: ['sport'], hue: '#6fe07a', title: 'Mini Golf', blurb: 'Putt your way round a garden course.', how: 'Turn to aim, then swing gently to putt. Fewest strokes wins.', min: 1 },
  { id: 'fishing', own: true, kind: ['sport'], hue: '#5cc8ff', title: 'Fishing', blurb: 'Cast, feel the bite and reel it in.', how: 'Flick your phone to cast. When it buzzes, pull up fast, then reel it in.', min: 1 },
  { id: 'boxing', own: true, kind: ['sport'], hue: '#ff4f6d', title: 'Boxing', blurb: 'Big gloves, wobbly Inkys.', how: 'Punch with your phone. Hold Block to guard, and hit back when they miss.', min: 1 },
  { id: 'brawl', own: true, kind: ['party'], hue: '#5aa9ff', title: 'Sky Brawl', blurb: 'Knock everyone off a floating island.', how: 'Move, jump and hit. Hold Hit for a big punch. The more damage you have, the further you fly.', min: 1 },
  { id: 'baseball', own: true, kind: ['sport'], hue: '#ffd24a', title: 'Home Run', blurb: 'Swing hard and clear the fence.', how: 'Hold your phone like a bat and swing as the ball crosses the plate.', min: 1 },
  { id: 'archery', own: true, kind: ['sport'], hue: '#b18cff', title: 'Archery', blurb: 'Steady hands, windy targets.', how: 'Hold to pull the string back, tilt or drag to aim, then let go.', min: 1 },
  { id: 'boats', own: true, kind: ['party'], hue: '#4fe0d0', title: 'Boat Battle', blurb: 'Speedboats, big waves and hard bumps.', how: 'Tilt or slide to steer. Ram the other boats off course and stay afloat.', min: 1 },
  { id: 'tower', own: true, kind: ['party'], hue: '#ff9a5a', title: 'Inky Tower', blurb: 'Stack the tallest tower.', how: 'A block swings above your tower. Tap to drop it. Whatever hangs over the edge falls off, so aim for the middle.', min: 1 },
  { id: 'rope', own: true, kind: ['party'], hue: '#5fe0a0', title: 'Jump Rope', blurb: 'Jump the giant tentacle together.', how: 'Tap to jump when the tentacle comes round. It gets faster, and sometimes it tries to trick you.', min: 1 },
  { id: 'train', own: true, kind: ['party'], hue: '#8f7bff', title: 'Night Train', blurb: 'Sneak along the roof of a train.', how: 'Hold to walk along the roof. Let go to duck before a tunnel or a sign. First to the engine wins the trip.', min: 1 },
  { id: 'stampede', own: true, kind: ['party'], hue: '#38c6f4', title: 'Inky Stampede', blurb: 'Outrun a giant wave through town.', how: 'You run by yourself. Tap to jump gaps and carts. If the wave gets you, come back as a gull and drop things on the others.', min: 1 },
  { id: 'farm', own: true, kind: ['party'], hue: '#8bd450', title: 'Inky Farm', blurb: 'Grow the biggest harvest in a year.', how: 'Walk with your thumb. One button plants, waters and picks. Carry your crops to the cart and sell them for coins.', min: 1 },
  { id: 'heist', own: true, kind: ['team', 'party'], hue: '#ffc83d', title: 'Treasure Heist', blurb: 'Rob the museum together, quietly.', how: 'Stay out of the torchlight and carry treasure to the exit. Your phone has a secret the others need, so talk!', min: 1 },
  { id: 'splash', own: true, kind: ['party'], hue: '#ff5fa8', title: 'Ink Splash', blurb: 'Cover the page in your own colour.', how: 'Run to leave ink and paint over the others. Dash into people to splash them, and grab what falls from the sky.', min: 1 },
  { id: 'blend', own: true, kind: ['party'], hue: '#a88bff', title: 'Blend In', blurb: 'Hide in the crowd and catch the others.', how: 'You all look like the computers. Walk with your thumb, take coins, and splat anyone who acts like a person.', min: 1 },
  { id: 'cooking', own: true, kind: ['team', 'party'], hue: '#ff9838', title: 'Cooking Rush', blurb: 'Beat the orders in a busy kitchen.', how: 'Walk with your thumb. Next to something, your phone shows what to do: tap it, or swipe to chop, circle to stir and flick to flip.', min: 1 },
  { id: 'soccer', own: true, kind: ['sport', 'team'], hue: '#43c463', title: 'Inky Football', blurb: 'Two teams, one giant ball.', how: 'Run with your thumb. Tap Kick to pass or shoot, and hold it for a big shot. Dash to steal the ball.', min: 1 },
  { id: 'ghost', own: true, kind: ['party'], hue: '#7c6cff', title: 'Ghost House', blurb: 'One ghost that only one phone can see.', how: 'Hunters walk with their thumb and shine a torch. The ghost is invisible on the TV and sneaks up using the map on their phone.', min: 1 },
  { id: 'claw', own: true, kind: ['party'], hue: '#ff6bb0', title: 'Claw Machine', blurb: 'Grab prizes from a giant machine.', how: 'Move your claw with your thumb and tap to drop it. Carry the prize to your chute before it slips or somebody bumps you.', min: 1 },
  { id: 'raft', own: true, kind: ['team'], hue: '#2fb8e8', title: 'River Raft', blurb: 'One raft, everybody paddles.', how: 'You all share one raft. Swipe to paddle on your side, together to go fast and one side to turn. Dodge rocks and grab treasure.', min: 1 },
  { id: 'guess', own: true, kind: ['party'], hue: '#ffcf3f', title: 'Good Guess', blurb: 'How many? How heavy? How long?', how: 'Watch the TV closely, then set your guess on your phone. The closest guess scores most.', min: 1 },
  { id: 'rhythm', own: true, kind: ['team'], hue: '#ff7ad1', title: 'Rhythm', blurb: 'Tap and shake in time with the band.', how: 'Watch your lane on the TV. Tap, hold and shake your phone right on the beat.', min: 1 },
];
const POINTS = [10, 7, 5, 4, 3, 2, 1, 1];
let code = sessionStorage.getItem('cast-code'), key = sessionStorage.getItem('cast-key'); if (!code || !key) { code = newCode(); key = newId(); keep() }
function keep() { sessionStorage.setItem('cast-code', code); sessionStorage.setItem('cast-key', key) }
const players = new Map(), removed = new Map(); let loading = null, room, game = null, n = Date.now(), sel = 0, tour = null, view = 'lobby', raf, runs = 0, home = null;
const names = l => l.map(p => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
const active = () => [...players.values()].filter(p => p.on);
// the first player to join chooses the games on their phone; when they leave, the next one does (js/host.js)
const host = hosting({ here: active, send: (p, m) => room.send(p.id, m), changed() { if (view === 'lobby') lobby(); else if (view === 'results') { choosing(); active().forEach(offer) } } });

function connect() {
  room = hostRoom(code, key, {
    state() {}, in() {},
    taken(why) { if (why === 'moved') return sheet('Open in another tab', 'This room moved to another tab.'); code = newCode(); key = newId(); keep(); connect(); if (view === 'lobby') lobby() },
    out(id) { if (lookers.delete(id)) return; const at = Date.now(); setTimeout(() => { const p = players.get(id); if (p?.on && p.hi < at && !room.direct(id) && Date.now() - p.seen > 3500) { p.on = false; if (view === 'lobby') { players.delete(id); host.check(); lobby(); colors() } else { host.check(); game?.left?.(p) } } }, 4000) },   // hi: when they last said hello, so a phone that already came back stays
    msg(id, d) { if (d.t === 'look') { if (lookers.size < 20 || lookers.has(id)) { lookers.set(id, String(d.me)); colors(id) } return } let p = players.get(id); if (d.t === 'hi') return removed.has(id) ? room.send(id, { t: 'kick' }) : hello(id, d); if (!p) return; p.seen = Date.now(); if (d.t === 'view') p.view = !!d.on; if (d.t === 'in') input(p, d); if (d.t === 'host') host.heard(p, d) },
  });
}
let wantFull = false, leftFull = false;
function hello(id, d) {
  let p = players.get(id); const fresh = !p;
  if (!p) {
    if (active().length >= 8) return room.send(id, { t: 'ui', n: ++n, mode: 'wait', title: 'All 8 places are taken', text: 'You can join when somebody leaves.' });
    for (const [k, o] of players) if (!o.on && players.size >= 8) { players.delete(k); break }
    p = { id, score: 0, wins: 0, log: [], last: null }; paint(p, d.color); players.set(id, p);
  }
  else if (view === 'lobby' || view === 'results') paint(p, d.color);
  if (fresh || !p.on) p.since = Date.now(); if (view === 'lobby') p.last = null;
  Object.assign(p, { name: String(d.name || 'Player').slice(0, 12), kid: !!d.kid, lang: isLang(d.lang) ? d.lang : 'en', on: true, seen: Date.now(), hi: Date.now() });
  room.send(id, { t: 'me', color: p.color, name: p.name }); host.tell(p); host.joined(p);
  if (fresh) { snd.join(); if (!leftFull) { wantFull = true; fill() } }
  if (view === 'lobby') lobby(); else {
    if (view === 'results') offer(p); else if (fresh && view !== 'intro') pad(p, 'wait', { title: 'You are in', text: 'You will play in the next game.' }); else if (p.last && !loading) room.send(id, p.last);
    if (loading) loadPad(p);
  }
  if (game && !fresh) game.back?.(p); people(); colors();
}
// Phones on the join page ask which colours are free: lookers holds their temporary id and the player id they will use.
const lookers = new Map(), taken = me => [...players.values()].filter(o => o.id !== me).map(o => o.color);
function colors(id) { for (const [k, me] of lookers) if (!id || k === id) room.send(k, { t: 'colors', used: taken(me) }) }
// the colour they asked for, or the first free one if somebody else has it
function paint(p, want) { const used = new Set(taken(p.id)), free = COLORS.filter(c => !used.has(c[0])), c = free.find(c => c[0] === want) || free.find(c => c[0] === p.color) || free[0] || COLORS[0]; p.color = c[0]; p.colorName = c[1] }
function pad(p, mode, o = {}) { const m = { t: 'ui', n: ++n, mode, ...o }; p.last = m; if (loading) p.queue = [m]; else if (p.on) room.send(p.id, m) }
const padSet = (p, o) => { const m = { t: 'set', ...o }; if (loading) p.queue?.push(m); else if (p.on) room.send(p.id, m) };
// while a game loads, every phone shows the loading screen; what the game sends meanwhile waits in p.queue
function loadPad(p) { p.queue ||= [{ t: 'ui', mode: 'wait', title: loading.title, text: loading.how }]; if (p.on) room.send(p.id, { t: 'ui', n: ++n, mode: 'load', title: loading.title, text: loading.how, pad: loading.own ? loading.id : '' }) }
function loaded(send) { loading = null; for (const p of players.values()) { const l = p.queue; p.queue = null; if (l && send) { for (const m of l) { if (m.t === 'ui') { m.n = ++n; p.last = m } if (p.on) room.send(p.id, m) } if (p.on) room.send(p.id, { t: 'buzz', ms: 60 }) } } }
const views = phoneViews(() => room, () => active().length);

// ---------- removing players ----------
function kick(p) {
  removed.set(p.id, p.name); room.block(p.id); room.send(p.id, { t: 'kick' }); setTimeout(() => removed.has(p.id) && room.drop(p.id), 600);   // time for the message to arrive
  p.on = false; p.kicked = true; players.delete(p.id); snd.click(); colors(); host.check();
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
  music.play('menu'); hinting();  view = 'lobby'; corner.hidden = quitter.hidden = true; const people = active(); picks = null;
  if (screen !== 'lobby') { screen = 'lobby'; host.screen({ pick(i) { if (Number.isInteger(i) && GAMES[i] && i !== sel) { sel = i; if (host.who.last) host.who.last.sel = i; home.choose(i) } }, play(i) { if (Number.isInteger(i) && GAMES[i]) play(i) }, tour: tournament }) }
  if (home?.code !== code || !home.root.isConnected) { stage.replaceChildren(); home = menu({ el, games: GAMES, code, url: joinUrl(), sel, onPick: i => { sel = i; choice() }, onPlay: play, onTour: tournament, onPeople: openPeople }); home.code = code; ui.replaceChildren(home.root) }
  home.update(people, host.who); home.gone(removed.size); choice(); for (const p of people) if (p !== host.who) pad(p, 'wait', { title: 'You are in', text: host.who ? `${host.who.name} is the host and is choosing a game.` : 'Look at the TV.', edit: true });
}
// the games on the host's phone. While it already shows them, only what changed is sent, so the list doesn't jump back to the top.
const LIST = GAMES.map(({ id, title, blurb, hue, min }) => ({ id, title, blurb, hue, min }));
function choice() {
  const p = host.who, o = { sel, count: active().length }; if (view !== 'lobby' || !p) return;
  if (p.last?.mode === 'host' && p.last.k === host.step) { Object.assign(p.last, o); padSet(p, o) } else pad(p, 'host', { ...o, k: host.step, games: LIST, edit: true });
}
// after a game: the host's phone has the same buttons as the TV, everybody else reads who is choosing
let screen = '', picks = null, line = null;
const after = (p, o) => pad(p, 'wait', { ...o, screen: host.step, ...choices(p) });
const choices = p => p === host.who ? { picks, k: host.step, note: '' } : { picks: null, note: host.who ? `${host.who.name} is choosing what happens next.` : '' };
function offer(p) { const { t, n: _, mode, ...o } = p.last || {}; after(p, o.screen === host.step ? o : { title: 'You are in', text: 'You will play in the next game.' }) }
// the buttons on the TV's results and podium: list is [[name, label, act]]
function choosing(list, bar) {
  if (list) { picks = list.map(([k, label]) => [k, label]); line = el('p', 'chooser'); bar.append(line); list.forEach(([, label, act], i) => { const b = el('button', i ? '' : 'main', label); b.onclick = act; bar.append(b) }); host.screen(Object.fromEntries(list.map(([k, , act]) => [k, () => act()]))) }
  if (line) { line.hidden = !host.who; line.textContent = host.who ? `${host.who.name} chooses on their phone` : '' }
}
function sheet(title, text, extra) { const s = el('div', 'sheet'); s.append(el('h1', '', title)); if (text) s.append(el('p', '', text)); if (extra) s.append(extra); ui.replaceChildren(s); return s }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let cover = null; function uncover() { const c = cover; if (!c) return; cover = null; c.classList.add('done'); setTimeout(() => c.remove(), 350) }
function covered(o) { cover?.remove(); const c = cover = el('div', 'sheet dusk loading'), crew = el('div', 'crewline'), bar = el('div', 'bar'); c.setAttribute('role', 'status'); crew.innerHTML = active().map(p => inky(p.color)).join(''); bar.append(el('i')); c.append(sky(el), el('h1', '', o.title), el('p', '', o.how), crew, bar, el('b', '', 'Loading')); document.body.append(c) }
async function play(i) {
  if (view !== 'lobby' && view !== 'results') return; const o = GAMES[i]; if (active().length < o.min) { snd.bad(); if (host.who) host.tell(host.who, { say: `${o.title} needs ${o.min} players` }); return }
  unlock(); sel = i; view = 'intro'; screen = 'game'; picks = null; host.screen({ quit }, tour ? 'Everybody goes back to the games, and the tournament ends.' : 'Everybody goes back to the games. Nobody gets points for this one.'); hinting(); music.play(tour && !tour.length && o.id !== 'rhythm' ? 'final' : o.id); const run = ++runs, gone = () => run !== runs; covered(o); ui.replaceChildren(); stage.replaceChildren(); quitter.hidden = leave.hidden = false;
  loading = o; for (const p of players.values()) p.queue = null; for (const p of active()) loadPad(p);
  const failed = async (h, t, ms) => { loaded(false); uncover(); quitter.hidden = corner.hidden = true; sheet(h, t); tell(h, t); await sleep(ms); if (gone()) return; game = tour = null; lobby() };
  let mod; try { [mod] = await Promise.all([import(`./games/${o.id}.js`), q.has('fast') ? 0 : sleep(5500)]) } catch (e) { if (gone()) return; console.error(e); return failed('This game did not load', 'Check the internet connection, then refresh this page.', 5000) }
  if (gone()) return; const ps = active(); if (ps.length < o.min) { tour = null; loaded(false); uncover(); return lobby() }
  view = 'game'; corner.hidden = false; corner.className = o.id; corner.replaceChildren('Join with ', el('b', '', code)); let over = false;
  const ctx = { stage, ui, el, players: ps, pad, padSet, snd, // soft: a rumble that can be skipped, so it never uses up the room's messages
    buzz: (p, ms = 40, soft) => p.on && !loading && (!soft || room.direct(p.id)) && room.send(p.id, { t: 'buzz', ms }), sleep, view: (p, rect, text) => { const c = stage.querySelector('canvas.gl'); if (c) views.show(p, c, rect, text) }, music: x => gone() || over || music.play(x), hurry: () => gone() || over || music.hurry(), test: q.has('fast'), get over() { return over },
    // groups: an array of arrays, best first; players who tied share a group. An empty first group means nobody here won.
    // cols: the results table, [[heading, p => number or text or [number, text], {low: fewer is better, f: number => text}]]; note: one line under the title
    end(groups, o2 = {}) { if (over || gone()) return; over = true; const cols = (o2.cols || []).map(([head, get, k = {}]) => { const m = new Map(); for (const p of ps) { let v; try { v = get(p) } catch (e) { console.error(e) } const [n, t] = Array.isArray(v) ? v : [typeof v === 'number' ? v : null, v]; m.set(p, [Number.isFinite(n) ? n : null, t == null || typeof t === 'number' && !Number.isFinite(t) ? '–' : typeof t === 'number' && k.f ? k.f(t) : String(t)]) } return { head, low: !!k.low, m } }); cancelAnimationFrame(raf); views.stop(); setTimeout(() => { if (gone()) return; try { game?.dispose?.() } catch (e) { console.error(e) } game = null; results(o, groups, o2.title, cols, o2.note) }, q.has('fast') ? 300 : 1800) } };
  let made; try { made = await mod.start(ctx) } catch (e) { if (gone()) return; console.error(e); return failed('This game could not start', String(e.message || e), 4000) }
  if (gone()) { try { made?.dispose?.() } catch (e) { console.error(e) } return }   // quit while it was loading
  game = window.cast.game = made; loaded(true); for (const p of ps) if (!p.on) try { game.left?.(p) } catch (e) { console.error(e) }
  // the first frames are the slow ones, so the loading screen goes away after them
  let last = performance.now(), shown = 0; const loop = now => { if (over || gone() || !game) return; raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; game.frame?.(dt, now / 1000); if (++shown === 3) uncover() }; raf = requestAnimationFrame(loop);
}
const fanfare = async () => { music.play('win'); if (!await music.has('win')) snd.win() };
const reset = () => { played = []; for (const p of players.values()) { p.score = p.wins = 0; p.log = [] } };
let played = [];   // the games since the scores were last set to zero
function results(o, groups, title, cols, note) {
  view = 'results'; screen = 'results'; uncover(); corner.hidden = leave.hidden = true;
  const known = () => { const l = [...players.values()].filter(p => p.log.length).sort((a, b) => b.score - a.score); return new Map(l.map(p => [p, 1 + l.filter(x => x.score > p.score).length])) }, before = known(), none = groups[0] && !groups[0].length;
  groups = groups.map(g => g.filter(p => !p.kicked)).filter(g => g.length); let pos = none ? 2 : 1; const rows = [], at = played.push(o.title) - 1;
  for (const g of groups) { for (const p of g) { const v = POINTS[pos - 1] || 1; p.score += v; if (pos === 1) p.wins++; p.log.push({ at, pos, v }); rows.push([pos, p, v]) } pos += g.length }
  const first = none ? [] : groups[0] || [], places = known(), all = [...places.keys()], many = rows.length > 1 || played.length > 1;
  const s = sheet(title || (first.length === 1 ? `${first[0].name} wins` : first.length ? `${names(first)} win` : o.title), note || ''), boards = el('div', 'boards'); s.classList.add('dusk', 'scores'); s.querySelector('h1').prepend(winners(el, first)); s.prepend(sky(el)); s.append(boards);
  boards.append(table(el, o.title, rows, cols)); if (many) boards.append(ranks(el, tour ? `Tournament, game ${played.length} of ${played.length + tour.length}` : 'Overall', all.map(p => ({ p, pos: places.get(p), gain: p.log.at(-1).at === at ? p.log.at(-1).v : 0, up: before.size > 1 && before.has(p) ? before.get(p) - places.get(p) : 0 }))));
  fanfare(); snd.clap(1.5); stage.replaceChildren();
  const next = tour ? tour.shift() : null, bar = el('div', 'foot'); bar.style.margin = '0'; s.append(bar);
  choosing(tour ? next != null ? [['next', 'Next: ' + GAMES[next].title, () => play(next)], ['end', 'End the tournament', () => { tour = null; podium() }]] : [['podium', 'See the podium', () => { tour = null; podium() }]] : [['again', 'Play again', () => play(GAMES.indexOf(o))], ['lobby', 'Choose another game', lobby]], bar);
  for (const p of first) if (p.on) room.send(p.id, { t: 'buzz', ms: [90, 60, 90, 60, 250] });
  for (const [k, p, v] of rows) if (p.on) after(p, { title: rows.length > 1 || none ? `You came ${nth(k)}` : 'Good game!', text: `+${v} points`, rows: [...cols.map(c => [c.head, c.m.get(p)?.[1] ?? '–']), ...many ? [['Overall', `${nth(places.get(p))}, ${p.score} points`]] : []] });
  for (const p of active()) if (p.last?.screen !== host.step) offer(p);
}
async function podium() {
  view = 'results'; screen = 'podium'; quitter.hidden = true; const all = active().sort((a, b) => b.score - a.score), rows = all.map(p => [1 + all.filter(o => o.score > p.score).length, p, null, p.score]), top = all.filter(p => p.score === all[0]?.score), title = top.length ? `${names(top)} ${top.length > 1 ? 'share' : 'wins'} the tournament` : 'Tournament over';
  let show = null, gone = false; const done = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); show?.dispose(); show = null; reset(); lobby() };
  const s = sheet(title), crew = winners(el, top), foot = el('div', 'foot'); s.classList.add('dusk', 'scores'); foot.style.margin = '0'; s.querySelector('h1').prepend(crew); s.prepend(sky(el)); choosing([['done', 'Back to the games', done]], foot); fanfare(); snd.clap(3);
  // every game's points, side by side
  const full = el('div', 'boards'); full.append(table(el, 'All the scores', rows, [...played.map((t, i) => ({ head: t, m: new Map(all.map(p => { const l = p.log.find(l => l.at === i); return [p, l ? [l.v, String(l.v)] : [null, '–']] })) })), { head: 'Games won', m: new Map(all.map(p => [p, [p.wins, String(p.wins)]])) }, { head: 'Total', m: new Map(all.map(p => [p, [p.score, String(p.score)]])) }])); if (all.length) s.append(full); s.append(foot);
  for (const [k, p] of rows) after(p, { title: k === 1 ? 'You won the tournament!' : `You came ${nth(k)}`, text: `${p.score} points in total`, rows: [...p.log.map(l => [played[l.at], `${nth(l.pos)}, +${l.v}`]), ['Games won', String(p.wins)]] });
  // the table stays up if the podium can't be shown
  if (all.length) try {
    const box = el('div'); box.style.cssText = 'position:absolute;inset:0'; const made = await (await import('./podium.js')).start({ stage, ui: box, el }, rows); if (gone) return made.dispose();
    show = made; window.cast.game = made; s.classList.remove('dusk'); s.querySelector('.sky').remove(); crew.remove(); s.classList.add('finale'); full.hidden = true; const see = el('button', '', 'See all the scores'); see.onclick = () => { full.hidden = !full.hidden; box.classList.toggle('behind', !full.hidden); see.textContent = full.hidden ? 'See all the scores' : 'See the podium' }; foot.append(see); s.before(box);
    let last = performance.now(); const loop = now => { if (gone) return; raf = requestAnimationFrame(loop); show.frame(Math.min(.05, (now - last) / 1000)); last = now }; raf = requestAnimationFrame(loop);
  } catch (e) { console.error(e) }
}
function tournament() { if (!active().length) return; unlock(); reset(); tour = GAMES.map((o, i) => [Math.random(), i]).filter(([, i]) => active().length >= GAMES[i].min).sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1]); play(tour.shift()) }

// moving the mouse during a game shows a way out
const quitter = el('div', 'quit'), leave = el('button', '', 'Back to the games'), who = el('button', '', 'Players'); quitter.hidden = true; leave.onclick = quit; who.onclick = openPeople; quitter.append(leave, who); document.body.append(quitter);
// music and sound volume: in the corner of the menu, and whenever the mouse moves
const mixer = el('div', 'mixer'), knob = el('button', 'knob'), panel = el('div', 'panel'); knob.ariaLabel = 'Music and sound volume'; knob.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.6L12.5 19V5L7.6 9.5z"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.4a8 8 0 0 1 0 11.2" fill="none"/></svg>'; panel.hidden = true;
for (const [name, v] of [['Music', music.volume], ['Sounds', sounds]]) { const l = el('label', '', name), i = el('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = Math.round(v.get() * 100); i.oninput = () => v.set(i.value / 100); if (name === 'Sounds') i.onchange = () => snd.good(); i.onkeydown = e => e.stopPropagation(); l.append(i); panel.append(l) }
knob.onclick = () => { panel.hidden = !panel.hidden; knob.ariaExpanded = !panel.hidden; knob.blur() }; addEventListener('pointerdown', e => { if (!mixer.contains(e.target)) panel.hidden = true }); mixer.append(panel, knob); document.body.append(mixer);
let still; addEventListener('pointermove', () => { document.body.classList.add('mouse'); clearTimeout(still); still = setTimeout(() => document.body.classList.remove('mouse'), 2500) });
function quit() { if (view !== 'game' && view !== 'intro') return; runs++; cancelAnimationFrame(raf); views.stop(); loaded(false); uncover(); try { game?.dispose?.() } catch (e) { console.error(e) } game = null; tour = null; lobby() }
// Safari only lets sound start on a finished click, others already when the button goes down
for (const k of ['pointerdown', 'pointerup', 'click', 'touchend']) addEventListener(k, unlock, true);
// Full screen when somebody joins. Browsers only allow it just after a click or key press on this computer, so if it is refused, the next one does it.
// Whoever leaves full screen is not put back into it.
const fullable = !!document.documentElement.requestFullscreen;
function fill(e) { if (wantFull && fullable && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => { if (e) { wantFull = false; hinting() } }); hinting() }
addEventListener('click', fill); addEventListener('keydown', e => { if (e.key !== 'f' && e.key !== 'Escape') fill(e) });
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) wantFull = false; else leftFull = true; hinting() });
const hint = el('div', 'hint'); hint.hidden = true; document.body.append(hint);
function hinting() { const s = blocked(), f = wantFull && fullable && !document.fullscreenElement; hint.hidden = view !== 'lobby' || !s && !f; hint.textContent = s && f ? 'Click for music and full screen' : s ? 'Click for music' : 'Click for full screen' }
addEventListener('cast-sound', hinting); setTimeout(hinting, 1200);
addEventListener('keydown', e => { unlock(); if (document.querySelector('dialog[open]')) return; if (view === 'lobby') home?.key(e); else if (e.key === 'Escape') quit(); if (e.key === 'f' && view !== 'intro') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}) });
addEventListener('beforeunload', e => { if (view === 'game') e.preventDefault() });
window.cast = { get awake() { return !!lock && !lock.released }, players, music,  get code() { return code }, get view() { return view }, get host() { return host.who }, play, podium, room: () => room };
// the computer stays awake while this page is on screen; the browser lets go whenever the page is hidden, so ask again
let lock = null, asking = false; async function awake() { if (document.hidden || asking || lock && !lock.released || !navigator.wakeLock) return; asking = true; try { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => setTimeout(awake, 1000) } catch {} asking = false }
document.addEventListener('visibilitychange', awake); addEventListener('pointerdown', awake); addEventListener('keydown', awake); awake();
connect(); lobby(); unlock();
