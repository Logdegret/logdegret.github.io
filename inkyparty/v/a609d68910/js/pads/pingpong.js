// The Ping Pong controller: one big bat. Swing the phone, swipe, or (without motion) just tap. The ring closes in as the ball comes.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CSS = `.pingpong{flex:1;min-height:0;border-radius:28px;background:var(--card);touch-action:none;display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr);justify-items:center;align-items:center;gap:6px;padding:18px 14px;text-align:center;transition:background .15s;overflow:hidden;position:relative}
.pingpong *{pointer-events:none}.pingpong h1{font-size:clamp(34px,11vw,54px)}.pingpong p{font-size:18px;min-height:2.7em;display:flex;align-items:center}
.pingpong-art{width:100%;height:100%;min-height:0;container-type:size;display:grid;place-items:center}.pingpong-art div{position:relative;width:min(100cqw,100cqh,380px);aspect-ratio:1;display:grid;place-items:center}.pingpong-art svg{width:70%;height:70%;overflow:visible;transition:transform .15s}.pingpong-art i{position:absolute;inset:16%;border-radius:50%;border:9px solid #ffd23f;opacity:0}
.pingpong.wait{background:#0f3f60}.pingpong.wait svg,.pingpong.lost svg{opacity:.45}.pingpong.yours,.pingpong.serve{background:var(--me)}.pingpong.yours p,.pingpong.serve p{color:#fff}.pingpong.yours h1,.pingpong.serve h1,.pingpong.go h1{text-shadow:0 2px 0 #0f3350,0 0 10px #0f3350aa}.pingpong.yours p,.pingpong.serve p{text-shadow:0 1px 6px #0f3350}
.pingpong.serve svg{animation:pingpong-wag .9s ease-in-out infinite alternate}.pingpong.go{box-shadow:inset 0 0 0 10px #ffd23f}.pingpong.go svg{transform:scale(1.14) rotate(-14deg)}.pingpong.hot svg{animation:pingpong-hit .28s}.pingpong.won{background:#23853f}
@keyframes pingpong-wag{from{transform:rotate(-12deg)}to{transform:rotate(14deg)}}@keyframes pingpong-hit{0%{transform:rotate(38deg) scale(1.15)}60%{transform:rotate(-46deg) scale(1.2)}100%{transform:none}}
@media (orientation:landscape) and (max-height:480px){.pingpong{grid-template:1fr 1fr/minmax(0,.85fr) minmax(0,1.15fr);padding:10px 18px;gap:4px 14px}.pingpong-art{grid-row:1/3}.pingpong h1{align-self:end;font-size:40px}.pingpong p{align-self:start}}
@media (prefers-reduced-motion:reduce){.pingpong.serve svg{animation:none}}`;
const BAT = `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(28 50 50)" stroke="#0f3350" stroke-width="4" stroke-linejoin="round"><rect x="42" y="62" width="16" height="36" rx="7" fill="#e0a45c"/><ellipse cx="50" cy="37" rx="33" ry="35" fill="#f0c27c"/><path d="M19 47A33 35 0 1 1 81 47Q66 57 50 57T19 47Z" fill="#ff3d4f"/><path d="M32 25Q38 13 50 11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/></g></svg>`;
export function pad(d, api) {
  const { root, el } = api, style = el('style', '', CSS), box = el('div', 'pingpong'), h = el('h1'), art = el('div', 'pingpong-art'), p = el('p'); art.innerHTML = `<div>${BAT}<i></i></div>`; const ring = art.querySelector('i'); h.setAttribute('aria-live', 'polite'); box.append(h, art, p); root.append(style, box);
  let now = 'ready', timers = [], anim = null; const later = (f, ms) => timers.push(setTimeout(f, ms)), clear = () => { timers.forEach(clearTimeout); timers = []; anim?.cancel(); anim = null; box.classList.remove('go') };
  const how = () => api.motion ? 'Swing your phone like a bat. Swing left or right to aim.' : 'Swipe or tap when the ball reaches you. Swipe left or right to aim.';
  const HELP = { ready: how, yours: how, serve: () => api.motion ? 'Swing your phone to start.' : 'Swipe or tap to start.', wait: () => 'Watch the ball on the TV.', hit: () => '', won: () => '', lost: () => 'Next one is yours!' };
  function set(o) {
    if (o.title != null) h.textContent = o.title; if (o.now == null || !HELP[o.now]) return; const again = o.now === now && o.now === 'yours' && !(o.ms > 0); now = o.now; if (again) return;   // a swing that came too early: the ring keeps closing
    clear(); box.className = 'pingpong ' + now; p.textContent = HELP[now]();
    if (now === 'yours') { const ms = clamp(+o.ms || 800, 100, 3000), early = Math.max(0, ms - 170); anim = ring.animate([{ transform: 'scale(1.75)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'scale(.92)', opacity: 1 }], { duration: ms, fill: 'forwards' }); later(() => { h.textContent = 'Swing!'; box.classList.add('go') }, early) }
  }
  // ---------- hitting ----------
  let last = 0; function hit(power, x) { const t = performance.now(); if (t - last < 220) return; last = t; api.send({ k: 'swing', p: Math.round(clamp(power, 0, 1) * 100) / 100, x: Math.round(clamp(x, -1, 1) * 100) / 100 }); box.classList.remove('hot'); void box.offsetWidth; box.classList.add('hot') }
  let a = null; box.onpointerdown = e => { if (a) return; e.preventDefault(); try { box.setPointerCapture(e.pointerId) } catch {} a = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } };
  box.onpointermove = e => { if (!a || e.pointerId !== a.id || a.done) return; const dx = e.clientX - a.x, dy = e.clientY - a.y, l = Math.hypot(dx, dy); if (l > 48) { a.done = true; const side = dx / l; hit(l / Math.max(16, performance.now() - a.t) / 2.4, Math.abs(side) < .25 ? 0 : side * 1.15) } };
  box.onpointerup = e => { if (a && e.pointerId === a.id) { const tap = !a.done && !api.motion && performance.now() - a.t < 500; a = null; if (tap) hit(.42, 0) } }; box.onpointercancel = () => a = null;
  // Which way the phone was swung: how far it turned round the line that points up, however it is held. Turning left counts as aiming left.
  let up = null, turns = []; const move = e => {
    const g = e.accelerationIncludingGravity, r = e.rotationRate, t = performance.now(); if (!g || g.x == null || !r) return; const s = /iPhone|iPad|Mac/.test(navigator.userAgent) ? -1 : 1, n = Math.hypot(g.x, g.y, g.z) || 1, spin = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0), q = [s * g.x / n, s * g.y / n, s * g.z / n]; if (!up || spin < 120) up = up ? up.map((v, i) => v + (q[i] - v) * .25) : q;
    turns.push([t, ((r.beta || 0) * up[0] + (r.gamma || 0) * up[1] + (r.alpha || 0) * up[2]) * clamp(e.interval > 1 ? e.interval / 1000 : e.interval || .016, .004, .05)]); while (turns.length && t - turns[0][0] > 260) turns.shift();
  };
  addEventListener('devicemotion', move);
  api.onSwing(power => { const left = turns.reduce((sum, q) => sum + q[1], 0), x = clamp(-left / 50, -1, 1); turns = []; hit(power, Math.abs(x) < .2 ? 0 : x) });
  set({ title: '', now: 'ready', ...d });
  return { set, stop() { clear(); removeEventListener('devicemotion', move) } };
}
