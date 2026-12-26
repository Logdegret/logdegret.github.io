// Boat Battle controller: steer by tilt or thumb, Gas, Boost and Reverse. Options: {auto, ready, note, view}
let thumb = false;   // remembered between rounds
export function pad(d, api) {
  const { el, press, root } = api; let x = 0, x0 = null, pid = null, gas = 0, rev = 0, boost = 0, ready = d.ready !== false, last = '', same = 0;
  const top = el('div', 'row'), how = el('button', ''), note = el('p', '', d.note || ''), body = el('div', 'drive'), st = el('div', 'steer'), wheel = el('div', 'wheel'), pe = el('div', 'pedals'), bo = el('button', 'big'), ga = el('button', 'big', d.auto ? 'Gas is automatic' : 'Gas'), re = el('button', 'big stop', 'Reverse');
  how.style.cssText = 'padding:9px 12px;font-size:16px;flex:none'; note.style.cssText = 'font-size:16px;line-height:1.2;text-align:right'; pe.style.gap = '10px'; body.style.flex = '1'; st.style.minWidth = '48%'; pe.style.minWidth = '0';
  for (const b of [bo, ga, re]) Object.assign(b.style, { padding: '4px 8px', minHeight: '0', fontSize: 'clamp(19px,5.4vmin,28px)', borderRadius: '22px' }); bo.style.flex = '1.3'; ga.style.flex = d.auto ? '.9' : '1.9'; re.style.flex = '.8';
  const tilting = () => api.motion && !thumb, label = () => { how.textContent = tilting() ? 'Steering: tilt' : 'Steering: thumb'; how.disabled = !api.motion };
  const paint = () => { bo.textContent = ready ? 'Boost' : 'Boost charging'; bo.style.background = ready ? '#d9760f' : ''; bo.classList.toggle('off', !ready) }; label(); paint();
  how.onclick = () => { thumb = !thumb; x = 0; label() };
  press(ga, () => gas = 1, () => gas = 0); press(re, () => rev = 1, () => rev = 0); press(bo, () => { boost = 1; if (ready) api.buzz(25) }, () => boost = 0);
  const end = e => { if (e.pointerId !== pid) return; pid = x0 = null; if (!tilting()) x = 0 };
  st.onpointerdown = e => { if (pid != null) return; e.preventDefault(); try { st.setPointerCapture(e.pointerId) } catch {} pid = e.pointerId; x0 = e.clientX }; st.onpointermove = e => { if (e.pointerId === pid && !tilting()) x = Math.max(-1, Math.min(1, (e.clientX - x0) / Math.max(40, st.clientWidth * .24))) }; st.onpointerup = st.onpointercancel = end;
  st.append(wheel); pe.append(bo, ga, re); body.append(st, pe); top.append(how, note); root.append(top, body); const unview = d.view ? api.gameView(body, st) : () => {};
  const t = setInterval(() => {
    if (tilting()) { const v = api.tilt.x * 3; x = Math.abs(v) < .06 ? 0 : Math.max(-1, Math.min(1, v)) } wheel.style.transform = `rotate(${x * 100}deg)`;
    const m = [Math.round(x * 50) / 50, gas, rev, boost], k = m.join(); if (k === last && ++same % 12) return; if (api.stream({ k: 'd', m })) { if (k !== last) same = 0; last = k }
  }, 34);
  return { set(o) { if (o.ready != null) { ready = !!o.ready; paint() } if (o.note != null) note.textContent = o.note; label() }, stop() { clearInterval(t); unview() } };
}
