// The rules of Cooking Rush, without any pictures: the kitchen's floor plan, what a chef can do where they stand, the food on the
// fire, the orders, and the computer chefs. cooking.js draws what happens here and passes on what the phones do.
export const TILE = 1.25, REACH = .82, RADIUS = .36, WALK = 4.7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
// parts lie on the plate in this order. need: what the cooks must bring; the rest comes for free with one of those
export const DISHES = {
  salad: { title: 'Salad', base: 'bowl', need: ['lettuce', 'tomato'], parts: ['lettuce', 'tomato', 'cheese'], free: { cheese: 'tomato' } },
  burger: { title: 'Burger', base: 'plate', need: ['bun', 'patty', 'lettuce'], parts: ['bun', 'patty', 'cheese', 'lettuce', 'buntop'], free: { cheese: 'patty', buntop: '*' } },
  soup: { title: 'Soup', base: 'bowl', need: ['soup', 'bread'], parts: ['soup', 'basil', 'bread'], free: { basil: 'soup' } },
  steak: { title: 'Steak', base: 'plate', need: ['steak', 'mushroom'], parts: ['steak', 'mushroom', 'butter', 'basil'], free: { butter: 'steak', basil: '*' } },
  fish: { title: 'Salmon', base: 'plate', need: ['fish', 'lemon'], parts: ['fish', 'lemon', 'basil'], free: { basil: '*' } },
  pancakes: { title: 'Pancakes', base: 'plate', need: ['pancake', 'berries'], parts: ['pancake', 'butter', 'berries', 'syrup'], free: { butter: 'pancake', syrup: '*' } },
  pizza: { title: 'Pizza', base: 'board', need: ['dough', 'cheese', 'mushroom'], parts: ['dough', 'sauce', 'cheese', 'mushroom', 'basil'], free: { sauce: 'dough', basil: 'baked' } },
};
export const PREP = { tomato: 'board', lettuce: 'board', mushroom: 'board', lemon: 'board', patty: 'pan', steak: 'pan', fish: 'pan', pancake: 'pan' };
const NAME = { tomato: 'tomato', lettuce: 'lettuce', mushroom: 'mushrooms', lemon: 'lemon', patty: 'patty', steak: 'steak', fish: 'fish', pancake: 'pancakes', bun: 'bun', bread: 'bread', berries: 'berries', cheese: 'cheese', dough: 'dough', soup: 'soup' };
const MENUS = [['salad', 'burger', 'soup'], ['pancakes', 'fish', 'pizza'], ['salad', 'steak', 'pizza'], ['burger', 'steak', 'salad'], ['fish', 'soup', 'pancakes']];
const FRY = { patty: 5, steak: 6, fish: 5, pancake: 4 }, BAKE = 9, CHOPS = 6, TURNS = 4, SCRUBS = 5;
export const menu = i => MENUS[i % MENUS.length], menus = MENUS.length;

export const ready = it => it?.t === 'food' && it.s !== 2 && (it.s === 1 || !PREP[it.n]);
const vessel = it => it && (it.t === 'plate' || it.t === 'pizza'), burnt = it => !!it && it.s === 2;

// ---------- the floor plan ----------
// Everything stands on a grid. Cookers at the back, food in front, washing up on one side, the serving window on the other
function layout(w, h, dishes, n, mirror) {
  const need = new Set(dishes.flatMap(d => DISHES[d].need)), foods = [...need].map(x => x === 'soup' ? 'tomato' : x).filter((x, i, a) => a.indexOf(x) === i), fry = foods.some(x => PREP[x] === 'pan'), out = [];
  const put = (x, y, kind, o = {}) => out.push({ x: mirror ? w - 1 - x : x, y, kind, ...o }), slots = w - 2, big = n > 4;
  const cook = [...(fry ? Array(big ? 3 : 2).fill('pan') : []), ...(need.has('soup') ? Array(big ? 2 : 1).fill('pot') : []), ...(need.has('dough') ? Array(big ? 2 : 1).fill('oven') : [])];
  // spread the crates over the front, the ones that don't fit go beside the cookers
  const front = Array(slots).fill(null), back = Array(slots).fill(null), m = Math.min(foods.length, slots); for (let i = 0; i < m; i++) front[Math.floor((i + .5) * slots / m)] = foods[i]; const s0 = Math.floor((slots - cook.length) / 2); cook.forEach((c, i) => back[s0 + i] = c); foods.slice(m).forEach(f => { const i = back.lastIndexOf(null); back[i] = '+' + f });
  back.forEach((c, i) => c?.[0] === '+' ? put(i + 1, 0, 'crate', { n: c.slice(1) }) : put(i + 1, 0, c || 'counter')); front.forEach((f, i) => f ? put(i + 1, h - 1, 'crate', { n: f }) : put(i + 1, h - 1, 'counter'));
  const L = h > 6 ? ['counter', 'plates', 'sink', 'counter', 'counter'] : ['counter', 'plates', 'sink', 'counter'], R = h > 6 ? ['ext', 'counter', 'serve', 'serve', 'bin'] : ['ext', 'serve', 'serve', 'bin']; L.forEach((k, i) => put(0, i + 1, k)); R.forEach((k, i) => put(w - 1, i + 1, k)); for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) put(x, y, 'corner');
  const isle = []; for (let x = 2; x <= w - 3; x++) if (w < 11 || x !== (w - 1) / 2) isle.push(x); const boards = Math.min(isle.length, n <= 2 ? 2 : n <= 4 ? 3 : 4, w < 9 ? 2 : 9); isle.forEach((x, i) => put(x, 3, Array.from({ length: boards }, (_, b) => Math.floor((b + .5) * isle.length / boards)).includes(i) ? 'board' : 'counter')); return out;
}

