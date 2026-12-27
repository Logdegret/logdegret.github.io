// The putting controller: turn the dial to aim (it matches the picture on the TV), then pull back on the strip and let go.
const CSS = `.golf-pad{flex:1;min-height:0;display:grid;grid-template:auto minmax(0,1.25fr) minmax(0,1fr)/1fr;gap:10px;touch-action:none}
.golf-pad h1{font-size:24px;text-align:center}
.golf-dial{position:relative;min-height:0;border-radius:24px;background:var(--card);touch-action:none;overflow:hidden;display:flex;align-items:center;justify-content:center}
.golf-dial canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.golf-dial button{position:absolute;bottom:8px;width:62px;height:56px;padding:0;background:#0f3350;font-size:28px;border-radius:16px;touch-action:none}.golf-dial .l{left:8px}.golf-dial .r{right:8px}
.golf-pull{position:relative;min-height:0;border-radius:24px;background:var(--card);touch-action:none;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:2px;padding:10px}
.golf-pull i{position:absolute;left:0;right:0;top:0;height:0;background:var(--me)}
.golf-pull::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(#0000 0 calc(33.4% - 2px),#ffffff24 calc(33.4% - 2px) 33.4%);pointer-events:none}
.golf-pull b{position:relative;z-index:1;font-weight:900;font-size:30px;line-height:1.1;text-shadow:0 2px 5px #000a}.golf-pull span{position:relative;z-index:1;color:var(--dim);font-size:16px;text-shadow:0 1px 3px #000a}.golf-pull.on span{color:#fff}
.golf-swing{position:absolute;z-index:2;right:8px;bottom:8px;padding:10px 14px;font-size:16px;background:#0f3350;touch-action:none}.golf-swing.down{background:var(--me)}
.golf-wait{position:absolute;inset:0;z-index:3;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:12px;padding:16px}.golf-wait h1{font-size:clamp(28px,8vw,42px)}
.golf-box{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}.golf-box [hidden]{display:none}
@media (orientation:landscape){.golf-pad{grid-template:auto minmax(0,1fr)/1.25fr 1fr;gap:6px 12px}.golf-pad>h1{grid-column:1/-1;font-size:20px}}`;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function pad(d, api) {
  const { el, root } = api, box = el('div', 'golf-box'), g = el('div', 'golf-pad'), h = el('h1'), dial = el('div', 'golf-dial'), cv = el('canvas'), lb = el('button', 'l', '‹'), rb = el('button', 'r', '›'), pull = el('div', 'golf-pull'), fill = el('i'), word = el('b', '', 'Pull down'), hint = el('span', '', 'Let go to putt'), wait = el('div', 'golf-wait'), wh = el('h1'), wp = el('p'), style = el('style', '', CSS);
  lb.ariaLabel = 'Turn a little left'; rb.ariaLabel = 'Turn a little right'; wait.append(wh, wp); dial.append(cv, lb, rb); pull.append(fill, word, hint); g.append(h, dial, pull); box.append(style, g, wait); root.append(box);
  let a = 0, p = 0, ready = false, grab = null, last = null, drag = null, turn = 0, turnAt = 0, sent = '', again = 0, armed = false, colour = '';
  // the dial: a ball seen from above with a big arrow
  function draw() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!r.width) return; if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr) }
    const x = cv.getContext('2d'), w = r.width, H = r.height, R = Math.min(w, H) / 2 - 8; colour ||= getComputedStyle(document.documentElement).getPropertyValue('--me').trim() || '#d9822b'; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, H); x.translate(w / 2, H / 2);
    const q = x.createRadialGradient(0, 0, R * .2, 0, 0, R); q.addColorStop(0, '#3f7a3c'); q.addColorStop(1, '#2c5a2c'); x.fillStyle = q; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); x.strokeStyle = '#ffffff55'; x.lineWidth = 2; for (let i = 0; i < 24; i++) { const t = i / 24 * 6.2832, k = i % 6 ? .94 : .88; x.beginPath(); x.moveTo(Math.sin(t) * R * k, -Math.cos(t) * R * k); x.lineTo(Math.sin(t) * R * .99, -Math.cos(t) * R * .99); x.stroke() }
    x.rotate(a); const s = R * .085, tip = R * .84; x.lineJoin = 'round'; x.beginPath(); x.moveTo(-s, 0); x.lineTo(-s, -tip + R * .26); x.lineTo(-s * 2.5, -tip + R * .26); x.lineTo(0, -tip); x.lineTo(s * 2.5, -tip + R * .26); x.lineTo(s, -tip + R * .26); x.lineTo(s, 0); x.closePath(); x.strokeStyle = '#0008'; x.lineWidth = 6; x.stroke(); x.fillStyle = '#fff'; x.fill();
    x.rotate(-a); const b = R * .2, m = x.createRadialGradient(-b * .35, -b * .4, b * .1, 0, 0, b); m.addColorStop(0, '#fff'); m.addColorStop(.35, colour); m.addColorStop(1, colour); x.shadowColor = '#0009'; x.shadowBlur = 10; x.shadowOffsetY = 4; x.fillStyle = m; x.beginPath(); x.arc(0, 0, b, 0, 7); x.fill(); x.shadowColor = '#0000';
  }
  const show = () => { fill.style.height = p * 100 + '%'; pull.classList.toggle('on', p > 0); word.textContent = p < .03 ? 'Pull down' : p < .25 ? 'Soft' : p < .5 ? 'Medium' : p < .78 ? 'Strong' : 'Very strong'; hint.textContent = p < .03 ? drag ? 'Slide back up to cancel' : 'Let go to putt' : 'Let go to putt' };
  function set(o) { if (o.aim != null && !grab && !drag && !turn && Number.isFinite(o.aim)) a = o.aim; if (o.title != null) { h.textContent = o.title; wh.textContent = o.title } if (o.text != null) wp.textContent = o.text; if (o.ready != null) { if (o.ready && !ready) api.buzz(40); ready = !!o.ready; if (!ready) { p = 0; drag = grab = null; turn = 0; armed = false; sw?.classList.remove('down') } wait.hidden = ready; g.inert = !ready } show(); draw() }
  const go = v => { if (!ready || v < .03) return; ready = false; api.buzz(25 + v * 40); api.send({ k: 'putt', a: Math.round(a * 1e4) / 1e4, p: Math.round(v * 1000) / 1000 }); wh.textContent = 'Rolling'; wp.textContent = 'Look at the TV.'; wait.hidden = false; p = 0; drag = grab = null; turn = 0; show(); setTimeout(() => { if (alive && !ready && wh.textContent === 'Rolling') api.send({ k: 'hey' }) }, 6000) };
  let alive = true;
  // far from the arrow: it jumps to your finger. Close to it: slow moves turn it finely
  const angle = e => { const r = dial.getBoundingClientRect(); return [Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)), Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2)] };
  dial.addEventListener('pointerdown', e => { if (!ready || grab || e.target === lb || e.target === rb) return; e.preventDefault(); try { dial.setPointerCapture(e.pointerId) } catch {} const [t] = angle(e); if (Math.abs(wrap(t - a)) > .5) a = t; grab = e.pointerId; last = [t, e.timeStamp || performance.now()]; draw() });
  dial.addEventListener('pointermove', e => { if (e.pointerId !== grab) return; const [t, far] = angle(e); if (far < 16) return; const now = e.timeStamp || performance.now(), da = wrap(t - last[0]), sp = Math.abs(da) / Math.max(.004, (now - last[1]) / 1000); a = wrap(a + da * clamp(.35 + sp * .55, .35, 1)); if (sp > 2.5 && Math.abs(wrap(t - a)) > .25) a = wrap(a + wrap(t - a) * .35); last = [t, now]; draw() });
  const letGo = e => { if (e.pointerId === grab) grab = null }; dial.addEventListener('pointerup', letGo); dial.addEventListener('pointercancel', letGo);
  for (const [b, s] of [[lb, -1], [rb, 1]]) api.press(b, () => { if (!ready) return; a = wrap(a + s * .012); turn = s; turnAt = performance.now(); draw() }, () => turn = 0);
  // pull back and let go
  pull.addEventListener('pointerdown', e => { if (!ready || drag || e.target.closest('button')) return; e.preventDefault(); try { pull.setPointerCapture(e.pointerId) } catch {} drag = { id: e.pointerId, y: e.clientY, k: 0 }; show() });
  pull.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; p = clamp((e.clientY - drag.y - 6) / clamp(pull.clientHeight * .72, 90, 210), 0, 1); const k = Math.floor(p * 10); if (k !== drag.k) { drag.k = k; api.buzz(6) } show() });
  pull.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; const v = p; drag = null; p = 0; show(); go(v) }); pull.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) { drag = null; p = 0; show() } });
  // or a real swing, only while the button is held so that nobody putts by accident
  let sw = null; if (api.motion) { sw = el('button', 'golf-swing', 'Hold and swing'); pull.append(sw); api.press(sw, () => armed = true, () => armed = false); api.onSwing(v => { if (armed) { armed = false; go(clamp(.1 + v * .8, .1, .9)) } }) }
  const t = setInterval(() => { if (!ready) return; if (turn && performance.now() - turnAt > 280) { a = wrap(a + turn * .012); draw() } const m = { k: 'a', a: Math.round(a * 1e4) / 1e4, p: Math.round(p * 100) / 100 }, k = m.a + ',' + m.p; if (k === sent && ++again > 24) return; if (k === sent && again % 8) return; if (k !== sent) again = 0; api.stream(m); sent = k }, 40);
  addEventListener('resize', draw); const late = setTimeout(draw, 60); set({ ready: false, title: '', text: '', ...d });
  return { set, stop() { alive = false; clearInterval(t); clearTimeout(late); removeEventListener('resize', draw) } };
}
