// The bow: hold the big pad to pull the string, tilt (or drag) to aim, let go to shoot.
// d: {s 'look' | 'ready' | 'shoot', title, text, sum, place, x0 y0 where this player's aim starts, full seconds to a full pull, tired seconds until it wobbles, hit, note}
// Tells the TV: a {x, y} the aim, down, up. The TV decides everything else.
const CSS = `.archery-pad{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;touch-action:none}
.archery-pull{flex:1;min-height:0;position:relative;border-radius:28px;background:var(--card);overflow:hidden;touch-action:none;display:flex;flex-direction:column;align-items:center;text-align:center;padding:16px 14px 10px;gap:6px}
.archery-pull.on{background:#0f3f61}.archery-fill{position:absolute;left:0;right:0;bottom:0;height:100%;background:var(--me);transform:scaleY(0);transform-origin:50% 100%;opacity:.85}
.archery-pull.tired .archery-fill{animation:archery-tired .22s infinite alternate}@keyframes archery-tired{to{opacity:.4}}
.archery-words{position:relative;flex:none;min-height:104px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;pointer-events:none}.archery-words h1{font-size:clamp(30px,9.4vw,44px);text-shadow:0 2px 5px #0008}.archery-words p{color:#fff;font-size:18px;text-shadow:0 1px 4px #000a}
.archery-pull svg{position:relative;flex:1;min-height:0;width:100%;pointer-events:none;overflow:visible}
.archery-foot{flex:none;display:flex;gap:10px;align-items:center}.archery-foot button{padding:13px 12px;font-size:16px;flex:1;white-space:nowrap}.archery-sum{flex:1.1;font-weight:700;line-height:1.15;white-space:nowrap}.archery-sum small{display:block;font-weight:500;font-size:14px;color:var(--dim)}
.archery-pad [hidden]{display:none}
@media (orientation:landscape) and (max-height:480px){.archery-pad{flex-direction:row}.archery-pull{flex-direction:row;padding:10px 14px}.archery-words{flex:0 0 46%;min-height:0;height:100%}.archery-words h1{font-size:32px}.archery-pull svg{width:0;height:100%}.archery-foot{flex:0 0 138px;flex-direction:column;align-items:stretch;justify-content:center;text-align:center}.archery-foot button,.archery-sum{flex:none}}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), keep = { get: () => { try { return localStorage.getItem('cast-bow') } catch { return null } }, set: v => { try { localStorage.setItem('cast-bow', v) } catch {} } };
const WIDE = 24, HIGH = 15;   // degrees of tilt from the middle to the edge
export function pad(d, api) {
  const { el, root } = api, cur = { s: 'look', title: '', text: '', sum: 0, place: '', x0: 0, y0: 0, full: .75, tired: 2, ...d };
  const box = el('div', 'archery-pad'), area = el('div', 'archery-pull'), fill = el('i', 'archery-fill'), words = el('div', 'archery-words'), h = el('h1'), p = el('p'), foot = el('div', 'archery-foot'), sum = el('div', 'archery-sum'), how = el('button'), mid = el('button', '', 'Center');
  words.append(h, p); area.append(fill, words); area.insertAdjacentHTML('beforeend', '<svg viewBox="-100 -112 200 210" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="s" stroke="#fffaf0" stroke-width="3.5"/><g class="a"><path d="M0 0V-96" stroke="#0b2c44" stroke-width="13"/><path d="M0 0V-96" stroke="#f6e3bd" stroke-width="6"/><path d="M-10 -92L0 -112L10 -92Z" fill="#dfe9f2" stroke="#0b2c44" stroke-width="4"/><path d="M0 -6L-11 3V-15L0 -26L11 -15V3Z" fill="#fff" stroke="#0b2c44" stroke-width="4"/></g><path d="M-88 6C-78 -30 -40 -28 0 -50C40 -28 78 -30 88 6" stroke="#0b2c44" stroke-width="19"/><path d="M-88 6C-78 -30 -40 -28 0 -50C40 -28 78 -30 88 6" stroke="#ffc02e" stroke-width="11"/><path d="M-15 -44Q0 -53 15 -44" stroke="#fffaf0" stroke-width="13"/></g></svg>');
  const string = area.querySelector('.s'), arrow = area.querySelector('.a'); foot.append(sum, how, mid); box.append(area, foot); root.append(el('style', '', CSS), box);
  let tilting = api.motion && keep.get() !== 'drag', x = cur.x0, y = cur.y0, id = null, last = null, t0 = 0, beat = 0, full = false, shown = -1, flash = 0, news = null, sent = '', same = 0;
  const now = () => performance.now();
  // ---------- tilt: roll turns the bow left and right, raising the top of the phone aims higher ----------
  const lean = { r: 0, p: 0, seen: false }; let base = null;
  const turn = () => (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, sign = /iPhone|iPad|Mac/.test(navigator.userAgent) ? -1 : 1;
  const onMove = e => {
    const g = e.accelerationIncludingGravity; if (!g || g.x == null) return; const a = turn(), gx = sign * g.x, gy = sign * g.y, gz = sign * (g.z || 0), l = Math.hypot(gx, gy, gz); if (l < 2) return;
    const r = -Math.asin(clamp((gx * Math.cos(a) - gy * Math.sin(a)) / l, -1, 1)) * 57.3, up = gx * Math.sin(a) + gy * Math.cos(a); let q = (gz ? Math.atan2(up, gz) : Math.asin(clamp(up / 9.8, -1, 1))) * 57.3;
    if (q < -100) q += 360; if (!lean.seen) { lean.r = r; lean.p = q; lean.seen = true } lean.r += (r - lean.r) * .4; lean.p += (q - lean.p) * .4;
  };
  const centre = () => { base = lean.seen ? [lean.r, lean.p] : null; x = cur.x0; y = cur.y0 };
  function aim() {
    if (!tilting || !lean.seen) return; base ||= [lean.r, lean.p]; x = cur.x0 + (lean.r - base[0]) / WIDE; y = cur.y0 + (lean.p - base[1]) / HIGH;
    // past the edge the middle comes along, so turning back works at once
    if (Math.abs(x) > 1.04) { const o = x - Math.sign(x) * 1.04; base[0] += o * WIDE; x -= o } if (Math.abs(y) > 1.04) { const o = y - Math.sign(y) * 1.04; base[1] += o * HIGH; y -= o }
  }
  let late = 0; const spun = () => { base = null; lean.seen = false; clearTimeout(late); late = setTimeout(() => { lean.seen = false; base = null }, 450) };   // the phone was turned: start again from how it is held now
  if (api.motion) addEventListener('devicemotion', onMove); addEventListener('orientationchange', spun);
  const label = () => { how.hidden = !api.motion; how.textContent = tilting ? 'Aim: tilt' : 'Aim: drag' }; label();
  how.onclick = () => { tilting = !tilting; keep.set(tilting ? 'tilt' : 'drag'); centre(); label(); say() }; mid.onclick = centre;
  // ---------- words ----------
  function say() {
    const pull = id != null && cur.s === 'shoot', t = pull ? (now() - t0) / 1000 : 0, hint = tilting ? 'Tilt to aim.' : 'Drag to aim.';
    const [a, b] = cur.s === 'look' ? [cur.title || 'Look at the TV', cur.text] : cur.s === 'ready' ? ['Get ready', tilting ? 'Tilt to move your circle on the TV.' : 'Drag to move your circle on the TV.'] : pull ? t > cur.full + cur.tired ? ['Let go now!', 'Your arm is getting tired.'] : t >= cur.full ? ['Let go!', hint] : ['Keep holding', hint] : news && now() < flash ? news : ['Hold to pull', tilting ? 'Tilt to aim. Let go to shoot.' : 'Hold and drag to aim. Let go to shoot.'];
    if (h.textContent !== a) h.textContent = a; if (p.textContent !== b) p.textContent = b; area.classList.toggle('tired', pull && t > cur.full + cur.tired); area.classList.toggle('on', pull);
  }
  function draw(v) { v = Math.round(v * 60) / 60; if (v === shown) return; shown = v; fill.style.transform = `scaleY(${v})`; string.setAttribute('d', `M-88 6L0 ${6 + v * 78}L88 6`); arrow.setAttribute('transform', `translate(0 ${6 + v * 78})`) }
  const score = () => { sum.replaceChildren(document.createTextNode(`${cur.sum} points`), el('small', '', cur.place || '')) };
  // ---------- fingers ----------
  const two = v => Math.round(v * 1000) / 1000, spot = () => ({ x: two(clamp(x, -1, 1)), y: two(clamp(y, -1, 1)) });
  area.addEventListener('pointerdown', e => { if (id != null || cur.s === 'look') return; e.preventDefault(); id = e.pointerId; try { area.setPointerCapture(id) } catch {} last = [e.clientX, e.clientY]; if (cur.s !== 'shoot') return; t0 = beat = now(); full = false; news = null; api.buzz(12); aim(); api.send({ k: 'down', ...spot() }); say() });
  area.addEventListener('pointermove', e => {
    if (e.pointerId !== id || tilting) return; const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; const far = Math.hypot(dx, dy), k = clamp(.7 + far * .06, .7, 1.35) / 145;   // slow moves are finer
    x = clamp(x + dx * k, -1, 1); y = clamp(y - dy * k * 1.25, -1, 1);
  });
  const off = (e, shoot) => { if (e.pointerId !== id) return; id = null; if (cur.s === 'shoot' && t0) { api.send({ k: shoot ? 'up' : 'drop', ...spot() }); if (shoot) api.buzz(25) } t0 = 0; say() };
  area.addEventListener('pointerup', e => off(e, true)); area.addEventListener('pointercancel', e => off(e, false)); area.addEventListener('contextmenu', e => e.preventDefault());
  const tick = setInterval(() => {
    const t = now(), pull = id != null && cur.s === 'shoot' && t0 ? (t - t0) / 1000 : 0, v = clamp(pull / cur.full, 0, 1); draw(v); say();
    if (pull && !full) { if (v >= 1) { full = true; api.buzz(45) } else if (t > beat) { beat = t + 90; api.buzz(5 + Math.round(v * 8)) } } else if (pull > cur.full + cur.tired && t > beat) { beat = t + 170; api.buzz(16) }
    if (cur.s === 'look') return; aim(); const m = spot(), k = m.x + ',' + m.y; if (k === sent && ++same > 3) return; if (api.stream({ k: 'a', ...m })) { if (k !== sent) same = 0; sent = k }
  }, 33);
  const set = o => {
    const was = cur.s; Object.assign(cur, o); if (o.x0 != null && was === 'look' && !tilting) { x = cur.x0; y = cur.y0 }
    if (cur.s !== was) { id = null; t0 = 0; news = null; sent = ''; same = 0; if (cur.s === 'shoot') api.buzz(60) } if (o.hit) { news = [o.hit, o.note || '']; flash = now() + 1100 } score(); say();
  };
  draw(0); score(); say();
  return { set, stop() { clearInterval(tick); clearTimeout(late); removeEventListener('devicemotion', onMove); removeEventListener('orientationchange', spun) }, get state() { return { ...cur, x, y, tilting } } };
}
