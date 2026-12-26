// Rhythm's controller: two drum-pad buttons that glow with the beat, and a strip for the shake or swipe.
// Every press carries the moment it happened on this phone's own clock; the TV works out the rest.
export function pad(d, api) {
  const { el, root } = api, css = el('style', '', `.rhythm-top{flex:none;height:92px;border-radius:22px;background:var(--card);touch-action:none;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:900;font-size:21px;padding:0 14px;line-height:1.15}
.rhythm-top i,.rhythm-pad i{position:absolute;inset:0;opacity:0;pointer-events:none}.rhythm-top i{background:linear-gradient(#ffd978,#e39a1c)}.rhythm-top span{position:relative}.rhythm-top.hit{outline:4px solid #ffe3a1;outline-offset:-4px}
.rhythm-pads{flex:1;min-height:0;display:flex;gap:14px;touch-action:none}.rhythm-pads .big{position:relative;overflow:hidden;min-width:0;padding:8px;font-size:clamp(26px,8vw,44px);touch-action:none}.rhythm-pads .big span{position:relative}
.rhythm-pad i.b{background:radial-gradient(circle at 50% 45%,#fff9,#fff0 72%)}.rhythm-pad i.h{box-shadow:inset 0 0 0 9px #fff,inset 0 0 46px #fffc;border-radius:28px}.rhythm-say{flex:none;text-align:center;font-weight:900;font-size:22px;line-height:1.2;min-height:1.2em}
@media (orientation:landscape) and (max-height:480px){.rhythm-top{height:58px;font-size:18px}.rhythm-say{font-size:17px}}`);
  const say = el('div', 'rhythm-say', d.title || ''), top = el('div', 'rhythm-top'), glowT = el('i'), text = el('span'), pads = el('div', 'rhythm-pads'), lit = [];
  text.textContent = api.motion ? 'Shake your phone, or swipe here' : 'Swipe here'; top.append(glowT, text); let raf, sayT, hitT, lastShake = -1e9;
  // the browser notes when a finger really landed, which is a little before this code runs
  const at = e => { const now = performance.now(), t = e?.timeStamp; return Math.round((t > now - 250 && t <= now ? t : now) * 10) / 10 };
  ['Left', 'Right'].forEach((name, s) => { const b = el('button', 'big rhythm-pad'), beat = el('i', 'b'), hint = el('i', 'h'); b.append(beat, hint, el('span', '', name)); api.press(b, e => { const t = at(e); api.send({ k: 'd', s, at: t }); api.buzz(10) }, () => api.send({ k: 'u', s, at: at() })); lit.push([beat, hint]); pads.append(b) });
  const shake = t => { if (t - lastShake < 280) return; lastShake = t; api.send({ k: 's', at: t }); api.buzz(35); top.classList.add('hit'); clearTimeout(hitT); hitT = setTimeout(() => top.classList.remove('hit'), 180) };
  api.onSwing(() => shake(at() - 40));   // a shake is only recognised just after its strongest moment
  let from = null; top.addEventListener('pointerdown', e => { try { top.setPointerCapture(e.pointerId) } catch {} from = [e.clientX, e.clientY]; if (api.kid()) { from = null; shake(at(e)) } });
  top.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 22) { from = null; shake(at(e)) } }); top.addEventListener('pointerup', () => from = null); top.addEventListener('pointercancel', () => from = null); top.addEventListener('contextmenu', e => e.preventDefault());
  root.append(css, say, top, pads);
  // beat: {t: when the first beat is, gap: ms between beats, n: how many}. notes: [[ms after t, 0 left | 1 right | 2 shake, ms held]]
  let next = 0; const draw = () => {
    raf = requestAnimationFrame(draw); const now = performance.now(), b = d.beat; let g = 0; const h = [0, 0, 0];
    if (b && b.gap > 100) { const x = (now - b.t) / b.gap, i = Math.floor(x); if (x >= 0 && i < b.n) g = Math.exp(-(x - i) * 4.5) * (i % 4 ? .38 : .95) }
    const l = b && Array.isArray(d.notes) ? d.notes : null; if (l) { if (next > l.length) next = 0; while (next < l.length && b.t + l[next][0] + l[next][2] < now - 160) next++; for (let i = next; i < l.length; i++) { const w = b.t + l[i][0] - now; if (w > 420) break; h[l[i][1]] = Math.max(h[l[i][1]], w > 0 ? (1 - w / 420) ** 2 * .9 : now < b.t + l[i][0] + l[i][2] ? .85 : Math.max(0, 1 + (w + l[i][2]) / 160)) } }
    lit.forEach(([beat, hint], s) => { beat.style.opacity = g.toFixed(2); hint.style.opacity = h[s].toFixed(2) }); glowT.style.opacity = h[2].toFixed(2); top.style.color = h[2] > .45 ? '#2a1a02' : '';
  }; draw();
  return {
    set(o) {
      if (o.ping != null) api.send({ k: 'p', n: o.ping, at: performance.now() });
      if (o.notes || o.beat) next = 0;
      if (o.title != null) { say.textContent = o.title; clearTimeout(sayT) } if (o.flash) { say.textContent = o.flash; clearTimeout(sayT); sayT = setTimeout(() => say.textContent = d.title || '', 1500) }
    },
    stop() { cancelAnimationFrame(raf); clearTimeout(sayT); clearTimeout(hitT) },
  };
}
