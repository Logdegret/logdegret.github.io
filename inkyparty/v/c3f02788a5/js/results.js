// The results on the TV: what everybody did in the game, and the standings so far.
import { inky } from './inky.js';
export const nth = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const who = (el, p) => { const d = el('span', 'who'); d.innerHTML = inky(p.color); return d };
export function winners(el, l) { const c = el('div', 'crewline won'); c.innerHTML = l.map(p => inky(p.color)).join(''); c.hidden = !l.length || l.length > 4; return c }
const board = (el, title, heads, body) => { const s = el('section', 'board'), t = el('table'), h = el('tr'), b = el('tbody'), top = el('thead'); for (const x of heads) { const c = el('th', '', x); c.scope = 'col'; h.append(c) } top.append(h); b.append(...body); t.append(top, b); s.append(el('h2', '', title), t); return s };
// rows: [[place, player]]; cols: [{head, low, m: player -> [number or null, text]}]. The best number in a column is gold, unless everybody has it.
export function table(el, title, rows, cols) {
  return board(el, title, ['', 'Player', ...cols.map(c => c.head)], rows.map(([pos, p], i) => {
    const r = el('tr', pos === 1 ? 'first' : ''), n = el('td', 'name'); r.style.setProperty('--i', i); n.append(who(el, p), el('b', '', p.name)); r.append(el('td', 'pos', pos), n);
    for (const c of cols) { const all = rows.map(x => c.m.get(x[1])).filter(v => v?.[0] != null), v = c.m.get(p) || [null, '–'], best = all.reduce((a, b) => (c.low ? b[0] < a[0] : b[0] > a[0]) ? b : a, all[0]); r.append(el('td', best && v[0] != null && v[1] === best[1] && all.some(x => x[1] !== best[1]) ? 'best' : '', v[1])) }
    return r;
  }));
}
// list: [{p, pos, gain, up}], best first; up: places gained since the last game
export function ranks(el, title, list) {
  return board(el, title, ['', 'Player', 'Won', 'Points'], list.map(({ p, pos, gain, up }, i) => {
    const r = el('tr', pos === 1 ? 'first' : ''), n = el('td', 'name'), k = el('td', 'pos', pos), t = el('td', 'sum'); r.style.setProperty('--i', i); if (up) { const a = el('i', up > 0 ? 'up' : 'down', `${up > 0 ? '▲' : '▼'}${Math.abs(up)}`); a.title = `${up > 0 ? 'Up' : 'Down'} ${Math.abs(up)}`; k.append(a) }
    n.append(who(el, p), el('b', '', p.name)); t.append(el('b', '', p.score)); if (gain) t.append(el('em', '', `+${gain}`)); r.append(k, n, el('td', '', p.wins), t); return r;
  }));
}
