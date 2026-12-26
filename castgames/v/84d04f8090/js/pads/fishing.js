// The fishing rod: flick to cast, pull up on the bite, then circle a thumb on the reel and mind the line.
// d: {s state, note, T tension 0..1, run 0 calm / 1 about to run / 2 running, m metres left, sum, gold, help}
export function pad(d, api) {
  const { el, root } = api, cur = { s: 'cast', note: '', T: 0, run: 0, m: 0, sum: '0.0', gold: false, ...d }, TAU = Math.PI * 2;
  const css = el('style', '', `.fishing-pad{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;border-radius:26px;background:var(--card);touch-action:none;position:relative;overflow:hidden;padding:16px;text-align:center;transition:background .18s}
.fishing-pad.bite{background:var(--me)}.fishing-pad.bite p{color:#fff}.fishing-pad .fishing-top{flex:none;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none;min-height:92px;justify-content:center}.fishing-pad h1{font-size:clamp(30px,9.5vw,46px)}
.fishing-pad canvas{flex:1;min-height:0;width:100%;display:block;touch-action:none}.fishing-sum{display:flex;justify-content:space-between;align-items:center;gap:12px;font-weight:700}.fishing-sum button{padding:10px 18px;font-size:17px}
@media (orientation:landscape) and (max-height:480px){.fishing-pad{flex-direction:row;padding:10px}.fishing-pad .fishing-top{flex:0 0 44%;min-height:0}.fishing-pad h1{font-size:34px}.fishing-pad canvas{width:0;height:100%}}`);
  const box = el('div', 'fishing-pad'), top = el('div', 'fishing-top'), h = el('h1'), p = el('p'), c = el('canvas'), g = c.getContext('2d'), foot = el('div', 'fishing-sum'), sum = el('span'), back = el('button', '', 'Reel in');
  top.append(h, p); box.append(top, c); foot.append(sum, back); root.append(css, box, foot); back.onclick = () => api.send({ k: 'in' });
  const me = getComputedStyle(document.documentElement).getPropertyValue('--me').trim() || '#d9822b';
  let raf = 0, dead = false, turns = 0, spin = 0, sent = 0, a = null, dir = 0, id = null, start = null, shown = cur.T, last = performance.now(), beat = 0, pulse = 0, W = 1, H = 1, flash = 0;
  const words = () => {
    const how = api.motion ? 'Flick your phone forwards, or swipe up.' : 'Swipe up. A faster swipe goes further.';
    return { cast: ['Cast', cur.note || `${how} Bigger fish live further out.`], fly: ['Casting', ''], wait: ['Wait for the bite', cur.note || 'The float will twitch first. Pull only when it goes under.'], bite: ['Pull up now!', api.motion ? 'Lift your phone fast, or swipe up.' : cur.help ? 'Swipe up or tap.' : 'Swipe up, fast.'],
      fight: cur.run === 2 ? ['Let it run!', 'Stop reeling until it calms down.'] : cur.run === 1 ? ['Slow down', 'It is about to run.'] : cur.T > .78 ? ['Careful!', 'The line is close to snapping.'] : ['Reel it in', 'Circle your thumb on the reel.'], snap: ['It got away', cur.note], done: ['Time is up', cur.note || 'Look at the TV.'] }[cur.s] || ['Look at the TV', ''];
  };
  function text() { const [t, s] = words(); if (h.textContent !== t) h.textContent = t; if (p.textContent !== s) p.textContent = s; p.hidden = !s; box.classList.toggle('bite', cur.s === 'bite'); sum.textContent = `${cur.gold ? 'Double weight!' : 'Your catch:'} ${cur.sum} kg`; back.style.visibility = cur.s === 'wait' ? 'visible' : 'hidden' }
  const pull = v => { if (!['cast', 'wait', 'bite'].includes(cur.s)) return; flash = 1; api.buzz(25); api.send({ k: 'pull', p: Math.round(Math.max(0, Math.min(1, v)) * 100) / 100 }) };
  api.onSwing(v => pull(v));
  const angle = e => { const r = c.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return Math.hypot(x, y) < Math.min(r.width, r.height) * .07 ? null : Math.atan2(y, x) };
  const down = e => { if (id != null) return; e.preventDefault(); id = e.pointerId; try { box.setPointerCapture(id) } catch {} a = angle(e); dir = 0; start = [e.clientX, e.clientY, performance.now()]; if (cur.s === 'bite' && cur.help) { start = null; pull(.6) } };
  const move = e => {
    if (e.pointerId !== id) return;
    if (cur.s === 'fight') { const n = angle(e); if (n != null && a != null) { let q = n - a; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; if (Math.abs(q) < 1.6) { dir = dir * .8 + q; if (Math.sign(q) === Math.sign(dir)) { turns += Math.abs(q) / TAU } spin += q } } if (n != null) a = n; start = null; return }
    if (!start) return; const up = start[1] - e.clientY, side = Math.abs(e.clientX - start[0]); if (up < 0) { start = [e.clientX, e.clientY, performance.now()]; return } if (up > 55 && up > side * .8) { const v = up / Math.max(16, performance.now() - start[2]); start = null; pull(.08 + (v - .25) / 2.3) }
  };
  const off = e => { if (e.pointerId === id) { id = null; a = null; start = null } };
  box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); box.addEventListener('pointerup', off); box.addEventListener('pointercancel', off); box.addEventListener('contextmenu', e => e.preventDefault());
  const colour = T => T > .8 ? '#ff4630' : T > .6 ? '#ffbe34' : '#52c867';
  function reel(R) {
    const T = Math.max(0, Math.min(1, shown)), k = colour(T), A = Math.PI * .75, B = Math.PI * 1.5; g.lineCap = 'round';
    // tension round the edge: green is safe, red is about to snap
    g.lineWidth = R * .16; for (const [f, t, q] of [[0, .6, '#52c867'], [.6, .8, '#ffbe34'], [.8, 1, '#ff4630']]) { g.strokeStyle = q + '40'; g.lineCap = 'butt'; g.beginPath(); g.arc(0, 0, R * .9, A + B * f, A + B * t); g.stroke() } g.lineCap = 'round'; g.strokeStyle = k; g.beginPath(); g.arc(0, 0, R * .9, A, A + B * Math.max(.01, T)); g.stroke();
    const n = A + B * T; g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.cos(n) * R * .9, Math.sin(n) * R * .9, R * .1, 0, TAU); g.fill();
    const m = g.createLinearGradient(-R, -R, R, R); m.addColorStop(0, '#e4e7ea'); m.addColorStop(.35, '#8b9299'); m.addColorStop(.55, '#c9ced3'); m.addColorStop(1, '#5a6068'); g.fillStyle = m; g.beginPath(); g.arc(0, 0, R * .72, 0, TAU); g.fill(); g.lineWidth = 2; g.strokeStyle = '#0008'; g.stroke();
    g.save(); g.rotate(spin); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU; g.fillStyle = '#0f3350cc'; g.beginPath(); g.arc(Math.cos(q) * R * .53, Math.sin(q) * R * .53, R * .085, 0, TAU); g.fill() } g.strokeStyle = '#ffffff30'; g.lineWidth = 1.5; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(0, 0, R * (.2 + i * .0085), 0, TAU); g.stroke() }
    g.strokeStyle = '#23262a'; g.lineWidth = R * .13; g.beginPath(); g.moveTo(-R * .16, 0); g.lineTo(R * .5, 0); g.stroke(); g.fillStyle = me; g.shadowColor = '#000a'; g.shadowBlur = R * .12; g.shadowOffsetY = R * .05; g.beginPath(); g.arc(R * .5, 0, R * .2, 0, TAU); g.fill(); g.shadowColor = 'transparent'; const s = g.createRadialGradient(R * .44, -R * .07, 0, R * .5, 0, R * .2); s.addColorStop(0, '#fff9'); s.addColorStop(1, '#0003'); g.fillStyle = s; g.beginPath(); g.arc(R * .5, 0, R * .2, 0, TAU); g.fill(); g.restore();
    g.fillStyle = '#23262a'; g.beginPath(); g.arc(0, 0, R * .13, 0, TAU); g.fill(); g.fillStyle = '#f6f1e8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.round(R * .15)}px Figtree, sans-serif`; g.fillText(`${cur.m} m`, 0, R * .88);
  }
  function float(R, t) {   // the float on the water, seen from the side
    const s = cur.s, w = R * .55, y = s === 'bite' ? R * .3 + Math.sin(t * 24) * R * .06 : s === 'wait' ? Math.sin(t * 2) * R * .03 : 0, sy = R * .22; g.strokeStyle = s === 'bite' ? '#fff' : '#6fa7b8'; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const q = (t * (s === 'bite' ? 1.4 : .35) + i / 3) % 1; g.globalAlpha = 1 - q; g.lineWidth = R * .025; g.beginPath(); g.ellipse(0, sy, w * (.35 + q * 1.2), w * (.35 + q * 1.2) * .26, 0, 0, TAU); g.stroke() } g.globalAlpha = 1;
    g.save(); g.beginPath(); g.rect(-R * 2, -R * 2, R * 4, R * 2 + sy); g.clip(); g.translate(0, y); g.rotate(Math.sin(t * 1.4) * .08); g.strokeStyle = '#efe9da'; g.lineWidth = R * .035; g.beginPath(); g.moveTo(0, -R * .3); g.lineTo(0, -R * .72); g.stroke(); const b = (q, f, k) => { g.fillStyle = q; g.beginPath(); g.ellipse(0, sy - R * .16, R * .2, R * .34, 0, f, k); g.fill() }; b('#f6f2e6', 0, TAU); b(s === 'bite' ? '#0f3350' : me, Math.PI, TAU); g.restore();
  }
  function arrow(R, t) { const q = (t * .9) % 1, y = R * .45 - q * R * .7; g.globalAlpha = Math.sin(q * Math.PI); g.strokeStyle = '#fff'; g.lineWidth = R * .11; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-R * .3, y); g.lineTo(0, y - R * .3); g.lineTo(R * .3, y); g.moveTo(0, y - R * .25); g.lineTo(0, y + R * .4); g.stroke(); g.globalAlpha = 1 }
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000), t = now / 1000; last = now; shown += (cur.T - shown) * Math.min(1, dt * 9); flash = Math.max(0, flash - dt * 4);
    const w = c.clientWidth, hh = c.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (w !== W || hh !== H || c.width !== Math.round(w * r)) { W = w; H = hh; c.width = Math.round(w * r); c.height = Math.round(hh * r) } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2, H / 2); const R = Math.min(W, H) / 2 * .97; if (R < 10) return;
    if (cur.s === 'fight') reel(R); else if (cur.s === 'cast') arrow(R, t); else if (cur.s === 'wait' || cur.s === 'bite') float(R, t);
    if (cur.s === 'fight') { const T = shown; box.style.background = cur.run === 2 || T > .8 ? `rgb(${Math.round(90 + Math.sin(t * 16) * 26)},26,18)` : T > .6 ? '#5a4312' : '#1f3a26' } else box.style.background = flash ? me : '';
  }
  // the reel goes out as a running total, so a lost message costs nothing; the buzzing grows with the tension
  const tick = setInterval(() => {
    if (turns !== sent && api.stream({ k: 'r', v: Math.round(turns * 1000) / 1000 })) sent = turns; if (cur.s !== 'fight') return; const now = performance.now(), T = cur.T; if (T > .66 && now > beat) { const hard = T > .84; beat = now + (hard ? 140 : 330); api.buzz(hard ? 85 : 30) }
  }, 40);
  text(); raf = requestAnimationFrame(frame);
  return {
    set(o) { const was = cur.s, run = cur.run; Object.assign(cur, o); if (cur.s !== was) { start = null; if (cur.s === 'fight') { shown = cur.T; a = null; sent = -1 } } if (cur.s === 'fight' && cur.run === 2 && run !== 2) api.buzz(120); text() },
    stop() { dead = true; cancelAnimationFrame(raf); clearInterval(tick); api.onSwing(null) },
    get state() { return { ...cur, turns } },
  };
}
