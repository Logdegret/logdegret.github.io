// The Cooking Rush controller: one small controller for each kitchen job. The TV decides which job is showing and what counts.
// The pictures are photos of the game's own food, on one sheet, 8 across and 4 down. The TV uses them on its tickets too.
export const FOOD = ['tomato', 'lettuce', 'mushroom', 'lemon', 'patty', 'steak', 'fish', 'pancake', 'bun', 'buntop', 'cheese', 'basil', 'dough', 'sauce', 'soup', 'batter', 'butter', 'syrup', 'berries', 'bread', 'salt', 'pepper', 'chilli', 'herbs', 'd-burger', 'd-salad', 'd-soup', 'd-steak', 'd-fish', 'd-pizza', 'd-pancakes', 'pot'];
const SHEET = new URL('../../assets/cooking-food.webp', import.meta.url).href;
export const pic = (e, name) => { const i = Math.max(0, FOOD.indexOf(name)); e.style.background = `url(${SHEET}) ${i % 8 / 7 * 100}% ${Math.floor(i / 8) / 3 * 100}% / 800% 400% no-repeat`; return e };
export const LABEL = { bun: 'Bun', buntop: 'Top bun', patty: 'Patty', cheese: 'Cheese', lettuce: 'Lettuce', tomato: 'Tomato', mushroom: 'Mushrooms', lemon: 'Lemon', steak: 'Steak', fish: 'Fish', basil: 'Basil', dough: 'Dough', sauce: 'Sauce', soup: 'Soup', pancake: 'Pancakes', butter: 'Butter', berries: 'Berries', syrup: 'Syrup', bread: 'Bread', salt: 'Salt', pepper: 'Pepper', chilli: 'Chilli', herbs: 'Herbs' };
export const SPICES = ['salt', 'pepper', 'chilli', 'herbs'];
const CSS = `
.cooking-w{flex:1;min-height:0;display:grid;grid-template:auto 1fr auto/1fr;gap:10px;text-align:center}
.cooking-h h1{font-size:clamp(26px,8vw,38px)}.cooking-h p{margin:2px auto 0;font-size:17px}
.cooking-a{position:relative;min-height:0;border-radius:28px;background:radial-gradient(circle at 50% 35%,#4a3a2b,var(--card) 75%);touch-action:none;overflow:hidden;container-type:size;display:flex;align-items:center;justify-content:center}
.cooking-a.hot{box-shadow:inset 0 0 0 6px var(--me)}.cooking-f{aspect-ratio:1;pointer-events:none}
.cooking-b{height:18px;border-radius:9px;background:#0008;overflow:hidden;position:relative}.cooking-b i{display:block;height:100%;width:0;border-radius:9px;background:var(--me);transition:width .12s}
.cooking-n{position:absolute;left:0;right:0;top:12px;font-weight:900;font-size:clamp(22px,8cqmin,34px);text-shadow:0 2px 6px #000;pointer-events:none;z-index:4}
.cooking-pot{width:86cqmin;height:86cqmin;border-radius:50%;position:relative;pointer-events:none;background:conic-gradient(var(--me) var(--p,0%),#0009 0);display:flex;align-items:center;justify-content:center}
.cooking-pot>b{width:91%;height:91%;border-radius:50%;background:radial-gradient(circle,var(--l1) 0 48%,var(--l2) 63%,#5d6066 65%,#e3e6ea 69%,#8d9299 72%);display:block;box-shadow:0 8px 24px #000a}
.cooking-swirl{position:absolute;inset:21%;border-radius:50%;background:conic-gradient(#fff5,#fff0 30%,#fff3 50%,#fff0 80%,#fff5);-webkit-mask:radial-gradient(circle,#0000 18%,#000 30%,#0000 45%,#000 60%,#0000 70%);mask:radial-gradient(circle,#0000 18%,#000 30%,#0000 45%,#000 60%,#0000 70%)}
.cooking-sp{position:absolute;left:50%;top:50%;width:19cqmin;height:19cqmin;margin:-9.5cqmin;border-radius:50%;background:radial-gradient(circle at 36% 30%,#f3cf98,#b57b3c 60%,#75481d);box-shadow:0 8px 14px #0009}
.cooking-pan{width:76cqmin;height:76cqmin;border-radius:50%;background:radial-gradient(circle,#1b4668 0 58%,#0f3350 63%,#55514d 67%,#1b4668 71%);display:flex;align-items:center;justify-content:center;pointer-events:none;box-shadow:0 10px 26px #000c}
.cooking-g{height:30px;border-radius:15px;position:relative;overflow:hidden;background:#7d8b96}.cooking-g b,.cooking-g u{position:absolute;top:0;bottom:0}.cooking-g b{background:#3fae54}.cooking-g u{background:#8f2417;right:0}.cooking-g i{position:absolute;top:0;bottom:0;width:8px;margin-left:-4px;background:#fff;box-shadow:0 0 0 2px #000a}
.cooking-4{position:absolute;inset:10px;display:grid;grid-template:1fr 1fr/1fr 1fr;gap:10px}.cooking-4 button{padding:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:0;overflow:hidden}.cooking-4 button span{flex:1;min-height:0;aspect-ratio:1;pointer-events:none}.cooking-4 .on{outline:5px solid var(--me)}
.cooking-o{display:flex;gap:4px;justify-content:center}.cooking-o span{width:min(15vw,54px);aspect-ratio:1;border-radius:12px;background-color:var(--card);position:relative;display:block}.cooking-o .no{opacity:.38}.cooking-o span.on{box-shadow:0 0 0 3px var(--me)}
.cooking-o em{position:absolute;left:2px;top:-4px;font:900 15px Figtree,sans-serif;text-shadow:0 1px 3px #000}
.cooking-pl{position:absolute;left:50%;top:50%;width:44cqmin;height:44cqmin;margin:-22cqmin;border-radius:50%;background:radial-gradient(circle,#f4f1ea 0 56%,#d5d0c6 60%,#fffdf8 66%,#dedad1);box-shadow:0 10px 22px #0009;pointer-events:none}
.cooking-d{position:absolute;width:30cqmin;height:30cqmin;margin:-15cqmin;touch-action:none;filter:drop-shadow(0 6px 8px #0009)}.cooking-d.in{pointer-events:none;transition:left .15s,top .15s,transform .15s}.cooking-d.on{filter:drop-shadow(0 0 10px var(--me)) drop-shadow(0 0 3px #fff)}
.cooking-d small{position:absolute;left:-20%;right:-20%;bottom:-9%;font:700 15px Figtree,sans-serif;text-shadow:0 1px 3px #000,0 0 4px #000}.cooking-d.in small{display:none}
@keyframes cooking-no{25%{transform:translateX(-12px)}75%{transform:translateX(12px)}}.cooking-bad{animation:cooking-no .12s 3}
@keyframes cooking-chop{0%{transform:scale(1)}40%{transform:scale(1.06,.86) rotate(-2deg)}}.cooking-hit{animation:cooking-chop .13s}
@media (orientation:landscape) and (max-height:480px){.cooking-w{grid-template:auto auto 1fr/minmax(0,36%) 1fr;gap:6px 14px}.cooking-h{align-self:end}.cooking-h h1{font-size:27px}.cooking-a{grid-area:1/2/4/3}.cooking-x{grid-area:3/1}.cooking-o span{width:min(6.4vw,46px)}}`;

