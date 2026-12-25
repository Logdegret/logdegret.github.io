// The bowling controller: slide the ball and the target, then hold the ball, swing the phone and let go. A swipe up does the same.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function pad(d, api) {
  const { root, el, buzz } = api; let go = !!d.go, x = clamp(+d.x || 0, -1, 1), a = clamp(+d.a || 0, -1, 1), up = d.up ?? 1023, since = performance.now();
  const css = el('style', '', `.bowling{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px}.bowling h1{font-size:24px;text-align:center}
.bowling-lane{flex:1.15;min-height:0;position:relative;touch-action:none;border-radius:20px;overflow:hidden;background:#0f3350}.bowling-lane canvas{position:absolute;inset:0;width:100%;height:100%}
.bowling-ball{flex:1;min-height:0;position:relative;touch-action:none;border-radius:24px;background:var(--card);display:flex;align-items:center;justify-content:center;gap:16px;padding:12px 18px;text-align:left;transition:opacity .2s}
.bowling-ball i{flex:none;height:min(78%,130px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0,#fff0 26%),radial-gradient(circle at 40% 35%,var(--me) 35%,#000 135%);box-shadow:0 10px 18px #0009;position:relative;pointer-events:none}
.bowling-ball i::before{content:'';position:absolute;left:56%;top:30%;width:10%;height:10%;border-radius:50%;background:#0b0908;box-shadow:1.4em 0 0 #0b0908,.7em 1.3em 0 #0b0908}
.bowling-ball p{color:var(--ink);font-weight:700;font-size:18px;pointer-events:none}.bowling-ball.off{opacity:.4}.bowling-ball.held{background:var(--me)}
@media (orientation:landscape) and (max-height:480px){.bowling{display:grid;grid-template:auto 1fr/1.2fr 1fr}.bowling h1{grid-column:1/-1;font-size:20px}}`);
  const box = el('div', 'bowling'), h = el('h1', '', d.title || ''), lane = el('div', 'bowling-lane'), c = el('canvas'), g = c.getContext('2d'), ball = el('div', 'bowling-ball'), say = el('p'); lane.append(c); ball.append(el('i'), say); box.append(h, lane, ball); root.append(css, box);
  const text = t => say.textContent = t || (!go ? 'You can line up now. Wait for your turn to roll.' : api.motion ? 'Hold the ball, swing your phone, then let go. Or swipe up.' : 'Swipe up on the ball. Curve the swipe to spin it.');
  const show = () => { ball.classList.toggle('off', !go); text() };

  // ---------- lining up ----------
  let W = 1, H = 1; const near = () => H * .8, far = () => H * .24, wide = z => (W * .86) * (z ? .46 : 1), px = (v, z) => W / 2 + v * wide(z) / 2;   // z: 0 at the foul line, 1 at the pins
  function draw() {
    const r = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r) } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
    const quad = (l, m, y0, y1) => { g.beginPath(); g.moveTo(px(l, 0), y0); g.lineTo(px(l, 1), y1); g.lineTo(px(m, 1), y1); g.lineTo(px(m, 0), y0); g.closePath() }, bottom = H, top = far(); const wd = g.createLinearGradient(0, bottom, 0, top); wd.addColorStop(0, '#d9a261'); wd.addColorStop(1, '#f0cb92');
    g.fillStyle = '#1b4668'; quad(-1.16, 1.16, bottom, top); g.fill(); g.fillStyle = wd; quad(-1, 1, bottom, top); g.fill(); g.strokeStyle = '#8a572a44'; g.lineWidth = 1; for (let i = -9; i <= 9; i++) { g.beginPath(); g.moveTo(px(i / 10, 0), bottom); g.lineTo(px(i / 10, 1), top); g.stroke() }
    const s = W * .038; for (let i = 9; i >= 0; i--) { const row = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3, k = i - [0, 1, 3, 6][row], X = px((k - row / 2) * .58, 1), Y = top + 4 - row * s * .55, on = up >> i & 1; g.globalAlpha = on ? 1 : .16; g.fillStyle = '#fbf8f1'; g.beginPath(); g.ellipse(X, Y - s * .5, s * .36, s * .6, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(X, Y - s * 1.35, s * .2, s * .3, 0, 0, 7); g.fill(); g.fillStyle = '#c4281f'; g.fillRect(X - s * .15, Y - s * 1.14, s * .3, s * .12); g.globalAlpha = 1 }
    const me = getComputedStyle(document.documentElement).getPropertyValue('--me') || '#d9822b', bx = px(x * .76, 0), by = near(), ax = px(a * .95, 1), ay = top + s; g.strokeStyle = '#0f3350'; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([2, 15]); g.beginPath(); g.moveTo(bx, by); g.lineTo(ax, ay); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(ax, ay, 15, 0, 7); g.stroke(); g.strokeStyle = me; g.lineWidth = 5; g.stroke();
    const q = Math.min(30, H * .13), f = g.createRadialGradient(bx - q * .35, by - q * .4, 1, bx, by, q * 1.15); f.addColorStop(0, '#fff'); f.addColorStop(.3, me); f.addColorStop(1, '#0c2a43'); g.fillStyle = '#0005'; g.beginPath(); g.ellipse(bx + 3, by + q * .85, q, q * .35, 0, 0, 7); g.fill(); g.fillStyle = f; g.beginPath(); g.arc(bx, by, q, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '700 14px Figtree, system-ui, sans-serif'; g.textAlign = 'left'; g.shadowColor = '#000'; g.shadowBlur = 5; g.fillText('Aim', 10, ay + 5); g.fillText('Stand', 10, by + 5); g.shadowBlur = 0;
  }
  const fit = () => { W = lane.clientWidth || 1; H = lane.clientHeight || 1; draw() }, watch = new ResizeObserver(fit); watch.observe(lane);
  let grab = null, sent = ''; const tell = sure => { const k = Math.round(x * 100) + ',' + Math.round(a * 100); if (k === sent && !sure) return; if (sure) api.send({ k: 'aim', x, a }); else if (!api.stream({ k: 'aim', x, a })) return; sent = k };
  const tick = setInterval(() => grab && tell(), 40);
  lane.onpointerdown = e => { if (grab) return; e.preventDefault(); try { lane.setPointerCapture(e.pointerId) } catch {} const r = lane.getBoundingClientRect(), low = e.clientY - r.top > H * .52; grab = { id: e.pointerId, low, at: e.clientX, from: low ? x : a }; buzz(8) };
  lane.onpointermove = e => { if (!grab || e.pointerId !== grab.id) return; const v = grab.from + (e.clientX - grab.at) / (W * (grab.low ? .33 : .3)); if (grab.low) x = clamp(v, -1, 1); else a = clamp(v, -1, 1); draw() };
  lane.onpointerup = lane.onpointercancel = e => { if (grab && e.pointerId === grab.id) { grab = null; tell(true) } };

  // ---------- rolling ----------
  function roll(p, s) { if (!go) return; go = false; grab = null; buzz(40); api.send({ k: 'roll', p: clamp(p, 0, 1), s: clamp(s, -1, 1), x, a }); ball.classList.add('off'); say.textContent = 'Watch the TV!' }
  let hold = null, peak = 0, peakAt = 0, twists = []; const spinNow = now => { let t = 0; for (const [at, v] of twists) if (now - at < 380) t += v; const s = t / 75; return Math.abs(s) < .15 ? 0 : clamp(s, -1, 1) };
  // turning the wrist to the left (thumb over the top for a right hand) curves the ball left
  const move = e => { const q = e.acceleration, r = e.rotationRate, now = performance.now(), dt = clamp(e.interval > 1 ? e.interval / 1000 : e.interval || .016, .004, .05); if (r) { twists.push([now, (r.gamma || 0) * dt]); while (twists.length && now - twists[0][0] > 700) twists.shift() } if (!hold || !go) return;
    const f = q?.x != null ? Math.hypot(q.x, q.y, q.z) : e.accelerationIncludingGravity ? Math.abs(Math.hypot(e.accelerationIncludingGravity.x, e.accelerationIncludingGravity.y, e.accelerationIncludingGravity.z) - 9.8) : 0, v = f + (r ? Math.hypot(r.alpha || 0, r.beta || 0) / 45 : 0);
    if (v > 7 && (v > peak || now - peakAt > 450)) { peak = v; peakAt = now; hold.spin = spinNow(now) } if (peak > 17 && now - peakAt > 550) { roll((peak - 9) / 26, hold.spin); hold = null; peak = 0; ball.classList.remove('held') } };
  addEventListener('devicemotion', move);
  api.onSwing(p => { if (go && !hold && performance.now() - since > 900) roll(p, spinNow(performance.now())) });
  ball.onpointerdown = e => { if (hold || !go) return; e.preventDefault(); try { ball.setPointerCapture(e.pointerId) } catch {} hold = { id: e.pointerId, p: [[e.clientX, e.clientY, performance.now()]], spin: 0 }; peak = 0; ball.classList.add('held'); if (api.motion) say.textContent = 'Swing, then let go!'; buzz(12) };
  ball.onpointermove = e => { if (hold && e.pointerId === hold.id) hold.p.push([e.clientX, e.clientY, performance.now()]) };
  ball.onpointerup = e => {
    if (!hold || e.pointerId !== hold.id) return; const l = hold, now = performance.now(); hold = null; ball.classList.remove('held'); if (!go) return; if (peak && now - peakAt < 450) return roll((peak - 7) / 27, l.spin);
    l.p.push([e.clientX, e.clientY, now]); const end = l.p.at(-1), recent = l.p.filter(q => now - q[2] < 260), s = recent[0], rise = s[1] - end[1]; if (rise < Math.min(45, ball.clientHeight * .3) || recent.length < 2) return text(api.motion ? 'A bit more! Swing your phone, then let go.' : 'Swipe up, a bit longer and faster.');
    // the bend of the swipe is the spin: how far its middle lies from the straight line
    const len = Math.hypot(end[0] - s[0], end[1] - s[1]), m = recent.reduce((b, q) => { const o = ((q[0] - s[0]) * (end[1] - s[1]) - (q[1] - s[1]) * (end[0] - s[0])) / len; return Math.abs(o) > Math.abs(b) ? o : b }, 0), lean = (end[0] - s[0]) / rise; a = clamp(a + clamp(lean, -.5, .5) * .25, -1, 1); draw(); roll(len / Math.max(30, now - s[2]) / 2.4, clamp(m / len * 5, -1, 1));
  };
  ball.onpointercancel = () => { hold = null; ball.classList.remove('held') }; show(); fit();
  return {
    set(o) { if (o.title != null) h.textContent = o.title; if (o.up != null) { up = o.up; draw() } if (o.go != null && o.go !== go) { go = !!o.go; since = performance.now(); hold = null; ball.classList.remove('held'); show() } },
    stop() { clearInterval(tick); watch.disconnect(); removeEventListener('devicemotion', move) },
  };
}
