// The phone: joins a room, then shows whichever controller the TV asks for ({t:'ui',mode,...}).
import { joinRoom, newId } from './net.js';
import { inky, COLORS } from './inky.js';
import { pick } from './pick.js';
import { LANGS, isLang, phoneLang } from './langs.js';
const $ = s => document.querySelector(s), pad = $('#pad'), q = new URLSearchParams(location.search);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };
const store = { get: k => { try { return localStorage.getItem('cast-' + k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem('cast-' + k, v) } catch {} } };
let id = q.get('id') || store.get('id'); if (!/^[a-z0-9]{8,40}$/.test(id || '')) { id = newId(); store.set('id', id) }
let room, me = {}, joined = false, motion = false, stop = () => {}, cur = { mode: '' }, feed = null, tvOn = true, linkOn = true, host = {}, editing = false, listening = false, place = '';   // place: the room this phone is in
// iPhones can't vibrate from a web page, so there the controller's edge flashes for the bigger moments
const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); else if ([].concat(ms)[0] >= 40) pad.animate([{ boxShadow: 'inset 0 0 0 9px #fff' }, { boxShadow: 'inset 0 0 0 9px #fff0' }], 320) } catch {} };
// Who is in this tab, so a refresh goes straight back in: the host would otherwise lose their place while typing a name again.
const was = { get: () => { try { return JSON.parse(sessionStorage.getItem('cast-in')) } catch { return null } }, set: v => { try { v ? sessionStorage.setItem('cast-in', JSON.stringify(v)) : sessionStorage.removeItem('cast-in') } catch {} } };
// every button gives a small tick; a button's own buzz comes after this and replaces it
document.addEventListener('click', e => { if (e.target.closest?.('button')) buzz(10) }, true);
// No double-tap zoom when a finger misses a button: some iPhones zoom in spite of touch-action in phone.css. A touch that ends outside a control is
// cancelled, so it never counts as a tap. That also cancels what such a tap does by itself: putting the keyboard away, and the click wake() waits for.
let wake = null;
document.addEventListener('touchend', e => {
  if (!e.cancelable || e.target.closest?.('button:not(:disabled),a,input,select,textarea,label')) return;
  e.preventDefault(); if (document.activeElement?.matches('input,textarea')) document.activeElement.blur(); wake?.();
}, { passive: false });

// ---------- tilt and swing ----------
const tilt = { x: 0, y: 0, a: 0, seen: false }; let onSwing = null, lastSwing = 0, peak = 0, peakAt = 0, dir = 0;
function angle() { return (screen.orientation?.angle ?? window.orientation ?? 0) }
function listen() {
  if (listening) return; listening = true;
  addEventListener('devicemotion', e => {
    const g = e.accelerationIncludingGravity, a = e.acceleration, r = e.rotationRate; if (!g || g.x == null) return;
    tilt.seen = true;
    // which way is down differs between iPhone (gravity reported negative) and Android
    const s = /iPhone|iPad|Mac/.test(navigator.userAgent) ? -1 : 1, an = angle() * Math.PI / 180, gx = s * g.x, gy = s * g.y;
    const x = -(gx * Math.cos(an) - gy * Math.sin(an)) / 9.8, y = (gx * Math.sin(an) + gy * Math.cos(an)) / 9.8;
    tilt.x += (Math.max(-1, Math.min(1, x)) - tilt.x) * .35; tilt.y += (Math.max(-1, Math.min(1, y)) - tilt.y) * .35;
    if (!onSwing) return;
    const now = performance.now(), hard = a?.x != null ? Math.hypot(a.x, a.y, a.z) : Math.abs(Math.hypot(g.x, g.y, g.z) - 9.8), turn = r ? Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) : 0, v = hard + turn / 40;
    if (now - lastSwing < 450) return;
    if (v > 15 && v > peak) { peak = v; peakAt = now; dir = r ? Math.sign(r.gamma || r.alpha || 0) : 0 }
    if (peak && (v < peak * .8 || now - peakAt > 60)) { const p = Math.min(1, (peak - 12) / 32); lastSwing = now; peak = 0; onSwing(p, dir) }
  });
}
// iPhones only allow this from a tap, and only on https pages
async function askMotion(again) {
  try {
    if (typeof DeviceMotionEvent === 'undefined') return;
    if (DeviceMotionEvent.requestPermission) { if (await DeviceMotionEvent.requestPermission() !== 'granted') return }
    listen(); const late = again && !motion; motion = true; if (late && moving()) show(cur); setTimeout(() => { if (!tilt.seen) { motion = false; if (moving()) show(cur) } }, 1200);
  } catch {}
}
const moving = () => ['swing', 'tilt', 'drive', 'custom'].includes(cur.mode);
let lock; const awake = async () => { try { lock = await navigator.wakeLock?.request('screen') } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden && joined) awake() });