export function pad(d, api) {
  const { el, root, press, buzz, send, stream } = api, st = { ...d }, timers = [], j = d.j, me = { set() {}, stop() {} };
  const css = el('style', '', CSS), w = el('div', 'cooking-w'), head = el('div', 'cooking-h'), h = el('h1', '', d.title || ''), sub = el('p', '', d.sub || ''), a = el('div', 'cooking-a'), x = el('div', 'cooking-x'), note = el('div', 'cooking-n');
  head.append(h, sub); a.append(note); w.append(head, a, x); root.append(css, w);
  const every = (f, ms) => timers.push(setInterval(f, ms)), food = (n, size) => { const f = pic(el('div', 'cooking-f'), n); f.style.width = `min(${size}cqw,${size}cqh)`; return f };
  const bar = () => { const b = el('div', 'cooking-b'), i = el('i'); b.append(i); x.append(b); const f = v => i.style.width = Math.max(0, Math.min(1, v || 0)) * 100 + '%'; f(d.done); return f };
  let nt; const say = t => { note.textContent = t; clearTimeout(nt); nt = setTimeout(() => note.textContent = '', 1100) }, bad = e => { e.classList.remove('cooking-bad'); void e.offsetWidth; e.classList.add('cooking-bad'); buzz(90) };
  const out = o => send({ j, ...o });
  const grab = (down, move, up) => { let id = null; a.onpointerdown = e => { if (id != null) return; e.preventDefault(); id = e.pointerId; try { a.setPointerCapture(id) } catch {} down?.(e) }; a.onpointermove = e => { if (e.pointerId === id) move?.(e) }; a.onpointerup = a.onpointercancel = e => { if (e.pointerId === id) { id = null; up?.(e) } } };
  const kinds = {
    wait() { a.append(food(d.item || 'pot', 62)); if (d.button) { const b = el('button', 'go', d.button); b.style.width = '100%'; b.onclick = () => out({ k: 'back' }); x.append(b) } },
    chop() {
      const fill = bar(), f = food(d.item, 80); a.append(f); sub.textContent = api.motion ? 'Tap fast, or chop with your phone' : 'Tap fast'; me.set = o => { if (o.done != null) { fill(o.done); f.style.clipPath = `inset(-20% -20% -20% ${o.done * 88}%)` } }; me.set({ done: d.done });
      const hit = n => { buzz(14); f.classList.remove('cooking-hit'); void f.offsetWidth; f.classList.add('cooking-hit'); out({ k: 'chop', n }) };
      a.onpointerdown = e => { e.preventDefault(); hit(1) }; if (api.motion) api.onSwing(() => hit(3));
    },
    stir() {
      const need = d.need || 6, pot = el('div', 'cooking-pot'), b = el('b'), sw = el('div', 'cooking-swirl'), sp = el('div', 'cooking-sp'); pot.append(b, sw, sp); a.append(pot); sub.textContent = api.motion ? 'Circle your thumb, or circle your phone' : 'Go round and round with your thumb';
      const [l1, l2] = d.item === 'batter' ? ['#f7e3ae', '#e2c27a'] : ['#e2542c', '#b8341a']; pot.style.setProperty('--l1', l1); pot.style.setProperty('--l2', l2);
      let turns = (d.done || 0) * need, last = null, sent = turns, whole = Math.floor(turns), draw = 0, mx = 0, my = 0, ma = null, held = false;
      const go = (ang, prev) => { let q = ang - prev; q -= Math.round(q / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(q) > 2) return; turns += Math.abs(q) / (2 * Math.PI); draw = ang; show() };
      const show = () => { sp.style.transform = `translate(${Math.cos(draw) * 21}cqmin,${Math.sin(draw) * 21}cqmin)`; sw.style.transform = `rotate(${draw}rad)`; pot.style.setProperty('--p', Math.min(100, turns / need * 100) + '%') }; show();
      const at = e => { const r = pot.getBoundingClientRect(), X = e.clientX - r.left - r.width / 2, Y = e.clientY - r.top - r.height / 2; return Math.hypot(X, Y) < r.width * .08 ? null : Math.atan2(Y, X) };
      grab(e => { held = true; last = at(e); if (last != null) { draw = last; show() } }, e => { const q = at(e); if (q != null && last != null) go(q, last); last = q ?? last }, () => { held = false; last = null });
      every(() => {
        if (api.motion && !held) { const { x: X, y: Y } = api.tilt; mx += (X - mx) * .04; my += (Y - my) * .04; const q = Math.atan2(Y - my, X - mx); if (Math.hypot(X - mx, Y - my) > .1) { if (ma != null) go(q, ma); ma = q } else ma = null }
        if (turns - sent < .02) return; sent = turns; const v = Math.round(turns * 100) / 100; if (Math.floor(turns) > whole || turns >= need) { whole = Math.floor(turns); buzz(10); out({ k: 'stir', v }) } else stream({ k: 'stir', j, v });
      }, 70); every(() => { if (turns >= need) out({ k: 'stir', v: need }) }, 700);
    },
    fry() {
      const pan = el('div', 'cooking-pan'), f = food(d.item, 54), g = el('div', 'cooking-g'), good = el('b'), burn = el('u'), mark = el('i'); pan.append(f); a.append(pan); g.append(good, burn, mark); x.append(g); let t0 = performance.now() - (d.age || 0) * 1000, cook = d.cook, win = d.win, zone = 0, y0 = null, x0, lock = 0;
      const ask = () => st.side ? 'take it off' : 'flip it', lay = () => { const all = cook + win + .7; good.style.left = cook / all * 100 + '%'; good.style.width = win / all * 100 + '%'; burn.style.left = (cook + win) / all * 100 + '%'; sub.textContent = `${api.motion ? 'Flick your phone up' : 'Swipe up'} to ${ask()} when it turns green${''}` }; lay();
      const flick = () => { if (performance.now() - lock < 450) return; lock = performance.now(); buzz(25); pan.animate?.([{ transform: 'none' }, { transform: 'translateY(-14%)' }, { transform: 'none' }], 260); f.animate?.([{ transform: 'none' }, { transform: 'translateY(-60%) rotateX(180deg) scale(1.1)' }, { transform: 'rotateX(360deg)' }], 480); out({ k: 'flip' }) };
      grab(e => { y0 = e.clientY; x0 = e.clientX; if (d.easy) { flick(); y0 = null } }, e => { if (y0 != null && y0 - e.clientY > 38) { y0 = null; flick() } }, () => y0 = null); if (api.motion) api.onSwing(flick);
      every(() => { const t = (performance.now() - t0) / 1000, all = cook + win + .7, z = t < cook ? 0 : t < cook + win ? 1 : 2; mark.style.left = Math.min(1, t / all) * 100 + '%'; f.style.filter = `brightness(${z === 2 ? .3 : 1 - Math.min(1, t / cook) * .18})`; if (z !== zone) { zone = z; if (z === 1) buzz(60); a.classList.toggle('hot', z === 1); h.textContent = z === 1 ? (st.side ? 'Take it off now!' : 'Flip it now!') : z === 2 ? 'Burning!' : d.title } }, 50);
      me.set = o => { if (o.cook) { cook = o.cook; win = o.win; t0 = performance.now(); zone = -1; lay() } };
    },
    season() {
      const fill = bar(), f = food(st.spice || 'salt', 74); a.append(f); let y0 = null, dir = 0, last = 0;
      const mode = () => { const n = !!st.ask; h.textContent = n ? `Shout for ${LABEL[st.ask].toLowerCase()}!` : d.title; sub.textContent = n ? `${st.mate || 'Somebody'} has to pass it to you` : api.motion ? 'Shake your phone, or shake it with your finger' : 'Shake it up and down with your finger'; pic(f, st.ask || st.spice || 'salt'); f.style.opacity = n ? .5 : 1 }; mode();
      const shake = n => { if (st.ask) return; const t = performance.now(); if (t - last < 60) return; last = t; buzz(12); out({ k: 'shake', n }) };
      grab(e => { y0 = e.clientY; dir = 0 }, e => { const q = e.clientY - y0; if (!st.ask) f.style.transform = `translateY(${Math.max(-60, Math.min(60, q * .5))}px) rotate(160deg)`; if (Math.abs(q) > Math.min(26, a.clientHeight * .16) && Math.sign(q) !== dir) { dir = Math.sign(q); shake(1); y0 = e.clientY } else if (Math.sign(q) === dir) y0 = e.clientY - dir * 1 }, () => f.style.transform = ''); if (api.motion) api.onSwing(() => shake(2));
      me.set = o => { if (o.done != null) fill(o.done); if ('ask' in o || o.mate) { mode(); if (o.ask === '') { buzz(60); say('Here it is!') } } };
    },
    pass() {
      const box = el('div', 'cooking-4'), bs = {}; a.append(box); for (const s of SPICES) { const b = el('button'), i = pic(el('span'), s); b.append(i, el('div', '', LABEL[s])); b.onclick = () => { buzz(15); out({ k: 'pass', s }) }; bs[s] = b; box.append(b) }
      me.set = o => { if (o.hint) bs[o.hint]?.classList.add('on'); if (o.wrong) bad(box) }; me.set(d);
    },
    lift() {
      const fill = bar(), f = food(d.item, 58), b = el('div', 'cooking-n'); b.style.cssText = 'top:auto;bottom:12px'; b.textContent = 'Press and hold'; a.append(f, b); let on = false;
      const hold = v => { on = v; a.classList.toggle('hot', v); f.style.transform = v ? 'translateY(-12%) scale(1.08)' : ''; b.textContent = v ? st.mateOn || d.solo ? 'Keep holding!' : `Shout for ${st.mate || 'help'}!` : 'Press and hold'; if (v) buzz(20); out({ k: 'hold', v: v ? 1 : 0 }) }; grab(() => hold(true), null, () => hold(false));
      every(() => on && stream({ k: 'hold', j, v: 1 }), 400); me.set = o => { if (o.done != null) fill(o.done); if (o.solo) d.solo = true; if (o.mate) sub.textContent = `You and ${o.mate}, both at the same time`; if (on) b.textContent = st.mateOn || d.solo ? 'Keep holding!' : `Shout for ${st.mate || 'help'}!` };
    },
    plate() {
      const parts = d.parts, order = el('div', 'cooking-o'), plate = el('div', 'cooking-pl'), chips = parts.map((p, i) => { const s = pic(el('span', 'no'), p); s.append(el('em', '', i + 1)); order.append(s); return s }); x.append(order); a.append(plate); sub.textContent = 'Drag them onto the plate in this order';
      const spots = [[.17, .22], [.83, .22], [.17, .76], [.83, .76], [.5, .1]], els = []; let n = 0;
      const land = (q, i) => { q.classList.add('in'); q.style.left = '50%'; q.style.top = 54 - i * 3.5 + '%'; q.style.zIndex = i + 1; q.style.transform = 'scale(1.15)' };
      const mark = () => { chips.forEach((c, i) => { c.className = i < n ? '' : i === n ? 'on' : 'no' }); els.forEach(q => q.classList.toggle('on', !!d.easy && q.i === n)) };
      (d.mix || parts.map((_, i) => i)).forEach((i, k) => {
        const q = pic(el('div', 'cooking-d'), parts[i]), home = () => { q.style.left = spots[k][0] * 100 + '%'; q.style.top = spots[k][1] * 100 + '%'; q.style.zIndex = 9 }; q.i = i; q.append(el('small', '', LABEL[parts[i]])); els.push(q); a.append(q); home(); let id = null, sx, sy;
        q.onpointerdown = e => { if (id != null || i < n) return; e.preventDefault(); id = e.pointerId; sx = e.clientX; sy = e.clientY; try { q.setPointerCapture(id) } catch {} q.style.zIndex = 20 };
        q.onpointermove = e => { if (e.pointerId !== id) return; const r = a.getBoundingClientRect(); q.style.left = e.clientX - r.left + 'px'; q.style.top = e.clientY - r.top + 'px' };
        const up = e => { if (e.pointerId !== id) return; id = null; const r = a.getBoundingClientRect(), far = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2), tap = Math.hypot(e.clientX - sx, e.clientY - sy) < 9; home(); if (e.type === 'pointercancel' || !(tap || far < Math.min(r.width, r.height) * .36)) return; out({ k: 'put', i }); if (i === n) { land(q, i); n++; buzz(20); mark() } else { bad(q); say(`${LABEL[parts[n]]} first`) } }; q.onpointerup = q.onpointercancel = up;
      });
      n = Math.max(0, Math.min(parts.length, d.placed || 0)); els.forEach(q => q.i < n && land(q, q.i)); mark(); me.set = o => { if (o.placed != null && o.placed > n) { n = o.placed; els.forEach(q => q.i < n && land(q, q.i)); mark() } };
    },
  };
  (kinds[d.job] || kinds.wait)();
  return { set(o) { if (o.j != null && o.j !== j) return; Object.assign(st, o); if (o.note) say(o.note); me.set(o) }, stop() { clearTimeout(nt); timers.forEach(clearInterval); me.stop() } };
}
