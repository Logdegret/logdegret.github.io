// The host's phone in the menu: every game as a card, and one big button that starts the chosen one.
// d: {games: [{id, title, blurb, hue, min}], sel, count: how many people are here}
const PEOPLE = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="4.6" r="3"/><path d="M2.4 14.4c0-3.6 2.4-5.6 5.6-5.6s5.6 2 5.6 5.6"/></svg>', CUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3.5c0 3.5 1.4 5.2 4 5.4M17 5h3.5c0 3.5-1.4 5.2-4 5.4M12 14v4M8 21h8"/></svg>';
export function pick(d, { root, el, send }) {
  let { sel, count } = d, tour = false;
  const shelf = el('div', 'shelf'), low = el('div', 'chosen'), name = el('h2'), text = el('p'), go = el('button', 'go'), cup = el('button', 'cup'), words = el('span'), face = el('div', 'face'); shelf.setAttribute('role', 'group'); shelf.ariaLabel = 'Games';
  cup.innerHTML = CUP; words.append(el('b', '', 'Tournament'), el('small', '', '5 surprise games, one champion')); cup.append(words); cup.onclick = () => { tour = true; paint() };
  const cards = d.games.map((o, i) => {
    const b = el('button', 'pic'), n = el('span', 'n'); b.style.setProperty('--a', /^#[0-9a-f]{6}$/i.test(o.hue) ? o.hue : '#5cc8ff');
    if (/^[a-z]+$/.test(o.id)) { const im = el('img'); im.alt = ''; im.draggable = false; im.onerror = () => im.remove(); im.src = `assets/shot-${o.id}.webp`; b.append(im) }
    b.append(n, el('b', '', o.title)); b.onclick = () => { tour = false; if (sel !== i) { sel = i; send({ do: 'pick', i }) } paint() }; return [b, n, o];
  });
  shelf.append(el('h1', '', 'Choose a game'), cup, ...cards.map(c => c[0])); low.append(face, name, text, go); root.append(shelf, low); root.classList.add('picking');
  go.onclick = () => { if (tour) send({ do: 'tour' }); else if (count >= d.games[sel].min) send({ do: 'play', i: sel }) };
  function paint() {
    cards.forEach(([b, n, o], i) => { const on = !tour && i === sel, few = count < o.min; b.classList.toggle('on', on); b.classList.toggle('few', few); b.ariaPressed = on; b.ariaLabel = few ? `${o.title}, needs ${o.min} players` : `${o.title}, ${o.min} to 8 players`; n.innerHTML = few ? '' : PEOPLE; n.append(few ? `Needs ${o.min}` : `${o.min}–8`) });
    cup.classList.toggle('on', tour); cup.ariaPressed = tour; const o = d.games[sel], few = !tour && count < o.min;
    picture(); name.textContent = tour ? 'Tournament' : o.title; text.textContent = tour ? 'Points add up over 5 games.' : o.blurb; go.disabled = few; go.textContent = few ? `Needs ${o.min} players` : tour ? 'Start tournament' : 'Play';
  }
  // sideways there is room for its picture beside the button
  function picture() { const i = tour ? -1 : sel; if (face.of === i) return; face.of = i; face.innerHTML = tour ? CUP : ''; face.style.setProperty('--a', tour ? '#0b2c44' : d.games[sel].hue); const im = !tour && cards[sel][0].querySelector('img'); if (im) face.append(im.cloneNode()) }
  const show = () => { const b = cards[sel][0], a = b.getBoundingClientRect(), s = shelf.getBoundingClientRect(); if (a.top < s.top || a.bottom > s.bottom) shelf.scrollTop += a.top - s.top - (s.height - a.height) / 2 };
  paint(); if (sel) show();
  return { set(o) { if (o.count != null) count = o.count; if (Number.isInteger(o.sel) && d.games[o.sel] && o.sel !== sel) { sel = o.sel; tour = false; paint(); show() } else paint() }, stop() { root.classList.remove('picking') } };
}
