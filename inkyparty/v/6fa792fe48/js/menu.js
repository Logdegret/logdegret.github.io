// The main menu: the game wheel, the crew and the join code. The host chooses on their phone (js/pick.js) and this shows it; the mouse and keyboard work too.
import { inky } from './inky.js';
import qr from 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm';
const FILTERS = [['All', () => true], ['Team up', o => o.kind.includes('team')], ['Free for all', o => !o.kind.includes('team') || o.kind.includes('party')], ['Sports', o => o.kind.includes('sport')], ['On your own', o => o.min === 1]];
const PEOPLE = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="4.6" r="3" /><path d="M2.4 14.4c0-3.6 2.4-5.6 5.6-5.6s5.6 2 5.6 5.6" /></svg>';
export const CROWN = '<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M2 13.6 1 3.8l5 3.6L10 1l4 6.4 5-3.6-1 9.8z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const PUFFS = [[40, 74, 27], [168, 76, 25], [70, 52, 33], [139, 54, 30], [104, 42, 38], [104, 78, 28]];
// one soft silhouette, lit from the upper left, with a blurred highlight on every puff
const cloud = n => { const body = `<rect x="12" y="50" width="182" height="52" rx="26"/>` + PUFFS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  return `<svg class="cloud c${n}" viewBox="0 0 206 112" aria-hidden="true"><defs><linearGradient id="fill${n}" gradientUnits="userSpaceOnUse" x1="70" y1="0" x2="120" y2="106"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f2faff"/><stop offset="1" stop-color="#a9d6f2"/></linearGradient><clipPath id="flat${n}"><rect width="206" height="102"/></clipPath><clipPath id="cut${n}">${body}</clipPath><filter id="soft${n}" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="5.5"/></filter></defs><g clip-path="url(#flat${n})"><g clip-path="url(#cut${n})"><rect width="206" height="112" fill="url(#fill${n})"/><g filter="url(#soft${n})">${PUFFS.map(([x, y, r]) => `<circle cx="${x + r * .22}" cy="${y + r * .3}" r="${r * .92}" fill="#9fcff0" opacity=".3"/><circle cx="${x - r * .2}" cy="${y - r * .3}" r="${r * .66}" fill="#ffffff" opacity=".9"/>`).join('')}</g></g></g></svg>` };
// Inkys ride the clouds
const RIDERS = ['#f2382f', '#ffc21a', '#9a4df0', '#2fb84f'];
export function sky(el) { const s = el('div', 'sky'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = [1, 2, 3, 4].map(n => `<div class="float f${n}">${inky(RIDERS[n - 1], 'rider')}${cloud(n)}</div>`).join(''); return s }

let filter = 0;
export function menu({ el, games, code, url, sel, onPick, onPlay, onTour, onPeople }) {
  const root = el('div', 'menu'), bar = el('div', 'filters'), wheel = el('div', 'wheel'), low = el('div', 'low'); let people = [], list = [], host = null;
  bar.setAttribute('role', 'group'); bar.ariaLabel = 'Kinds of game';
  FILTERS.forEach(([name, test], i) => { const b = el('button', '', name); b.append(el('i', '', games.filter(test).length)); b.onclick = () => { filter = i; layout() }; bar.append(b) });
  const cards = games.map((o, i) => {
    const b = el('button', 'game'), im = el('img'), t = el('b', 'logo'), n = el('span', 'n'), cut = o.title.lastIndexOf(' '); b.style.setProperty('--a', o.hue);
    im.src = `assets/shot-${o.id}.webp`; im.alt = ''; im.draggable = false; im.onerror = () => im.remove(); n.innerHTML = PEOPLE; n.append(`${o.min}–8`);
    if (cut > 0) t.append(o.title.slice(0, cut) + ' ', el('em', '', o.title.slice(cut + 1))); else t.append(el('em', '', o.title));
    b.ariaLabel = o.title; b.append(im, n, t); b.onclick = () => i === sel ? start() : pick(i); wheel.append(b); return b;
  });

  const info = el('section', 'info'), name = el('h1'), blurb = el('p', 'blurb'), frame = el('div', 'frame'), shot = el('img'), how = el('p', 'how'); shot.alt = ''; shot.onerror = () => { shot.onerror = null; shot.src = `assets/shot-${games[sel].id}.webp` };
  frame.append(shot, el('span', '', 'On your phone')); info.append(name, blurb, frame, how);
  const crew = el('section', 'crew'), ch = el('div', 'head'), count = el('span'), slots = el('div', 'slots'), go = el('button', '', 'Play'), wait = el('p', 'wait'), more = el('div', 'more'), tour = el('button', '', 'Tournament'), far = el('button', '', 'Invite friends far away');
  const out = el('button', 'gone'); out.hidden = true; out.onclick = onPeople; ch.append(el('h2', '', 'Your crew'), out, count); go.onclick = start; tour.onclick = onTour; far.onclick = invite; more.append(go, tour, far); crew.append(ch, slots, wait, more);
  const join = el('section', 'join'), card = el('div', 'qr'), k = qr(0, 'M'), copy = el('button', 'code'), u = new URL(url); k.addData(url); k.make(); card.innerHTML = k.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); card.querySelector('svg').setAttribute('aria-label', 'QR code to join');
  copy.append(el('b', '', code)); copy.title = 'Copy the join link'; copy.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(url) } catch { ok = false } note.textContent = ok ? 'Join link copied' : url; setTimeout(() => note.textContent = where, 2500) };
  const where = /^(localhost|127\.)/.test(u.hostname) ? 'Test address: phones can only join the published site.' : `or open ${u.host}${u.pathname}`, note = el('p', 'where', where); join.append(el('h2', '', 'Scan to join'), card, copy, note);
  low.append(info, crew, join); const cr = el('a', 'credits', 'Credits'); cr.href = 'credits.html'; root.append(sky(el), bar, wheel, low, cr);

  function start() { if (people.length >= games[sel].min) onPlay(sel) }
  // chosen on the host's phone
  function choose(i) { if (i === sel) return; sel = i; if (!FILTERS[filter][1](games[i])) filter = 0; layout() }
  function pick(i) { if (i == null || i === sel) return; sel = i; onPick(i); layout() }
  // two rows that wrap round; the chosen game sits large in the middle
  function layout() {
    [...bar.children].forEach((b, i) => { b.classList.toggle('on', i === filter); b.ariaPressed = i === filter }); list = games.map((o, i) => i).filter(i => FILTERS[filter][1](games[i])); if (!list.includes(sel)) { sel = list[0]; onPick(sel) }
    const rows = list.length > 5 ? 2 : 1, cols = Math.ceil(list.length / rows), at = Math.floor(list.indexOf(sel) / rows);
    cards.forEach((c, i) => {
      const p = list.indexOf(i), on = i === sel; c.classList.toggle('on', on); c.hidden = p < 0; c.ariaPressed = on; if (p < 0) return; let d = (Math.floor(p / rows) - at + cols) % cols; if (d > cols / 2) d -= cols; const y = rows === 1 ? 0 : p % rows ? 1 : -1;
      // a card that wraps round to the far side fades instead of flying across the screen
      if (c.d != null && Math.abs(c.d - d) > 2) { c.classList.add('jump'); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.remove('jump'))) } c.d = d;
      c.style.zIndex = on ? 9 : 5 - Math.abs(d); c.style.transform = on ? 'translate(-50%,-50%) scale(1.45)' : `translate(-50%,-50%) translate3d(${d * 13.7}rem,${y * 4.6}rem,${Math.abs(d) * 1.4 - 1}rem) rotateY(${d * -11}deg)`;
    });
    const o = games[sel]; name.textContent = o.title; blurb.textContent = o.blurb; how.textContent = o.how; const src = `assets/pad-${o.id}.webp`; if (!shot.src.endsWith(src)) { shot.onerror = () => { shot.onerror = null; shot.src = `assets/shot-${o.id}.webp` }; shot.src = src } state();
  }
  function state() {
    const o = games[sel], need = o.min - people.length; go.hidden = need > 0; go.ariaLabel = `Play ${o.title}`; tour.hidden = !people.length;
    wait.replaceChildren(...host ? [`${host.name}, choose on your phone`, el('small', '', need > 0 ? `${o.title} needs ${o.min} players` : `You are the host`)] : ['Scan to play', el('small', '', 'The first to join is the host and chooses the games')]);
  }
  function update(p, h) {
    people = p; host = h; count.textContent = `${p.length} of 8`; slots.replaceChildren(...Array.from({ length: 8 }, (_, i) => { const x = p[i], s = el(x ? 'button' : 'div', 'slot' + (x ? ' in' : '')); s.innerHTML = inky(x?.color || '#0000'); if (x) { s.append(el('b', '', x.name)); if (x === host) { const c = el('span', 'host', 'Host'); c.insertAdjacentHTML('afterbegin', CROWN); s.append(c) } if (x.kid) s.append(el('small', '', 'extra help')); s.append(el('i', 'x', '×')); s.title = `Remove ${x.name}`; s.ariaLabel = `Remove ${x.name}`; s.onclick = onPeople } return s })); state();
  }
  function invite() {
    const d = el('dialog', 'far'), l = el('input'), row = el('div', 'row'), b = el('button', 'play', 'Copy link'), x = el('button', '', 'Close'); l.readOnly = true; l.value = url; l.ariaLabel = 'Join link'; l.onfocus = () => l.select();
    b.onclick = async () => { try { await navigator.clipboard.writeText(url); b.textContent = 'Copied' } catch { l.focus() } }; x.onclick = () => d.close(); d.onclose = () => d.remove(); row.append(b, x);
    d.append(el('h2', '', 'Invite friends far away'), el('p', '', 'Start a video call and share this screen, so they can see the game. Then send them this link to open on their phone.'), l, row); root.append(d); d.showModal(); b.focus();
  }
  function key(e) {
    if (root.querySelector('dialog')) return; const p = list.indexOf(sel), rows = list.length > 5 ? 2 : 1, cols = Math.ceil(list.length / rows), h = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (h) pick(list[Math.min(list.length - 1, ((Math.floor(p / rows) + h + cols) % cols) * rows + p % rows)]); else if (/^Arrow(Up|Down)$/.test(e.key) && rows === 2) pick(list[p ^ 1]); else if (e.key === 'Enter' && (document.activeElement === document.body || wheel.contains(document.activeElement))) start(); else return; e.preventDefault(); if (wheel.contains(document.activeElement)) document.activeElement.blur();
  }
  const gone = k => { out.hidden = !k; out.textContent = `${k} removed` };
  layout(); update([]); return { root, update, choose, key, gone };
}
