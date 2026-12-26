// How the TV and the phones talk. Both join a room on Infinitian's Worker (CastRoom in worker.js), then connect directly to each
// other with WebRTC. The Worker allows a limited number of messages a day, shared with every other game, so once a phone is
// connected directly nothing else goes through it. If a network blocks direct connections, the room carries everything instead.
const local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|.*\.local$)/.test(location.hostname);
const SERVER = local ? `ws://${location.hostname}:8787` : 'wss://deepcut-answers.logankao99.workers.dev';
export const LOCAL = local;
const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(4))].map(n => LETTERS[n % LETTERS.length]).join('');
export const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, '0')).join('');

// a WebSocket that comes back by itself
function socket(path, onMsg, onState) {
  let ws, wait = 500, dead = false, beat, timer;
  const open = () => {
    clearTimeout(timer); ws = new WebSocket(SERVER + path());
    ws.onopen = () => { wait = 500; onState(true); clearInterval(beat); beat = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000) };
    ws.onmessage = e => { if (e.data !== 'pong') { let m; try { m = JSON.parse(e.data) } catch { return } onMsg(m) } };
    ws.onclose = e => { clearInterval(beat); onState(false); if (dead || e.code === 4000 || e.code === 4001) return; timer = setTimeout(open, wait); wait = Math.min(wait * 1.7, 8000) };
  };
  open();
  addEventListener('visibilitychange', () => { if (!document.hidden && !dead && ws.readyState === 3) open() });
  return { send: m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); return ws.readyState === 1 }, close: () => { dead = true; clearTimeout(timer); ws.close() } };
}

// the TV's side. on: {msg(id, d), in(id), out(id), state(ok), taken()}
export function hostRoom(code, key, on) {
  const pads = new Map(), blocked = new Set();   // id -> {pc, sure, fast, video}
  const s = socket(() => `/cast/${code}?role=tv&id=${key}`, async m => {
    if (m.t === 'no') { s.close(); return on.taken(m.x) }
    if (m.t === 'pads') return m.ids.forEach(on.in);
    if (m.t === 'in') return on.in(m.id);
    if (m.t === 'out') { if (!direct(m.id)) on.out(m.id); return }   // the room link dropped but the direct one is alive: still playing
    if (!m.from || !m.d || blocked.has(m.from) && m.d.t !== 'hi') return;
    if (m.d.t === 'offer') return answer(m.from, m.d);
    if (m.d.t === 'ice') { const p = pads.get(m.from); if (p && m.d.c) p.pc.addIceCandidate(m.d.c).catch(() => {}); return }
    on.msg(m.from, m.d);
  }, on.state);
  const direct = id => pads.get(id)?.sure?.readyState === 'open';
  async function answer(id, d) {
    pads.get(id)?.pc.close();
    const pc = new RTCPeerConnection(ICE), p = { pc }; pads.set(id, p);
    pc.onicecandidate = e => e.candidate && s.send({ to: id, d: { t: 'ice', c: e.candidate } });
    pc.ondatachannel = e => { p[e.channel.label] = e.channel; e.channel.onmessage = x => { let m; try { m = JSON.parse(x.data) } catch { return } on.msg(id, m) }; e.channel.onclose = () => { if (pads.get(id) === p) { pads.delete(id); on.out(id, true) } } };
    try { await pc.setRemoteDescription(d.sdp); const v = pc.getTransceivers().find(t => t.receiver.track.kind === 'video'); if (v) { v.direction = 'sendonly'; p.video = v.sender } await pc.setLocalDescription(await pc.createAnswer()); s.send({ to: id, d: { t: 'answer', sdp: pc.localDescription } }) } catch {}
  }
  return {
    direct,
    send(id, d) { if (direct(id)) try { return pads.get(id).sure.send(JSON.stringify(d)) } catch {} s.send({ to: id, d }) },
    canVideo: id => direct(id) && !!pads.get(id).video,
    // the picture on a phone: a video track, or null to stop
    video(id, track) {
      const p = pads.get(id), v = p?.video; if (!v || (p.track || null) === track) return; p.track = track;
      v.replaceTrack(track).then(() => { const o = v.getParameters(); if (track && o.encodings?.[0]) { o.encodings[0].maxBitrate = 900000; return v.setParameters(o) } }).catch(() => {});
    },
    // a removed phone stays out until allow(id)
    drop(id) { const p = pads.get(id); pads.delete(id); p?.pc.close() }, block: id => blocked.add(id), allow: id => blocked.delete(id),
    close() { s.close(); for (const p of pads.values()) p.pc.close() },
  };
}

// a phone's side. on: {msg(d), tv(on), state(ok), no(why), ready(), video(track)}; peek: only ask something, without a direct connection
export function joinRoom(code, id, on) {
  let pc, sure, fast, tries = 0, lastFast = 0;
  const s = socket(() => `/cast/${code}?role=pad&id=${id}`, m => {
    if (m.t === 'no') { s.close(); return on.no(m.x) }
    if (m.t === 'tv') { on.tv(m.on); if (m.on) { on.ready(); if (sure?.readyState !== 'open') { tries = 0; call() } } return }
    const d = m.d; if (!d) return;
    if (d.t === 'answer') return pc?.setRemoteDescription(d.sdp).catch(() => {});
    if (d.t === 'ice') return pc?.addIceCandidate(d.c).catch(() => {});
    on.msg(d);
  }, on.state);
  async function call() {
    if (on.peek || !window.RTCPeerConnection || new URLSearchParams(location.search).has('relay')) return;
    pc?.close(); const me = pc = new RTCPeerConnection(ICE);
    sure = pc.createDataChannel('sure'); fast = pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 });
    try { pc.addTransceiver('video', { direction: 'recvonly' }); pc.ontrack = e => me === pc && on.video(e.track) } catch {}   // the TV sends a picture here in some games
    sure.onmessage = e => { let d; try { d = JSON.parse(e.data) } catch { return } on.msg(d) };
    sure.onclose = () => { if (me === pc) retry() };
    pc.onicecandidate = e => e.candidate && s.send({ d: { t: 'ice', c: e.candidate } });
    try { await pc.setLocalDescription(await pc.createOffer()); s.send({ d: { t: 'offer', sdp: pc.localDescription } }) } catch {}
    setTimeout(() => { if (me === pc && sure.readyState !== 'open') retry() }, 9000);
  }
  const retry = () => { if (tries++ < 3) setTimeout(call, 1500 * tries) };
  const direct = () => sure?.readyState === 'open';
  return {
    direct,
    // things that must arrive: buttons, answers, drawing
    send(d) { if (direct()) try { return sure.send(JSON.stringify(d)) } catch {} s.send({ d }) },
    // positions sent many times a second: a lost one doesn't matter, and through the room there are fewer of them
    stream(d) {
      const now = performance.now(), ok = fast?.readyState === 'open'; if (now - lastFast < (ok ? 30 : 110)) return false; lastFast = now;
      if (ok) try { fast.send(JSON.stringify(d)); return true } catch {} return s.send({ d });
    },
    close() { tries = 9; s.close(); pc?.close() },
  };
}