// ---------- joining ----------
function message(h, p, button, act) { stop(); stop = () => {}; pad.replaceChildren(); const m = el('div', 'mid'); m.append(el('h1', '', h), el('p', '', p)); if (button) { const b = el('button', 'go', button); b.onclick = act; m.append(b) } pad.append(m) }
// While the join page is open, the TV says which colours are free. This uses its own id, so another tab that is playing isn't disturbed.
let peek = null, peeking = '';
function look(code, used) { if (peek && peeking === code) return; unlook(); if (!/^[A-Z]{4}$/.test(code)) return; peeking = code; const r = peek = joinRoom(code, newId(), { peek: true, ready: () => r.send({ t: 'look', me: id }), msg: d => { if (d.t === 'colors' && Array.isArray(d.used)) used(d.used) }, tv() {}, state() {}, no() {}, video() {} }) }
function unlook() { peek?.close(); peek = null; peeking = '' }
// back: they are already in and only change their name or colour
function joinScreen(note = '', back) {
  if (!back) { was.set(null); editing = false }
  const code = (back && place || q.get('r') || '').toUpperCase(), m = el('div', 'mid'), f = el('form', 'join'); f.autocomplete = 'off';
  f.innerHTML = `<h1>${back ? 'Your name and color' : 'Join the game'}</h1>
    <div><label for="code">Code on the TV</label><input type="text" id="code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" required></div>
    <div><label for="name">Your name</label><input type="text" id="name" maxlength="12" autocomplete="off" spellcheck="false" required></div>
    <div class="lang"><label for="lang">Your language</label><select id="lang" aria-describedby="langmore">${LANGS.map(([k, n]) => `<option value="${k}" lang="${k}">${n}</option>`).join('')}</select><small id="langmore">For words you draw and guess. English answers always count too.</small></div>
    <div class="pick"><span class="lab" id="cl">Your color</span><div class="inks" role="radiogroup" aria-labelledby="cl"></div></div>
    <label class="check"><input type="checkbox" id="kid"><span><b>Give me extra help</b><small>Steering assistance, easier timing and more hints. Good for younger players.</small></span></label>
    <div class="err" role="alert"></div><button class="go">${back ? 'Save' : 'Join'}</button>`;
  if (back) { const x = el('button', '', 'Cancel'); x.type = 'button'; x.onclick = back; f.append(x) }
  f.querySelector('.err').textContent = note; f.querySelector('#code').value = code; f.querySelector('#name').value = back ? me.name : store.get('name') || ''; f.querySelector('#kid').checked = store.get('kid') === '1'; f.querySelector('#lang').value = isLang(store.get('lang')) ? store.get('lang') : phoneLang();
  if (/^[A-Z]{4}$/.test(code)) f.querySelector('#code').parentNode.hidden = true;
  // color: the one shown as chosen. If somebody takes it first, the next free one is chosen instead.
  const inks = f.querySelector('.inks'), err = f.querySelector('.err'); let color = back ? me.color : store.get('color'), used = [], mine = false; if (!COLORS.some(c => c[0] === color)) color = COLORS[0][0];
  const tiles = COLORS.map(([c, name]) => { const b = el('button', 'inkpick'); b.type = 'button'; b.setAttribute('role', 'radio'); b.innerHTML = inky(c); b.append(el('small', '', '')); b.onclick = () => { color = c; mine = true; err.textContent = ''; paint() }; inks.append(b); return [b, c, name] });
  function paint() { if (used.includes(color)) { const free = COLORS.find(c => !used.includes(c[0])); if (free) { if (mine) err.textContent = `Somebody just took ${COLORS.find(c => c[0] === color)[1]}. You can pick another color.`; color = free[0]; mine = false } } for (const [b, c, name] of tiles) { const off = used.includes(c), on = c === color && !off; b.disabled = off; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.ariaLabel = off ? `${name}, taken` : name; b.lastChild.textContent = off ? 'Taken' : name } }
  paint(); const ask = () => look(f.querySelector('#code').value.trim().toUpperCase(), u => { used = u; paint() }); f.querySelector('#code').oninput = ask; ask();
  f.onsubmit = e => {
    e.preventDefault(); const c = f.querySelector('#code').value.trim().toUpperCase(), name = f.querySelector('#name').value.trim(), kid = f.querySelector('#kid').checked, lang = f.querySelector('#lang').value;
    if (!/^[A-Z]{4}$/.test(c)) return f.querySelector('.err').textContent = 'The code is four letters.';
    store.set('name', name); store.set('kid', kid ? '1' : ''); store.set('color', color); store.set('lang', lang); askMotion(); awake(); unlook(); connect(c, name, kid, color, lang);
  };
  m.append(f); pad.replaceChildren(m);
}
function connect(code, name, kid, color, lang) {
  me = {}; editing = false; place = code; was.set({ code, name, kid, color, lang }); message('Joining…', 'Connecting to the TV.');
  const hi = () => { joined = true; room.send({ t: 'hi', name, kid, lang, color: me.color || color }) };
  room?.close();
  room = joinRoom(code, id, {
    ready: hi, msg: got, video: t => { feed = new MediaStream([t]); refeed?.() },
    tv: on => { tvOn = on; status(); if (!on && !joined) message('No TV found', `Nothing is showing the code ${code}. Check the code on the TV.`, 'Try again', () => { room.close(); joinScreen() }) },
    state: ok => { linkOn = ok; status() },
    no: why => { was.set(null); $('#bar').hidden = true; hosted({}); if (why === 'moved') return message('Playing in another tab', 'This phone joined again somewhere else.', 'Play here', () => connect(code, name, kid, color, lang)); joinScreen(why === 'full' ? 'This room is full.' : 'Could not join.') },
  });
}
function status() { $('#link').textContent = !linkOn && !room?.direct() ? 'Reconnecting…' : !tvOn && !room?.direct() ? 'Waiting for the TV…' : '' }
let seen = 0;
function got(d) {
  if (d.t === 'me') { me = d; document.documentElement.style.setProperty('--me', d.color); $('#dot').innerHTML = inky(d.color); $('#who').textContent = d.name; $('#bar').hidden = false; seen = 0; const w = was.get(); if (w) was.set({ ...w, color: d.color }) }
  else if (d.t === 'ui') { if (d.n < seen) return; seen = d.n; $('#self').disabled = !d.edit; if (editing && d.edit) { cur = d; return } editing = false; show(d) }
  else if (d.t === 'host') hosted(d)
  else if (d.t === 'set') { const { t, ...o } = d; Object.assign(cur, o); if (!editing) modes[cur.mode]?.set?.(o) }
  else if (d.t === 'buzz') buzz(d.ms);
  else if (d.t === 'kick') { buzz(150); room.close(); joined = false; was.set(null); hosted({}); cur = { mode: '' }; $('#bar').hidden = true; message('You were removed', 'The person at the TV took you out of this room. Ask them to let you back in.', 'Join again', () => joinScreen()) }
  else if (d.t === 'bye') { room.close(); joined = false; was.set(null); hosted({}); message('The TV closed the room', 'Scan the new code to play again.') }
}
export function show(d) { cur = d; stop(); stop = () => {}; onSwing = null; pad.replaceChildren(); (modes[d.mode] || modes.wait)(d) }
// ---------- the host ----------
// The first person who joined chooses the games. d: {on, name, k: the screen a command belongs to, quit: text for stopping a game, fresh, say}
const command = o => room?.send({ t: 'host', k: host.k, ...o });
function hosted(d) { const k = host.k; host = d; $('#crown').hidden = !d.on; $('#stop').hidden = d.quit == null; if (k !== d.k || d.quit == null) $('#ask').hidden = true; if (d.fresh) { buzz([60, 60, 120]); say('You are the host now') } if (d.say) say(d.say) }
let saying; function say(text) { const s = $('#say'); s.textContent = text; s.hidden = false; clearTimeout(saying); saying = setTimeout(() => s.hidden = true, 3500) }
$('#stop').onclick = () => { $('#askmore').textContent = host.quit || ''; $('#ask').hidden = false };
$('#stay').onclick = () => $('#ask').hidden = true;
$('#quit').onclick = () => { $('#ask').hidden = true; command({ do: 'quit' }) };
$('#self').onclick = () => { editing = true; stop(); stop = () => {}; joinScreen('', () => { editing = false; unlook(); show(cur) }) };
let extra = null;
const press = (b, down, up) => { b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId) } catch {} b.classList.add('down'); buzz(12); down(e) }); const off = () => { if (b.classList.contains('down')) { b.classList.remove('down'); up?.() } }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', e => e.preventDefault()) };

