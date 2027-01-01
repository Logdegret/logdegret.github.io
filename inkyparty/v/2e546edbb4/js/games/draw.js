// Guess the Drawing: everyone draws once (twice with 2 or 3 players). The drawing appears on the TV stroke by stroke.
import { rudeName } from '../names.js';
import { LANGS } from '../langs.js';
import { judge, norm, show } from './draw-words.js';
const EASY = 'sun,house,cat,dog,fish,tree,car,boat,star,moon,flower,apple,banana,hat,shoe,egg,cake,ice cream,pizza,snake,spider,bee,duck,pig,cow,bird,ball,balloon,key,door,bed,chair,cup,book,rainbow,snowman,cloud,rain,heart,smile,eye,hand,foot,nose,train,bus,rocket,robot,ghost,crown,kite,drum,clock,ladder,bridge,mountain,butterfly,turtle,rabbit,carrot,candle,umbrella,glasses,sock'.split(',');
const MORE = 'lighthouse,octopus,penguin,elephant,giraffe,kangaroo,dragon,mermaid,pirate,wizard,astronaut,volcano,desert,waterfall,island,castle,skyscraper,windmill,igloo,treehouse,campfire,telescope,microscope,headphones,toaster,vacuum cleaner,washing machine,traffic light,roller coaster,hot air balloon,submarine,helicopter,skateboard,bicycle,sandwich,spaghetti,popcorn,pineapple,watermelon,birthday party,football match,fishing,sleeping,swimming,sneezing,haircut,dentist,scarecrow,snow globe,magnet,parachute,compass,anchor,treasure chest,shipwreck,shadow,mirror,tornado,lightning,spider web,beehive,sandcastle,jellyfish,hedgehog,flamingo,peacock,lobster,snail,chameleon,vampire,mummy,knight,ballerina,chef,firefighter,magician,trampoline,seesaw,hammock,backpack,passport,zip,plug,tennis racket,trophy,jigsaw,chess,dice,yo-yo,escalator,elevator,tunnel,crocodile,dinosaur,unicorn,time machine,solar system'.split(',');
const INKS = ['#1b1b1d', '#c8281e', '#1f5fbf', '#22813a', '#f0b000', '#e36f1e', '#7a3fa8', '#8a5530', '#e58aa8'], NAMES = ['black', 'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'brown', 'pink'], SIZES = [.006, .014, .04];
export function start(ctx) {
  const { ui, el, players, pad, padSet, snd } = ctx, pts = new Map(players.map(p => [p, 0])), used = new Set(), st = new Map(players.map(p => [p, { right: 0, fast: null, seen: 0 }])); let turn = null, dead = false;
  const root = el('div', 'table desk'), left = el('div'), clue = el('div', 'clue', ''), sp = el('div', 'sheetpaper'), cv = el('canvas'), side = el('div', 'side'), g = cv.getContext('2d'); left.style.cssText = 'display:grid;gap:1.2rem;justify-items:center'; left.append(clue, sp); sp.append(cv); root.append(left, side); ui.append(root);
  let W, H; const fit = () => { const h = Math.min(innerHeight * .78, (innerWidth - 32.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)) * .75); H = h; W = h * 4 / 3; const d = Math.min(2, devicePixelRatio); cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = W * d; cv.height = H * d; redraw() };
  const seg = (s, a, b) => { g.strokeStyle = s.c; g.lineCap = g.lineJoin = 'round'; g.lineWidth = SIZES[s.w] * cv.width; g.beginPath(); g.moveTo(a[0] * cv.width, a[1] * cv.height); g.lineTo(b[0] * cv.width + .01, b[1] * cv.height); g.stroke() };
  function redraw() { g.clearRect(0, 0, cv.width, cv.height); turn?.strokes.forEach(s => s.p.forEach((p, i) => seg(s, s.p[Math.max(0, i - 1)], p))) }
  addEventListener('resize', fit); fit();
  const pick = (kid) => { const l = [kid ? EASY : EASY, kid ? EASY : MORE, kid ? EASY : MORE]; return l.map(w => { const f = w.filter(x => !used.has(x)), x = f[Math.random() * f.length | 0] || w[0]; used.add(x); return x }) };
  // every player reads and answers in their own language; the TV uses English unless everybody chose the same other one
  const main = players.every(p => p.lang === players[0].lang) ? players[0].lang || 'en' : 'en', LETTER = /[\p{L}ー]/u;
  // the letters shown so far, separately for every language
  const opened = l => { if (!turn.open.has(l)) turn.open.set(l, new Set()); return turn.open.get(l) };
  const mask = (l = main) => [...show(turn.word, l)].map((c, i) => c === ' ' ? '   ' : opened(l).has(i) || !LETTER.test(c) ? c : '_').join(' ');
  const size = l => { const n = show(turn.word, l).split(' ').map(w => [...w].length), one = n.length === 1 && n[0] === 1; return `${n.join(' + ')} ${['zh', 'ja', 'ko'].includes(l) ? 'character' : 'letter'}${one ? '' : 's'}` };
  function sideDraw() { side.replaceChildren(); const h = el('h2', '', turn ? Math.ceil(turn.left) + ' s' : ''); h.id = 'secs'; side.append(h); for (const p of players) { const d = el('div', 'guess' + (turn?.done.has(p) ? ' ok' : '')), i = el('i', 'dot'); i.style.setProperty('--c', p.color); d.append(i, el('span', '', p === turn?.by ? `${p.name} is drawing` : turn?.done.has(p) ? `${p.name} got it` : turn?.said.get(p) ? `${p.name}: ${turn.said.get(p)}` : p.name)); const s = el('b', '', String(pts.get(p))); s.style.marginLeft = 'auto'; d.append(s); side.append(d) } }
  async function round(by) {
    const words = pick(by.kid); let word = null; turn = { by, strokes: [], done: new Set(), said: new Map(), open: new Map(), word: '', left: 0, on: false }; redraw(); clue.textContent = `${by.name} is choosing a word`; sideDraw();
    for (const p of players) if (p !== by) pad(p, 'wait', { title: `${by.name} is choosing`, text: 'Get ready to guess.' });
    const chosen = new Promise(r => turn.choose = r); pad(by, 'choose', { title: 'Pick a word to draw', items: words.map(w => show(w, by.lang)), once: true });
    word = words[await Promise.race([chosen, ctx.sleep(15000).then(() => 0)])] || words[0]; if (dead) return;
    Object.assign(turn, { word, left: ctx.test ? 25 : 80, full: ctx.test ? 25 : 80, went: 0, on: true, choose: null }); clue.textContent = mask(); sideDraw();
    pad(by, 'draw', { word: show(word, by.lang), inks: INKS, names: NAMES, sizes: SIZES }); for (const p of players) if (p !== by) guessPad(p);
    await new Promise(r => turn.finish = r); if (dead) return; turn.on = false; clue.textContent = show(word, main); sideDraw(); snd[turn.done.size ? 'win' : 'bad'](); for (const p of players) pad(p, 'wait', { title: `It was “${show(word, p.lang)}”`, text: `You have ${pts.get(p)} points.` }); await ctx.sleep(ctx.test ? 800 : 4500);
  }
  const guessPad = p => pad(p, 'type', { title: p.kid ? mask(p.lang) : size(p.lang), lang: p.lang, hint: p.lang === 'en' ? '' : `${LANGS.find(l => l[0] === p.lang)[1]} / English` });
  (async () => { const order = [...players].sort(() => Math.random() - .5), n = players.length <= 3 && !ctx.test ? 2 : 1; for (let i = 0; i < n; i++) for (const p of order) if (!dead && p.on) await round(p); if (dead) return; const s = [...new Set(pts.values())].sort((a, b) => b - a); ctx.end(s.map(v => players.filter(p => pts.get(p) === v)), { cols: [['Points', p => pts.get(p)], ['Words guessed', p => st.get(p).right], ['Fastest guess', p => st.get(p).fast, { low: true, f: v => `${v.toFixed(1)} s` }], ['Friends who got your drawings', p => st.get(p).seen]] }) })();
  const check = () => { if (turn?.on && players.every(p => p === turn.by || !p.on || turn.done.has(p))) turn.finish() };
  return {
    frame(dt) {
      if (!turn?.on) return; const a = Math.ceil(turn.left); turn.left -= dt; turn.went += dt; const b = Math.ceil(turn.left); if (a !== b) { const s = document.getElementById('secs'); if (s) s.textContent = b + ' s'; if (b <= 5 && b > 0) snd.tick() }
      // letters appear as time runs out, sooner on the phones of players with extra help
      for (const l of new Set([main, ...players.map(p => p.lang)])) {
        const w = [...show(turn.word, l)], open = opened(l), letters = w.map((c, i) => i).filter(i => LETTER.test(w[i])), want = Math.floor(letters.length * .5 * Math.max(0, 1 - turn.left / turn.full - .3) / .7); if (open.size >= want) continue;
        const c = letters.filter(i => !open.has(i)); open.add(c[Math.random() * c.length | 0]); if (l === main) clue.textContent = mask(); for (const p of players) if (p.lang === l && p !== turn.by && !turn.done.has(p)) padSet(p, { title: mask(l) });
      }
      if (turn.left <= 0) turn.finish();
    },
    input(p, d) {
      const t = turn; if (!t) return; if (d.k === 'pick' && p === t.by) return t.choose?.(d.i); if (!t.on) return;
      if (p === t.by) {
        const ok = a => Array.isArray(a) && a.length === 2 && a.every(v => Number.isFinite(v) && v >= 0 && v <= 1), s = t.strokes.at(-1);
        if (d.k === 'pen' && INKS.includes(d.c) && SIZES[d.w] && ok(d.p)) { const s = { c: d.c, w: d.w, p: [d.p] }; t.strokes.push(s); seg(s, d.p, d.p) } else if (d.k === 'pts' && s && Array.isArray(d.p)) for (const a of d.p) { if (!ok(a)) continue; seg(s, s.p.at(-1), a); s.p.push(a) } else if (d.k === 'undo') { t.strokes.pop(); redraw() } else if (d.k === 'clear') { t.strokes = []; redraw() }
        return;
      }
      if (d.k !== 'text' || t.done.has(p)) return; const v = String(d.v).slice(0, 40); if (!norm(v)) return; const is = judge(v, t.word, p.lang);
      if (is === 'yes') { const gain = Math.round(40 + 60 * t.left / t.full); t.done.add(p); const m = st.get(p); m.right++; m.fast = Math.min(m.fast ?? 1e9, t.went); st.get(t.by).seen++; pts.set(p, pts.get(p) + gain); pts.set(t.by, pts.get(t.by) + Math.round(50 / Math.max(1, players.length - 1)) + 10); snd.good(); ctx.buzz(p, 80); pad(p, 'wait', { title: 'You got it!', text: `${gain} points for you.` }); if (t.left > 25 && t.done.size === 1) t.left = Math.max(25, t.left * .8); sideDraw(); return check() }
      if (is === 'near') { padSet(p, { say: `${v}: very close!` }); return } padSet(p, { say: v }); t.said.set(p, rudeName(v) || is === 'other' ? '…' : v); snd.click(); sideDraw();
    },
    back(p) { if (turn?.on && p === turn.by) { turn.strokes = []; redraw() } }, left: check, dispose() { dead = true; turn?.finish?.(); turn?.choose?.(0); removeEventListener('resize', fit) },
  };
}
