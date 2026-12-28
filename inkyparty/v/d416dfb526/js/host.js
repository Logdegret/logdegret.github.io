// The host: the first person who joined. Their phone chooses the games; the TV decides here whether a command counts.
// here() lists the players who are present; send(p, m) sends to a phone; changed(host, old) runs when somebody else becomes host.
const START = Date.now(), KEEP = 'cast-host', store = { get() { try { return sessionStorage.getItem(KEEP) } catch { return null } }, set(v) { try { sessionStorage.setItem(KEEP, v) } catch {} } };
export function hosting({ here, send, changed }) {
  let who = null, step = START, acts = {}, out = null; const before = store.get();   // before: the host when this page was refreshed
  // every phone knows who the host is. k: the number of this screen, which a command has to repeat. quit: what to ask before a game is stopped
  const tell = (p, more) => send(p, { t: 'host', on: p === who, name: who?.name || '', k: step, quit: p === who ? out : null, ...more });
  function name(p) { const old = who; who = p; if (p) store.set(p.id); for (const x of here()) tell(x, { fresh: x === who && !!old }); changed(who, old) }
  return {
    get who() { return who }, get step() { return step }, tell,
    // the host stays host until they leave; then it is whoever has been here longest
    check() { const l = here(); if (who && l.includes(who)) return; const next = l.sort((a, b) => a.since - b.since)[0] || null; if (next !== who) name(next) },
    // after a refresh of the TV everybody joins again, in any order
    joined(p) { if (before === p.id && who && who !== p && Date.now() - START < 10000) name(p); else this.check() },
    // a new screen, and what the host may do on it: {name: (value) => {}}. Commands from an earlier screen, like the second half of a double tap, no longer count.
    screen(o, quit = null) { step++; acts = o; out = quit; if (who) tell(who) },
    heard(p, d) { if (p !== who || d.k !== step || typeof d.do !== 'string' || !Object.hasOwn(acts, d.do)) return; acts[d.do](d.i) },
  };
}