// The game itself on this phone, beside the steering. body holds the panel st; nothing changes until the first picture arrives.
let refeed = null;
function gameView(body, st) {
  const v = el('video', 'view'), b = el('button', 'eye'); let on = store.get('view') !== '0', at = -1, still = 0; v.muted = true; v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  const ask = () => { room?.send({ t: 'view', on: on && !!feed }); b.hidden = !feed; b.textContent = on ? 'Hide view' : 'Show view'; if (!on) body.classList.remove('seen') };
  const link = () => { if (feed && v.srcObject !== feed) v.srcObject = feed; v.play?.().catch(() => {}); ask() };
  b.addEventListener('pointerdown', e => e.stopPropagation()); b.onclick = () => { on = !on; store.set('view', on ? '1' : '0'); link() };
  body.prepend(v); st.append(b); refeed = link; link();
  // if the picture stops coming, the normal controller returns
  const t = setInterval(() => { const live = v.videoWidth > 2 && v.currentTime !== at; at = v.currentTime; still = live ? 0 : still + 1; body.classList.toggle('seen', on && v.videoWidth > 2 && still < 8) }, 250);
  return () => { clearInterval(t); if (refeed === link) refeed = null; v.srcObject = null; room?.send({ t: 'view', on: false }) };
}

// ---------- controllers ----------
const modes = {
  // a game's own controller, js/pads/NAME.js: export function pad(d, api) builds it and returns {set(changes), stop()}, both optional
  async custom(d) {
    extra = null; let mod; try { if (!/^[a-z]+$/.test(d.pad)) return; mod = await import(`./pads/${d.pad}.js`) } catch (e) { console.error(e); if (cur === d) message('This controller did not load', 'Check your connection, then try again.', 'Try again', () => show(d)); return }
    if (cur !== d) return; const mine = extra = mod.pad(d, { root: pad, el, press, buzz, tilt, get motion() { return motion }, onSwing: f => onSwing = f, send: o => room?.send({ t: 'in', ...o }), stream: o => room?.stream({ t: 'in', ...o }), kid: () => store.get('kid') === '1', gameView }) || {};
    stop = () => { if (extra === mine) extra = null; mine.stop?.() };
  },
  wait(d) { const m = el('div', 'mid'), i = el('div', 'hello'); i.innerHTML = inky(me.color); m.append(i, el('h1', '', d.title || 'Look at the TV'), el('p', '', d.text || '')); if (d.rows?.length) { const l = el('dl', 'mine'); for (const [k, v] of d.rows) { const r = el('div'); r.append(el('dt', '', k), el('dd', '', v)); l.append(r) } m.append(l); m.classList.add('told') } if (d.note) m.append(el('p', 'note', d.note)); pad.append(m); if (d.picks?.length) { const l = el('div', 'picks'); d.picks.forEach(([k, label], i) => { const b = el('button', i ? '' : 'go', label); b.onclick = () => command({ do: k, k: d.k }); l.append(b) }); pad.append(l) } if (d.leave) { const b = el('button', '', d.leave); b.onclick = () => room.send({ t: 'in', k: 'skip' }); pad.append(b) } },
  // the host in the menu
  host(d) { const p = modes.host.p = pick(d, { root: pad, el, send: o => command({ k: d.k, ...o }) }); stop = () => { modes.host.p = null; p.stop() } },
  // {title, text, pad} the game is loading; pad: fetch the game's own controller already
  load(d) { const m = el('div', 'mid'), i = el('div', 'hello'), b = el('div', 'bar'); i.innerHTML = inky(me.color); b.append(el('i')); m.setAttribute('role', 'status'); m.append(i, el('h1', '', d.title || ''), el('p', '', d.text || ''), b, el('b', '', 'Loading')); pad.append(m); if (/^[a-z]+$/.test(d.pad || '')) import(`./pads/${d.pad}.js`).catch(() => {}) },
  // {title, text, items:[...], two, once}
  choose(d) {
    if (d.title) pad.append(el('h1', '', d.title)); if (d.text) pad.append(el('p', '', d.text));
    const l = el('div', 'list' + (d.two ? ' two' : ''));
    d.items.forEach((x, i) => { const b = el('button', d.on === i ? 'on' : '', x); b.onclick = () => { buzz(15); room.send({ t: 'in', k: 'pick', i }); if (d.once) { l.querySelectorAll('button').forEach(o => o.disabled = true); b.disabled = false; b.classList.add('on') } }; l.append(b) });
    pad.append(l);
  },
  // {label, off, text} one big button, sent on press and on release
  tap(d) { if (d.text) pad.append(el('p', '', d.text)); const b = el('button', 'big' + (d.off ? ' off' : ''), d.label); press(b, () => { buzz(12); room.send({ t: 'in', k: 'down', at: Date.now() }) }, () => room.send({ t: 'in', k: 'up' })); pad.append(b); modes.tap.b = b },
  // {title, text} type a number or word
  type(d) {
    const f = el('form'); f.style.maxWidth = 'none'; f.innerHTML = '<input type="text" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" maxlength="40" aria-label="Your guess">'; const i = f.firstChild; if (d.num) { i.inputMode = 'numeric'; i.maxLength = 4 } if (d.lang) i.lang = d.lang; if (d.hint) i.placeholder = d.hint;
    const head = el('div', 'word', d.title || ''), feed = el('div', 'feed'); modes.type.head = head; modes.type.feed = feed;
    f.onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (!v) return; room.send({ t: 'in', k: 'text', v }); i.value = ''; if (d.once) show({ mode: 'wait', title: `You said ${v}`, text: 'Look at the TV.' }) };
    const b = el('button', 'go', d.num ? 'Lock it in' : 'Guess'); f.append(b); if (d.num) { pad.append(head); const m = el('div', 'mid'); if (d.text) m.append(el('p', '', d.text)); m.append(f); pad.append(m) } else pad.append(f, head, feed); setTimeout(() => i.focus(), 50);
  },
  draw(d) {
    const word = el('div', 'word', d.word), box = el('div', 'paper'), c = el('canvas'), g = c.getContext('2d'), tools = el('div', 'tools'); pad.append(word, box, tools); box.append(c);
    let ink = d.inks[0], size = 1, strokes = [], s = null, pend = [], t;
    const fit = () => { const w = Math.min(box.clientWidth, box.clientHeight * 4 / 3), dpr = Math.min(2, devicePixelRatio); c.style.width = w + 'px'; c.style.height = w * .75 + 'px'; c.width = w * dpr; c.height = w * .75 * dpr; strokes.forEach(all) };
    const seg = (k, a, b) => { g.strokeStyle = k.c; g.lineCap = g.lineJoin = 'round'; g.lineWidth = d.sizes[k.w] * c.width; g.beginPath(); g.moveTo(a[0] * c.width, a[1] * c.height); g.lineTo(b[0] * c.width, b[1] * c.height); g.stroke() };
    const all = k => k.p.forEach((p, i) => seg(k, k.p[Math.max(0, i - 1)], p));
    const at = e => { const r = c.getBoundingClientRect(), f = v => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000; return [f((e.clientX - r.left) / r.width), f((e.clientY - r.top) / r.height)] };
    const flush = () => { if (pend.length) { room.send({ t: 'in', k: 'pts', p: pend }); pend = [] } };
    c.onpointerdown = e => { if (s) return; e.preventDefault(); c.setPointerCapture(e.pointerId); s = { c: ink, w: size, p: [at(e)], id: e.pointerId }; strokes.push(s); flush(); room.send({ t: 'in', k: 'pen', c: ink, w: size, p: s.p[0] }); all(s) };
    c.onpointermove = e => { if (!s || e.pointerId !== s.id) return; const p = at(e), l = s.p.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) < .003) return; s.p.push(p); pend.push(p); seg(s, l, p) };
    c.onpointerup = c.onpointercancel = e => { if (s && e.pointerId === s.id) { flush(); s = null } };
    t = setInterval(flush, 80);
    const redraw = () => { g.clearRect(0, 0, c.width, c.height); strokes.forEach(all) };
    for (const x of d.inks) { const b = el('button', 'ink' + (x === ink ? ' on' : '')); b.style.background = x; b.ariaLabel = d.names[d.inks.indexOf(x)]; b.onclick = () => { ink = x; tools.querySelectorAll('.ink').forEach(o => o.classList.toggle('on', o === b)) }; tools.append(b) }
    const sz = el('button', 't', 'Thin'); sz.textContent = ['Thin', 'Medium', 'Thick'][size]; sz.onclick = () => { size = (size + 1) % 3; sz.textContent = ['Thin', 'Medium', 'Thick'][size] };
    const un = el('button', 't', 'Undo'); un.onclick = () => { flush(); strokes.pop(); redraw(); room.send({ t: 'in', k: 'undo' }) };
    const cl = el('button', 't', 'Clear'); cl.onclick = () => { flush(); strokes = []; redraw(); room.send({ t: 'in', k: 'clear' }) };
    tools.append(sz, un, cl); fit(); addEventListener('resize', fit); stop = () => { clearInterval(t); removeEventListener('resize', fit) };
  },
  drive(d) {
    const top = el('div', 'row'), how = el('button', '', ''), back = el('button', '', 'Back on track'), body = el('div', 'drive'), st = el('div', 'steer'), wheel = el('div', 'wheel'), pe = el('div', 'pedals'), gas = el('button', 'big gas', 'Gas'), br = el('button', 'big stop', 'Brake');
    let tilting = motion && store.get('steer') !== 'thumb', x = 0, x0 = null, gs = 0, b = 0;
    const label = () => { how.textContent = tilting ? 'Steering: tilt' : 'Steering: thumb'; how.disabled = !motion }; label();
    how.onclick = () => { tilting = !tilting; store.set('steer', tilting ? 'tilt' : 'thumb'); x = 0; label() }; back.onclick = () => room.send({ t: 'in', k: 'reset' });
    press(gas, () => gs = 1, () => gs = 0); press(br, () => b = 1, () => b = 0); if (d.auto) gas.textContent = 'Gas (automatic)';
    st.onpointerdown = e => { st.setPointerCapture(e.pointerId); x0 = e.clientX }; st.onpointermove = e => { if (x0 != null && !tilting) x = Math.max(-1, Math.min(1, (e.clientX - x0) / (st.clientWidth * .24))) }; st.onpointerup = st.onpointercancel = () => { x0 = null; if (!tilting) x = 0 };
    st.append(wheel); pe.append(gas, br); body.append(st, pe); top.append(how, back); pad.append(top, body); const unview = d.view ? gameView(body, st) : () => {};
    let last = '', same = 0; const t = setInterval(() => { if (tilting) { const v = tilt.x * 3; x = Math.abs(v) < .06 ? 0 : Math.max(-1, Math.min(1, v)) } wheel.style.transform = `rotate(${x * 100}deg)`; const m = [Math.round(x * 50) / 50, gs, b], k = m.join(); if (k === last && ++same % 12) return; if (room.stream({ t: 'in', k: 'd', m })) { if (k !== last) same = 0; last = k } }, 33);
    stop = () => { clearInterval(t); unview() };
  },
  // swing the phone like a racket; without motion, swipe
  swing(d) {
    const s = el('div', 'swing'), h = el('h1', '', d.title || ''), p = el('p', '', motion ? 'Hold your phone tightly and swing it like a racket when the ball reaches you.' : 'Swipe up when the ball reaches you. A faster swipe hits harder.'); s.append(h, p); pad.append(s); modes.swing.s = s; modes.swing.h = h;
    const hit = (v, x = 0) => { buzz(30); s.classList.add('hot'); setTimeout(() => s.classList.remove('hot'), 200); room.send({ t: 'in', k: 'swing', p: v, x }) };
    onSwing = motion ? v => hit(v) : null; let a = null;
    s.onpointerdown = e => { s.setPointerCapture(e.pointerId); a = [e.clientX, e.clientY, performance.now()] }; s.onpointermove = e => { if (!a) return; const l = Math.hypot(e.clientX - a[0], e.clientY - a[1]); if (l > 60) { const v = l / Math.max(16, performance.now() - a[2]); hit(Math.min(1, v / 2.5), Math.max(-1, Math.min(1, (e.clientX - a[0]) / l * 1.3))); a = null } }; s.onpointerup = () => a = null;
  },
  // tilt a tray; without motion, drag
  tilt(d) {
    const t = el('div', 'tray'), i = el('i'); t.append(i, el('span', '', motion ? d.text || 'Tilt your phone' : 'Drag to tilt')); pad.append(t); let x = 0, y = 0, base = null, a = null;
    t.onpointerdown = e => { t.setPointerCapture(e.pointerId); a = [e.clientX, e.clientY] }; t.onpointermove = e => { if (a && !motion) { x = Math.max(-1, Math.min(1, (e.clientX - a[0]) / 110)); y = Math.max(-1, Math.min(1, (e.clientY - a[1]) / 110)) } }; t.onpointerup = t.onpointercancel = () => { a = null; if (!motion) x = y = 0 };
    let last = '', same = 0; const v = setInterval(() => { if (motion) { base ??= d.level ? 0 : Math.max(0, Math.min(.7, tilt.y)); x = Math.max(-1, Math.min(1, tilt.x * 2)); y = Math.max(-1, Math.min(1, (tilt.y - base) * 2)) } i.style.transform = `translate(${x * 90}px,${y * 90}px)`; const m = [Math.round(x * 50) / 50, Math.round(y * 50) / 50], k = m.join(); if (k === last && ++same % 12) return; if (room.stream({ t: 'in', k: 't', m })) { if (k !== last) same = 0; last = k } }, 33);
    stop = () => clearInterval(v);
  },
};
modes.host.set = o => modes.host.p?.set(o);
modes.custom.set = o => extra?.set?.(o);
modes.tap.set = d => { const b = modes.tap.b; if (!b) return; if (d.label != null) b.textContent = d.label; if (d.off != null) b.classList.toggle('off', d.off) };
modes.type.set = d => { if (d.title != null) modes.type.head.textContent = d.title; if (d.say) { const x = el('div', '', d.say); modes.type.feed.append(x); while (modes.type.feed.children.length > 5) modes.type.feed.firstChild.remove() } };
modes.swing.set = d => { if (d.title != null) modes.swing.h.textContent = d.title };
const last = was.get(), linked = (q.get('r') || '').toUpperCase();
if (/^[A-Z]{4}$/.test(last?.code || '') && (!linked || linked === last.code)) {
  askMotion(); awake(); if (!motion) { wake = () => { wake = null; if (!motion) askMotion(true) }; addEventListener('click', () => wake?.(), { once: true }) }   // iPhones ask again after a refresh, and only on a tap
  connect(last.code, String(last.name || ''), !!last.kid, last.color, last.lang);
} else joinScreen();
if (!last && q.get('auto')) { document.querySelector('#name').value = q.get('auto'); document.querySelector('#kid').checked = q.has('kid'); if (isLang(q.get('lang'))) document.querySelector('#lang').value = q.get('lang'); document.querySelector('form').requestSubmit() }
