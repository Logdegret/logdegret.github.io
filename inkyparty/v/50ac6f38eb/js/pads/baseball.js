// The Home Run controller. It is a bat, a set of pitches or a cheer button, depending on what this player does now.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KINDS = [['fast', 'Fast', '#e8542a', '<path d="M4 20h16M2 30h18M4 40h16" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="42" cy="30" r="14"/>'], ['slow', 'Slow', '#1f86d6', '<path d="M4 44Q18 2 34 24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 8"/><circle cx="43" cy="36" r="14"/>'], ['curve', 'Curve', '#8a45e0', '<path d="M4 12C34 4 6 52 28 42" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="43" cy="34" r="14"/>']];
export function pad(d, api) {
  const { root, el, press } = api, s = { role: 'cheer', title: '', left: 0, all: 0, free: false, vs: '', secs: 0 }; let side = 1, shown = '', timers = [], hot, last = 0;
  const css = el('style', '', `.baseball{flex:1;min-height:0;display:flex;flex-direction:column;gap:12px}.baseball h1{text-align:center;font-size:clamp(26px,7.4vw,36px)}.baseball>p{text-align:center;margin:0 auto}
.baseball-balls{display:flex;gap:8px;justify-content:center;flex:none}.baseball-balls i{width:20px;height:20px;border-radius:50%;background:#fff;border:3px solid #e02f2a}.baseball-balls i.gone{background:none;border-color:#ffffff66}
.baseball-swipe{flex:1;min-height:0;border-radius:24px;background:var(--card);touch-action:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:12px;transition:background .15s}.baseball-swipe b{font-size:21px}.baseball-swipe p,.baseball-swipe b,.baseball-swipe svg{pointer-events:none}.baseball-swipe svg{height:min(42%,96px)}.baseball-swipe.hot{background:var(--me)}.baseball-main{display:flex;flex-direction:column;gap:12px;flex:1;min-height:0}.baseball-main .big{flex:1.1;min-height:0}
.baseball-side{display:grid;grid-template-columns:1fr 1fr;gap:10px;flex:none}.baseball-side button.on{background:#ffd23f;color:#12344f}.baseball-kinds{flex:1;min-height:0;display:grid;grid-auto-rows:1fr;gap:10px}.baseball-kinds button{display:flex;align-items:center;justify-content:center;gap:18px;font-size:28px;font-weight:900;padding:8px 14px;min-height:0;box-shadow:inset 0 -8px 18px #0003}.baseball-kinds svg{height:min(90%,62px);flex:none}.baseball-kinds .on{outline:4px solid #fff;opacity:1!important}
.baseball-time{height:10px;border-radius:9px;background:#12405f;overflow:hidden;flex:none}.baseball-time i{display:block;height:100%;background:#ffd23f;border-radius:9px;transform-origin:0 50%}
@media (orientation:landscape) and (max-height:480px){.baseball{gap:7px}.baseball h1{font-size:23px}.baseball-main{flex-direction:row}.baseball-swipe svg{height:34%}.baseball-kinds{grid-auto-flow:column;grid-auto-columns:1fr}.baseball-kinds button{flex-direction:column;gap:4px;font-size:23px}.baseball-kinds svg{height:42%}.baseball-side button{padding:9px}.baseball-top{display:flex;justify-content:center;align-items:center;gap:18px}}`);
  const box = el('div', 'baseball'), top = el('div', 'baseball-top'), h = el('h1'); root.append(css, box); top.style.flex = 'none';
  const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t };
  function build() {
    timers.forEach(clearTimeout); timers = []; box.replaceChildren(top); top.replaceChildren(h); hot = null;
    if (s.role === 'bat') {
      const balls = el('div', 'baseball-balls'), main = el('div', 'baseball-main'), z = el('div', 'baseball-swipe'), b = el('button', 'big', 'Swing'); balls.style.marginTop = '8px'; top.append(balls); hot = z; let a = null;
      z.innerHTML = '<svg viewBox="0 0 60 60" aria-hidden="true"><g transform="rotate(38 30 30)"><path d="M27 57Q26 34 23.500 18Q23 4 30 4T36.500 18Q34 34 33 57Z" fill="#f2b568" stroke="#14283c" stroke-width="2.500"/><path d="M27 57L27.500 43H32.500L33 57Z" fill="var(--me)" stroke="#14283c" stroke-width="2"/></g><circle cx="13" cy="15" r="8" fill="#fff" stroke="#14283c" stroke-width="2.500"/></svg>'; z.append(el('b', '', api.motion ? 'Swing your phone like a bat' : 'Swipe up here to swing hard'), el('p', '', api.motion ? 'Hold it tightly. Swing when the ring closes on the TV.' : 'Do it when the ring closes on the TV.'));
      z.onpointerdown = e => { e.preventDefault(); try { z.setPointerCapture(e.pointerId) } catch {} a = [e.clientX, e.clientY, performance.now(), e.pointerId] }; z.onpointermove = e => { if (!a || e.pointerId !== a[3]) return; const l = Math.hypot(e.clientX - a[0], e.clientY - a[1]); if (l > 55) { const v = l / Math.max(16, performance.now() - a[2]); a = null; swing(clamp(.35 + v / 2.6, .4, 1), 's') } }; z.onpointerup = z.onpointercancel = () => a = null;
      press(b, () => swing(.62, 'b')); main.append(z, b); box.append(main); box.balls = balls;
    } else if (s.role === 'pitch') {
      const sides = el('div', 'baseball-side'), kinds = el('div', 'baseball-kinds'), time = el('div', 'baseball-time'); time.append(el('i'));
      for (const [v, t] of [[-1, 'Left'], [1, 'Right']]) { const b = el('button', v === side ? 'on' : '', t); b.setAttribute('aria-pressed', v === side); b.onclick = () => { side = v; for (const o of sides.children) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b) } }; sides.append(b) }
      for (const [k, t, c, art] of KINDS) { const b = el('button'); b.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><g fill="#fff">${art}</g></svg>`; b.append(el('span', '', t)); b.style.background = c; b.onclick = () => { if (!s.free) return; s.free = false; b.classList.add('on'); for (const o of kinds.children) o.disabled = true; h.textContent = `${t} ball, coming up`; api.buzz(25); api.send({ k: 'pitch', p: k, s: side }) }; kinds.append(b) }
      box.append(sides, kinds, time); box.kinds = kinds; box.time = time.firstChild;
    } else { const b = el('button', 'big', 'Cheer!'); press(b, () => { const now = performance.now(); if (now - last < 280) return; last = now; api.send({ k: 'cheer' }) }); box.append(el('p', '', 'Tap to jump and cheer on the TV.'), b) }
  }
  function swing(p, how) { const now = performance.now(); if (s.role !== 'bat' || now - last < 400) return; last = now; api.send({ k: 'swing', p, h: how }); api.buzz(25); if (hot) { const z = hot; z.classList.add('hot'); later(() => z.classList.remove('hot'), 220) } }
  function show(o = {}) {
    if (shown !== s.role) { shown = s.role; build() } h.textContent = s.title;
    if (s.role === 'bat') box.balls.replaceChildren(...Array.from({ length: clamp(s.all | 0, 0, 12) }, (_, i) => el('i', i < s.all - s.left ? 'gone' : '')));
    if (s.role === 'pitch' && o.free != null) { for (const b of box.kinds.children) { b.disabled = !s.free; if (s.free) b.classList.remove('on') } }
    if (s.role === 'pitch' && o.secs != null) { const t = box.time; t.getAnimations().forEach(a => a.cancel()); if (s.secs > 0) t.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: s.secs * 1000, fill: 'forwards' }); else t.style.transform = 'scaleX(0)' }
  }
  if (api.motion) api.onSwing(p => swing(clamp(.35 + p * .75, 0, 1), 'm'));
  const take = o => { for (const k in s) if (o[k] != null) s[k] = o[k]; show(o) }; take(d);
  return { set: take, stop() { timers.forEach(clearTimeout) } };
}
