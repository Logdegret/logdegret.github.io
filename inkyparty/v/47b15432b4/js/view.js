// A player's own picture of the game on their phone: a piece of the TV's canvas, sent as video over the direct connection.
// Phones ask for it (p.view); without a direct connection there is no video and the controller simply stays as it is.
const W = 480, H = 270;
export function phoneViews(room, count) {
  const all = new Map();   // player -> {c, g, track, at}
  const drop = (p, o) => { room().video(p.id, null); o.track.stop(); all.delete(p) };
  return {
    // rect: [x, y, width, height] on the TV in CSS pixels. Call it right after drawing that part, before the frame ends.
    show(p, canvas, rect, text) {
      let o = all.get(p); if (!p.on || !p.view) { if (o) drop(p, o); return }
      const now = performance.now(); if (!room().canVideo(p.id) || o && now - o.at < (count() > 4 ? 48 : 31)) return;
      if (!o) { const c = document.createElement('canvas'); c.width = W; c.height = H; o = { c, g: c.getContext('2d', { alpha: false }) }; o.track = c.captureStream().getVideoTracks()[0]; o.track.contentHint = 'motion'; all.set(p, o) }
      o.at = now; room().video(p.id, o.track);
      // the largest 16:9 piece of the rectangle, a little below its middle, where the player is
      let [x, y, w, h] = rect; if (w / h > W / H) { const k = h * W / H; x += (w - k) / 2; w = k } else { const k = w * H / W; y += (h - k) * .62; h = k }
      x = Math.max(0, Math.min(innerWidth - w, x)); y = Math.max(0, Math.min(innerHeight - h, y));
      const s = canvas.width / innerWidth, g = o.g; g.drawImage(canvas, x * s, y * s, w * s, h * s, 0, 0, W, H);
      if (text) { g.font = "900 24px 'DM Sans', system-ui, sans-serif"; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#0c2c45'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.strokeText(text, W / 2, 34); g.fillText(text, W / 2, 34) }
    },
    stop() { for (const [p, o] of [...all]) drop(p, o) },
  };
}
