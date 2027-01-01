// Songs, chosen by name from the audio folder. audio/loops.json says which part repeats, in seconds; otherwise the whole song does. A song that isn't there falls back to the next name in its list, or to silence.
import { files, onAudio, saved } from './sound.js';
const LIST = { menu: ['menu'], soccer: ['soccer', 'play'], ghost: ['ghost', 'chill', 'play'], claw: ['claw', 'play'], raft: ['raft', 'intense', 'play'], guess: ['guess', 'think', 'play'], draw: ['think', 'chill', 'play'], gauntlet: ['play'], think: ['think', 'play'], race: ['race', 'play'], tennis: ['tennis', 'play'], bowling: ['bowling', 'play'], pingpong: ['pingpong', 'play'], boxing: ['boxing', 'intense', 'play'], brawl: ['brawl', 'intense', 'play'], baseball: ['baseball', 'play'], archery: ['archery', 'chill', 'play'], golf: ['golf', 'chill', 'play'], fishing: ['fishing', 'chill', 'play'], boats: ['boats', 'play'], heist: ['heist', 'chill', 'play'], tower: ['tower', 'play'], rope: ['rope', 'play'], train: ['train', 'intense', 'play'], stampede: ['stampede', 'race', 'play'], farm: ['farm', 'chill', 'play'], splash: ['splash', 'play'], blend: ['blend', 'chill', 'play'], cooking: ['cooking', 'play'], rhythm: [], win: ['win', 'menu'], final: ['final', 'intense', 'play'] };
let ac, bus, want = null, now = null, fast = false, ask = 0; const cache = new Map(), vol = saved('music', .5);
onAudio(c => { ac = c; bus = c.createGain(); level(); bus.connect(c.destination); apply() });
function level() { if (bus) bus.gain.setTargetAtTime(document.hidden ? 0 : vol.value ** 1.6 * .8, ac.currentTime, .08) }
document.addEventListener('visibilitychange', level);
export const volume = { get: () => vol.value, set(v) { vol.value = v; level() } };
const pick = (names, all) => names.map(n => [n, all[n]?.[0]]).find(x => x[1]);
// The files themselves are small enough to keep. Once the first song plays, the others are fetched one by one, so a game's song doesn't have to wait for the game's own files.
const raw = new Map(); function file(url) { let p = raw.get(url); if (!p) { p = fetch(url).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer() }); raw.set(url, p); p.catch(() => raw.delete(url)) } return p }
let ahead = false; async function fetchAll(all) { if (ahead) return; ahead = true; for (const n of new Set([...Object.values(LIST).flat(), 'intense'])) if (all[n]) await file(all[n][0]).catch(() => {}) }
// decoded songs are big, so only the two latest stay in memory
function load(url) {
  let p = cache.get(url); cache.delete(url); if (!p) { p = file(url).then(b => ac.decodeAudioData(b.slice(0))); p.catch(() => cache.delete(url)) }
  cache.set(url, p); while (cache.size > 2) cache.delete(cache.keys().next().value); return p;
}
function stop(s, t = .7) { if (!s) return; s.g.gain.cancelScheduledValues(ac.currentTime); s.g.gain.setTargetAtTime(0, ac.currentTime, t / 3); s.src.stop(ac.currentTime + t * 1.6) }
async function apply() {
  if (!ac) return; const mine = ++ask, all = await files, names = want ? LIST[want] || [want] : [], quick = fast && names.length ? pick(['intense'], all) : null, got = quick || pick(names, all); if (mine !== ask) return;
  if (!got) { stop(now); now = null; return }
  // without a separate intense song, the same one just speeds up
  const rate = fast && !quick ? 1.1 : 1; if (now?.url === got[1]) { now.src.playbackRate.setTargetAtTime(rate, ac.currentTime, .3); return }
  let b; try { b = await load(got[1]) } catch (e) { console.warn('This song did not load:', got[1], e); return } if (mine !== ask) return;
  stop(now); const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = b; src.loop = true; const part = all.loops?.[got[0]]; if (part && part[1] < b.duration) [src.loopStart, src.loopEnd] = part; src.playbackRate.value = rate; g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime, .15); src.connect(g).connect(bus); src.start(); now = { url: got[1], src, g, name: got[0] }; fetchAll(all);
}
// returns after starting to load; the old song keeps playing until the new one is ready
export function play(name) { if (name === want && !fast) return; want = name; fast = false; apply() }
export function hurry() { if (fast || !want) return; fast = true; apply() }
export const has = async name => !!(await files)[name];
export const state = () => ({ want, fast, playing: now?.name || null, rate: now?.src.playbackRate.value, loop: now && [now.src.loopStart, now.src.loopEnd] });