export function create({ mode, crews, dishes, secs, slow = 1, pace = 1, emit = () => {}, random = Math.random }) {
  const rnd = (a, b) => a + random() * (b - a), kitchens = [], chefs = [], seq = []; let clock = 0, ids = 0, open = false, over = false;
  // both kitchens of a team race get the same orders in the same order
  const nth = i => { while (seq.length <= i) { const l = [...dishes]; if (seq.length) for (let a = l.length; a--;) { const b = Math.floor(random() * (a + 1)); [l[a], l[b]] = [l[b], l[a]] } if (seq.length && l[0] === seq.at(-1)) l.push(l.shift()); seq.push(...l) } return seq[i] };
  const two = crews.length > 1, W = two ? 7 : crews[0].length <= 2 ? 9 : crews[0].length <= 4 ? 11 : 13, H = two || crews[0].length > 2 ? 7 : 6;
  crews.forEach((crew, ki) => {
    const n = crew.length, ox = two ? (ki ? 1 : -1) * (W * TILE / 2 + .55) : 0, k = { i: ki, ox, w: W, h: H, crew: [], orders: [], score: 0, served: 0, missed: 0, given: 0, next: 0, clean: clamp(n + 2, 3, 6), dirty: 0, back: [], prog: 0, grid: [], cap: n <= 1 ? 2 : n <= 3 || two ? 3 : n <= 5 ? 4 : 5, wait: (n <= 1 ? 88 : n === 2 ? 78 : 70) * slow, gap: 30 / (.3 + .7 * n) + 2.5 };
    k.st = layout(W, H, dishes, n, two && ki).map((s, i) => ({ ...s, i, k, X: ox + (s.x - (W - 1) / 2) * TILE, Z: (s.y - (H - 1) / 2) * TILE, item: null, prog: 0, t: 0, side: 0, fire: 0, age: 0, smoke: 0, has: s.kind === 'ext' })); for (const s of k.st) (k.grid[s.y] ||= [])[s.x] = s; k.ext = k.st.find(s => s.kind === 'ext');
    kitchens.push(k); const free = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!k.grid[y][x]) free.push([x, y]);
    crew.forEach((p, i) => { const [x, y] = free.filter(f => f[1] === (i % 2 ? 4 : 2))[Math.floor((i + .5) * (W - 2) / n)] || free[i], c = { p, k, i: chefs.length, x: ox + (x - (W - 1) / 2) * TILE, z: (y - (H - 1) / 2) * TILE, dir: 0, vx: 0, vz: 0, sx: 0, sy: 0, hold: null, st: null, bot: !!p.bot, auto: !!p.bot, pace: p.bot ? p.pace || pace : 1, fx: 0, fy: 0, at: -9, act: '', spray: -9, goal: null, think: rnd(0, .4), pause: 0, joy: 0, pts: 0, n: { serve: 0, chop: 0, cook: 0, wash: 0, fire: 0 } }; k.crew.push(c); chefs.push(c) });
  });

  // ---------- what a chef can do at a station ----------
  const plateFor = parts => dishes.filter(d => d !== 'pizza' && parts.every(p => DISHES[d].need.includes(p))), fits = (v, n) => !v.parts.includes(n) && (v.t === 'pizza' ? v.s === 0 && DISHES.pizza.need.includes(n) : plateFor([...v.parts, n]).length > 0);
  const whole = v => v.t === 'pizza' ? v.parts.length === 3 ? 'pizza' : null : plateFor(v.parts).find(d => DISHES[d].need.length === v.parts.length) || null, isDone = v => vessel(v) && !!whole(v) && (v.t !== 'pizza' || v.s === 1);
  const lacks = v => { const d = v.t === 'pizza' ? 'pizza' : plateFor(v.parts)[0]; return d ? DISHES[d].need.filter(p => !v.parts.includes(p)) : [] }, food = (n, s = 0) => n === 'dough' ? { t: 'pizza', parts: ['dough'], s: 0, id: ++ids } : { t: 'food', n, s, id: ++ids }, touch = it => { it.v = (it.v || 0) + 1; return it };
  const clear = st => { const it = st.item; st.item = null; st.t = st.prog = st.side = st.smoke = 0; return it }, need = (st, c) => (st.kind === 'pot' ? TURNS : st.kind === 'sink' ? SCRUBS : CHOPS) * (c.p.kid ? .6 : 1);
  function options(c, st) {
    const h = c.hold, it = st.item, k = c.k, tap = (l, pic, run) => ({ a: 'tap', l, pic, run }), no = (l, pic = '') => ({ a: 'no', l, pic }), take = () => tap(burnt(it) ? 'Take out the burnt food' : it.t === 'ext' ? 'Take the extinguisher' : it.t === 'plate' ? 'Take the plate' : it.t === 'pizza' ? 'Take the pizza' : `Take the ${NAME[it.n]}`, it, () => { c.hold = clear(st) });
    if (st.fire > 0) return h?.t === 'ext' ? { a: 'spray', l: 'Put out the fire', pic: 'ext' } : no('Fire! Get the extinguisher', 'ext');
    if (h?.t === 'ext') return st.kind === 'ext' ? tap('Put it back', 'ext', () => { c.hold = null; st.has = true }) : st.kind === 'counter' && !it ? tap('Put it down', 'ext', () => { st.item = h; c.hold = null }) : null;
    const add = (v, n, from) => { touch(v).parts.push(n); from?.(); c.pts += 1; emit('add', c, st) }, addTo = n => tap(`Add the ${NAME[n]}`, n, () => add(h, n, () => it && !st.n && clear(st)));
    const why = f => burnt(f) ? 'That is burnt' : PREP[f.n] === 'board' ? 'Chop it first' : PREP[f.n] === 'pan' ? 'Fry it first' : 'That does not go together';
    switch (st.kind) {
      case 'crate':
        if (!h) return tap(`Take ${NAME[st.n]}`, st.n, () => { c.hold = food(st.n) }); if (h.t === 'food' && h.n === st.n && !h.s) return tap('Put it back', st.n, () => { c.hold = null }); if (vessel(h) && h.s !== 2 && !PREP[st.n] && fits(h, st.n)) return addTo(st.n); return no('Your hands are full');
      case 'plates':
        if (!h) return k.clean ? tap('Take a plate', 'plate', () => { k.clean--; c.hold = { t: 'plate', parts: [], id: ++ids } }) : no(k.dirty ? 'Wash some plates first' : 'No plates left', 'wash'); if (h.t === 'plate') return h.parts.length ? no(isDone(h) ? 'Take it to the window' : 'The clean plates go here') : tap('Put it back', 'plate', () => { k.clean++; c.hold = null });
        if (h.t === 'food' && ready(h) && plateFor([h.n]).length) return k.clean ? tap('Put it on a plate', h.n, () => { k.clean--; c.hold = { t: 'plate', parts: [h.n], id: ++ids }; c.pts++; emit('add', c, st) }) : no('Wash some plates first', 'wash'); return no(h.t === 'food' ? why(h) : 'No plate needed');
      case 'sink': return k.dirty ? { a: 'scrub', l: 'Wash the plate', pic: 'wash', done: st.prog } : h ? no('Nothing to wash') : null;
      case 'serve': {
        if (!h) return null; if (h.t === 'food') return no('Put it on a plate first', 'plate'); const d = whole(h); if (!d || burnt(h)) return no(burnt(h) ? 'That is burnt' : h.parts.length ? `It still needs ${lacks(h).map(x => NAME[x]).join(' and ')}` : 'The plate is empty', lacks(h)[0] || ''); if (!isDone(h)) return no('Bake it first', 'd-pizza');
        const o = k.orders.filter(o => o.dish === d).sort((a, b) => a.left - b.left)[0]; return o ? tap('Serve it!', 'd-' + d, () => serve(c, o)) : no('Nobody ordered that now', 'd-' + d);
      }
      case 'bin': if (!h) return null; return h.t === 'plate' ? h.parts.length ? tap('Empty the plate', 'bin', () => { h.parts = []; touch(h); emit('bin', c, st) }) : no('Keep the plate') : tap('Throw it away', 'bin', () => { c.hold = null; emit('bin', c, st) });
      case 'ext': return !h ? st.has ? tap('Take the extinguisher', 'ext', () => { st.has = false; c.hold = { t: 'ext', id: ++ids } }) : null : no('Your hands are full');
      case 'board':
        if (!it) return !h ? null : h.t === 'food' && PREP[h.n] === 'board' && !h.s ? tap('Put it on the board', h.n, () => { st.item = h; st.prog = 0; c.hold = null }) : no(h.t === 'food' && !h.s && PREP[h.n] === 'pan' ? 'That goes in the pan' : 'The board is for chopping'); if (!it.s) return { a: 'chop', l: `Chop the ${NAME[it.n]}`, pic: it.n, done: st.prog }; break;
      case 'pan':
        if (!it) return !h ? null : h.t === 'food' && PREP[h.n] === 'pan' && !h.s ? tap('Put it in the pan', h.n, () => { st.item = h; st.t = st.side = st.smoke = 0; c.hold = null; emit('fry', c, st) }) : no(h.t === 'food' && !h.s && PREP[h.n] === 'board' ? 'That goes on the board' : 'That does not go in the pan'); if (!it.s) return !st.side && st.t >= FRY[it.n] ? { a: 'flip', l: `Flip the ${NAME[it.n]}`, pic: it.n } : { a: 'wait', l: 'Frying', pic: it.n }; break;
      case 'pot':
        if (!it) return !h ? null : h.t === 'food' && h.n === 'tomato' && h.s === 1 && dishes.includes('soup') ? tap('Put it in the pot', 'tomato', () => { st.item = { t: 'food', n: 'soup', s: 0, id: h.id }; st.t = st.prog = st.smoke = 0; c.hold = null; emit('plop', c, st) }) : no(h.t === 'food' && h.n === 'tomato' && !h.s ? 'Chop it first' : 'Soup needs chopped tomato', 'tomato'); if (!it.s) return { a: 'stir', l: 'Stir the soup', pic: 'soup', done: st.prog }; if (it.s === 1 && h?.t !== 'plate') return no(h ? 'Bring a plate for the soup' : 'Fetch a plate for the soup', 'plate'); break;
      case 'oven':
        if (!it) return !h ? null : h.t !== 'pizza' ? no('The oven is for pizza') : h.s ? no('It is baked already') : whole(h) ? tap('Bake the pizza', 'd-pizza', () => { st.item = h; st.t = st.smoke = 0; c.hold = null; emit('bake', c, st) }) : no(`It still needs ${lacks(h).map(x => NAME[x]).join(' and ')}`, lacks(h)[0]); if (!it.s) return { a: 'wait', l: 'Baking', pic: 'd-pizza' }; break;
      case 'counter': if (!it) return h ? tap('Put it down', h, () => { st.item = h; c.hold = null }) : null; break; default: return null;
    }
    // something lies here that can be picked up, or joined with what is in hand
    if (!h) return take(); if (vessel(h) && !burnt(h) && ready(it) && fits(h, it.n)) return addTo(it.n); if (vessel(it) && !burnt(it) && h.t === 'food') { if (ready(h) && fits(it, h.n)) return tap(`Add the ${NAME[h.n]}`, h.n, () => { add(it, h.n); c.hold = null }); return no(why(h)) } if (h.t === 'plate' && it.t === 'food' && !ready(it)) return no(why(it)); return no('Your hands are full');
  }
  const verb = (c, st = c.st) => { if (!st) return null; const v = options(c, st); if (v) { v.id = st.i + v.a + v.l; v.st = st } return v };
  function serve(c, o) {
    const k = c.k, d = o.dish, pay = 20 + Math.round(10 * clamp(o.left / o.limit, 0, 1)); if (c.hold.t === 'plate') k.back.push(clock + 4); c.hold = null; k.orders.splice(k.orders.indexOf(o), 1); k.score += pay; k.served++; c.n.serve++; c.pts += mode === 'solo' ? pay : 8; if (mode === 'solo') c.pay = (c.pay || 0) + pay; c.joy = 1.2; emit('serve', c, null, { o, pay, d }); if (k.orders.length < 2) k.next = Math.min(k.next, clock + 1.5);
  }
  // a tap on the phone's button. The button may have changed on the way here, then the old one still counts for a moment
  function act(c, id) { if (over) return false; let v = verb(c); if (id && v?.id !== id) v = c.was && c.was.id === id && clock - c.wasAt < .35 ? verb(c, c.was.st) : null; if (!v) return false; if (v.a === 'no') { emit('no', c, v.st, { text: v.l }); return false } if (v.a !== 'tap') return false; v.run(); c.act = 'tap'; c.at = clock; emit('tap', c, v.st); return true }
  // a movement of the thumb: chops, turns, strokes or a flip
  function move(c, a, amount) {
    const v = verb(c); if (over || !v || v.a !== a) return false; const st = v.st, k = c.k; c.act = a; c.at = clock; if (a === 'flip') { const good = st.t - FRY[st.item.n] < 2.2; st.side = 1; st.t = 0; c.n.cook++; c.pts += good ? 4 : 2; emit('flip', c, st, { good }); return true }
    if (a === 'spray') { c.spray = clock + .5; return true } const size = need(st, c); st.prog += clamp(amount, 0, 1.5) / size; emit(a, c, st);
    if (st.prog >= .995) { st.prog = 0; if (a === 'chop') { touch(st.item).s = 1; c.n.chop++; c.pts += 3 } else if (a === 'stir') { st.item.s = 1; st.t = 0; c.n.cook++; c.pts += 4 } else { k.dirty--; k.clean++; c.n.wash++; c.pts += 3 } emit(a + 'ed', c, st) } return true;
  }

  // ---------- walking ----------
  const cell = c => [clamp(Math.round((c.x - c.k.ox) / TILE + (W - 1) / 2), 1, W - 2), clamp(Math.round(c.z / TILE + (H - 1) / 2), 1, H - 2)], gapTo = (c, s) => hyp(Math.max(0, Math.abs(c.x - s.X) - TILE / 2), Math.max(0, Math.abs(c.z - s.Z) - TILE / 2));
  function walk(c, dt) {
    let x = c.sx, z = -c.sy; const l = hyp(x, z), sp = WALK * (c.auto ? .86 * c.pace : 1) * (c.hold?.t === 'ext' ? .92 : 1); if (l > 1) { x /= l; z /= l } const f = Math.min(1, dt * 13); c.vx += (x * sp - c.vx) * f; c.vz += (z * sp - c.vz) * f; if (l > .15) { const a = Math.atan2(x, z); let q = a - c.dir; q -= Math.round(q / (2 * Math.PI)) * 2 * Math.PI; c.dir += q * Math.min(1, dt * 15) }
    for (const o of c.k.crew) if (o !== c) { const dx = c.x - o.x, dz = c.z - o.z, d = hyp(dx, dz) || .01, R = RADIUS * 1.9; if (d < R) { const q = (R - d) * dt * 5; c.x += dx / d * q + (c.i > o.i ? .002 : -.002); c.z += dz / d * q } } c.x += c.vx * dt; c.z += c.vz * dt;
    const [cx, cy] = cell(c); for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) { const s = c.k.grid[y]?.[x]; if (!s) continue; const h = TILE / 2, nx = clamp(c.x, s.X - h, s.X + h), nz = clamp(c.z, s.Z - h, s.Z + h); let dx = c.x - nx, dz = c.z - nz; const d = hyp(dx, dz); if (d === 0) { const px = c.x - s.X, pz = c.z - s.Z; Math.abs(px) > Math.abs(pz) ? c.x = s.X + Math.sign(px) * (h + RADIUS) : c.z = s.Z + (Math.sign(pz) || 1) * (h + RADIUS) } else if (d < RADIUS) { c.x += dx / d * (RADIUS - d); c.z += dz / d * (RADIUS - d) } }
    // the station in front: near, and where the chef is looking
    let best = null, low = 9; const fx = Math.sin(c.dir), fz = Math.cos(c.dir), ext = c.hold?.t === 'ext'; for (const s of c.k.st) { if (s.kind === 'corner') continue; const g = gapTo(c, s); if (g > (ext && s.fire > 0 ? 2.1 : REACH)) continue; const dx = s.X - c.x, dz = s.Z - c.z, d = hyp(dx, dz) || 1, dot = (dx * fx + dz * fz) / d; const q = g + .75 * (1 - dot) - (s === c.st ? .1 : 0) - (ext && s.fire > 0 ? 3 : 0); if (q < low && (dot > .1 || ext && s.fire > 0)) { low = q; best = s } } c.st = best;
    const v = verb(c); if (v?.id !== c.now?.id) { c.was = c.now; c.wasAt = clock; c.now = v } else c.now = v; if (c.joy > 0) c.joy -= dt;
  }

  // ---------- things that cook, burn and catch fire ----------
  const ignite = st => { st.fire = 1; st.age = 0; st.next = 8; if (st.item && st.item.t !== 'plate' && st.item.t !== 'ext') touch(st.item).s = 2; emit('fire', null, st) };
  function cook(k, dt) {
    const lazy = slow * (k.crew.every(c => c.p.kid || c.auto) ? 1.4 : 1); let fires = 0; for (const s of k.st) if (s.fire > 0) fires++;
    for (const s of k.st) {
      const it = s.item;
      if (s.fire > 0) {
        s.age += dt; s.next -= dt; const by = k.crew.filter(c => c.spray > clock && c.st === s && c.hold?.t === 'ext'); if (by.length) { s.fire -= dt / 1.7 * by.length * (by.some(c => c.p.kid) ? 1.6 : 1); if (s.fire <= 0) { for (const c of by) { c.n.fire++; c.pts += 6 } emit('out', by[0], s) } } else s.fire = Math.min(1, s.fire + dt * .12);
        if (s.age > 26) { s.fire = 0; emit('out', null, s) } if (s.fire <= 0) { s.fire = s.smoke = 0; continue } if (s.next <= 0) { s.next = 9; if (fires < 3) { const l = k.st.filter(o => !o.fire && ['counter', 'board', 'crate', 'pan', 'pot'].includes(o.kind) && Math.abs(o.x - s.x) + Math.abs(o.y - s.y) === 1); if (l.length) { ignite(l[Math.floor(random() * l.length)]); fires++ } } } continue;
      }
      if (!it || !['pan', 'pot', 'oven'].includes(s.kind) || !open) continue;
      if (it.s === 2) { s.smoke += dt; if (s.smoke > 6 * lazy && fires < 3) { ignite(s); fires++ } continue } if (s.kind === 'pot' && !it.s) continue; s.t += dt;
      const time = s.kind === 'pan' ? FRY[it.n] : s.kind === 'oven' ? BAKE : 0, late = (s.kind === 'pan' ? 9 : 13) * lazy; if (s.kind === 'pan' && !s.side) { if (!s.told && s.t >= time) { s.told = true; emit('ready', null, s) } if (s.t < time) s.told = false } else if (!it.s && s.t >= time) { touch(it).s = 1; emit('done', null, s) } s.late = clamp((s.t - time) / late, 0, 1); if (s.t > time + late) { touch(it).s = 2; s.late = 0; s.smoke = 0; emit('burnt', null, s) }
    }
  }
  function orders(k, dt) {
    for (const o of [...k.orders]) { o.left -= dt; if (o.left <= 0) { k.orders.splice(k.orders.indexOf(o), 1); k.missed++; emit('late', null, null, { o, k }); k.next = Math.min(k.next, clock + 2) } } for (let i = k.back.length; i--;) if (clock > k.back[i]) { k.back.splice(i, 1); k.dirty++; emit('dirty', null, k.st.find(s => s.kind === 'sink')) }
    if (clock >= k.next && k.orders.length < k.cap && secs - time > 8) { const o = { id: ++ids, dish: nth(k.given++), left: k.wait, limit: k.wait }; k.orders.push(o); k.next = clock + (k.orders.length < 2 ? Math.min(6, k.gap) : k.gap); emit('order', null, null, { o, k }) }
  }

  // ---------- the next useful thing to do: moves the computer chefs, and gives the hints on the phones ----------
  function paths(c) { const k = c.k, d = new Map(), [x, y] = cell(c), q = [[x, y]]; d.set(y * 20 + x, [0, null]); for (let i = 0; i < q.length; i++) { const [a, b] = q[i], n = d.get(b * 20 + a)[0]; for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = a + e, Y = b + f, id = Y * 20 + X; if (X < 1 || Y < 1 || X > W - 2 || Y > H - 2 || k.grid[Y]?.[X] || d.has(id)) continue; d.set(id, [n + 1, b * 20 + a]); q.push([X, Y]) } } return d }
  const beside = (d, s) => { let b = null; for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const id = (s.y + f) * 20 + s.x + e, n = d.get(id); if (n && (!b || n[0] < b[0])) b = [n[0], id] } return b };
  function plan(c) {
    const k = c.k, h = c.hold, S = k.st, d = paths(c), far = s => beside(d, s)?.[0] ?? 99, others = k.crew.filter(o => o !== c), SHARED = ['crate', 'plates', 'serve', 'bin'], taken = s => !SHARED.includes(s.kind) && others.some(o => o.auto && o.goal === s || o.st === s && clock - o.at < 1.5), near = l => { l = l.filter(s => s.fire <= 0 && far(s) < 99 && !taken(s)); return l.sort((a, b) => far(a) - far(b))[0] || null };
    const kind = x => S.filter(s => s.kind === x), spare = () => near(kind('counter').filter(s => !s.item)), fires = S.filter(s => s.fire > 0), bin = kind('bin')[0];
    if (h?.t === 'ext') return fires.sort((a, b) => far(a) - far(b))[0] || k.ext; if (fires.length && !others.some(o => o.hold?.t === 'ext' || o.auto && o.goal === k.ext)) { const loose = S.find(s => s.item?.t === 'ext'); if (!h) return loose || k.ext; const s = spare(); if (s) return s }
    if (burnt(h)) return h.t === 'plate' ? null : bin;
    // give every order the plate that is furthest along
    const O = [...k.orders].sort((a, b) => a.left - b.left), all = []; for (const s of S) if (vessel(s.item) && !burnt(s.item) && !(s.fire > 0)) all.push({ v: s.item, s }); for (const o of k.crew) if (vessel(o.hold) && !burnt(o.hold)) all.push({ v: o.hold, c: o });
    const jobs = O.map(o => { const pz = o.dish === 'pizza', N = DISHES[o.dish].need; let best = null; for (const a of all) { if (a.used || (a.v.t === 'pizza') !== pz || !a.v.parts.every(p => N.includes(p))) continue; const q = a.v.parts.length * 4 + (a.v.s || 0) + (a.c === c ? 2 : 0) + (a.c ? 1 : 0); if (!best || q > best.q) best = { a, q } } if (best) best.a.used = true; const v = best?.a; return { o, v, miss: N.filter(p => !v?.v.parts.includes(p)) } });
    const src = n => S.filter(s => !(s.fire > 0) && (s.kind === 'crate' ? s.n === n && !PREP[n] : s.kind !== 'plates' && ready(s.item) && s.item.n === n)), mine = jobs.find(j => j.v?.c === c);
    const have = {}, plus = n => have[n] = (have[n] || 0) + 1; for (const s of S) if (s.item?.t === 'food' && s.item.s !== 2) plus(s.item.n); for (const o of k.crew) if (o.hold?.t === 'food' && o.hold.s !== 2) plus(o.hold.n); const soups = jobs.filter(j => j.miss.includes('soup')).length - (have.soup || 0);
    if (h) {
      if (vessel(h)) {
        if (isDone(h)) { const w = whole(h); return O.some(o => o.dish === w) ? near(kind('serve')) || kind('serve')[0] : spare() } if (h.t === 'pizza' && whole(h)) return near(kind('oven').filter(s => !s.item)) || spare(); if (!mine) return h.t === 'plate' && !h.parts.length ? kind('plates')[0] : spare() || bin;
        const l = mine.miss.flatMap(n => src(n)); return near(l) || spare();
      }
      const n = h.n; if (!ready(h)) return near(kind(PREP[n]).filter(s => !s.item)) || spare(); if (n === 'tomato' && soups > 0) { const p = near(kind('pot').filter(s => !s.item)); if (p) return p }
      const j = jobs.find(j => j.v?.s && j.miss.includes(n) && !taken(j.v.s)); if (j) return j.v.s; if (k.clean && jobs.some(j => !j.v && j.miss.includes(n) && j.o.dish !== 'pizza')) return kind('plates')[0]; return spare() || bin;
    }
    const l = [], put = (s, p) => { if (s && !(s.fire > 0) && !taken(s) && far(s) < 99) l.push([s, p - far(s) * 1.1]) };
    for (const s of S) { const it = s.item; if (!it) continue; const hot = ['pan', 'pot', 'oven'].includes(s.kind); if (s.kind === 'pan' && !it.s && !s.side && s.t > FRY[it.n] - .6) put(s, 100); if (hot && burnt(it)) put(s, 78); else if (burnt(it)) put(s, 45); if (s.kind === 'pot' && !it.s) put(s, 67); if (s.kind === 'board' && !it.s) put(s, 66); if (isDone(it) && O.some(o => o.dish === whole(it))) put(s, 96); if (s.kind === 'pan' && it.s === 1 && s.late > .45) put(s, 84); if (it.t === 'pizza' && !it.s && whole(it) && s.kind === 'counter' && kind('oven').some(o => !o.item)) put(s, 86) }
    const use = {}, short = new Set(S.filter(s => s.kind === 'counter' && s.item?.t === 'food' && !s.item.s).map(s => PREP[s.item.n])); jobs.forEach((j, i) => {
      if (j.o.dish === 'pizza' && j.v && !j.miss.length) return; const got = j.miss.filter(n => src(n).length); if (j.v?.s && got.length === j.miss.length && j.miss.length) put(j.v.s, 90 - i * 3); if (!j.v && j.o.dish !== 'pizza' && k.clean && got.length === j.miss.length) put(kind('plates')[0], 82 - i * 3);
      for (const n of j.miss) { use[n] = (use[n] || 0) + 1; if (n === 'dough') { put(kind('crate').find(s => s.n === n), 63 - i * 5); continue } if (!PREP[n] && n !== 'soup') continue; let f = n; if (n === 'soup') { if (use.soup <= (have.soup || 0)) continue; f = 'tomato'; use.tomato = (use.tomato || 0) + 1; if (use.tomato <= (have.tomato || 0)) { const s = S.find(s => s.item?.n === 'tomato' && s.item.s === 1); if (s && kind('pot').some(p => !p.item)) put(s, 68 - i * 4); continue } } else if (use[n] <= (have[n] || 0)) continue; const w = PREP[f]; short.add(w); put(kind('crate').find(s => s.n === f), (kind(w).some(s => !s.item) ? 62 : 15) - i * 5) }
    });
    for (const s of S) if (s.kind === 'counter' && s.item?.t === 'food' && !s.item.s && PREP[s.item.n] && kind(PREP[s.item.n]).some(o => !o.item)) put(s, 64);
    // food nobody needs yet makes room for food that somebody does
    for (const w of short) if (w && kind(w).every(s => s.item)) for (const s of kind(w)) if (s.item.s === 1) put(s, 61);
    if (k.dirty) put(kind('sink')[0], k.clean ? k.clean < 2 ? 58 : 30 : 88); return l.sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  }
  const route = (c, s) => { const d = paths(c), b = beside(d, s), l = []; if (b) for (let id = b[1]; id != null; id = d.get(id)[1]) l.unshift(id); return l }, spot = (c, id) => [c.k.ox + (id % 20 - (W - 1) / 2) * TILE, (Math.floor(id / 20) - (H - 1) / 2) * TILE];
  // a computer chef walks to its goal (never back to a tile it has already left) and does what a player would do there, at about a player's speed
  function drive(c, dt) {
    c.think -= dt; if (c.think <= 0) { c.think = .28 + random() * .12; c.goal = plan(c); if (c.goal) c.path = route(c, c.goal) } c.sx = c.sy = 0; const g = c.goal; if (!g) { c.goal = null; return } const v = c.st === g ? c.now : null;
    if (c.st !== g || !v) {
      const p = c.path || [], at = id => spot(c, id); const far = id => hyp(at(id)[0] - c.x, at(id)[1] - c.z); while (p.length > 1 && (far(p[0]) < .5 || far(p[1]) < TILE)) p.shift(); let to = p.length ? at(p[0]) : [g.X, g.Z]; if (p.length <= 1 && gapTo(c, g) < REACH - .1) to = [g.X, g.Z]; const x = to[0] - c.x, z = to[1] - c.z, l = hyp(x, z) || 1; c.sx = x / l; c.sy = -z / l; c.stuck = hyp(c.vx, c.vz) < .5 ? (c.stuck || 0) + dt : 0; if (c.stuck > 1.2) { c.sx = rnd(-1, 1); c.sy = rnd(-1, 1); if (c.stuck > 1.6) c.stuck = 0 } c.pause = .22 + random() * .2; return;
    }
    c.pause -= dt * c.pace; if (c.pause > 0) return; if (v.a === 'tap') { act(c, v.id); c.pause = .3; c.think = 0 } else if (v.a === 'chop') { move(c, 'chop', 1); c.fy = c.fy > 0 ? -1 : 1; c.pause = .3 } else if (v.a === 'scrub') { move(c, 'scrub', 1); c.fx = c.fx > 0 ? -1 : 1; c.pause = .27 } else if (v.a === 'stir') { c.turn = (c.turn || 0) + dt * 7 * c.pace; c.fx = Math.cos(c.turn); c.fy = Math.sin(c.turn); move(c, 'stir', dt * 7 * c.pace / 6.283) } else if (v.a === 'flip') { move(c, 'flip', 1); c.think = 0 } else if (v.a === 'spray') move(c, 'spray', 1); else if (v.a === 'no') { c.think = Math.min(c.think, .1); c.sx = rnd(-.5, .5); c.sy = rnd(-.5, .5); c.pause = .4 }
  }
  let time = 0; function step(dt) { clock += dt; if (over) { for (const c of chefs) { c.sx = c.sy = 0; walk(c, dt) } return } if (open) { time += dt; for (const k of kitchens) orders(k, dt) } for (const c of chefs) { if (c.auto && open) drive(c, dt); walk(c, dt) } for (const k of kitchens) cook(k, dt); if (open && time >= secs) { over = true; emit('end') } }
  return { mode, kitchens, chefs, dishes, W, H, secs, step, verb, act, move, plan, route, spot, whole, lacks, isDone, plateFor, ignite, get clock() { return clock }, get left() { return Math.max(0, secs - time) }, get open() { return open }, get over() { return over }, start() { open = true; for (const k of kitchens) k.next = clock }, fryTime: s => FRY[s.item?.n] || 1, bake: BAKE };
}
