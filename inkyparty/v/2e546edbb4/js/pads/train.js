// The Night Train controller: one huge button. Hold to walk, let go to lie flat. On the engine it blows the whistle.
import { inky } from '../inky.js';
export function pad(d, api) {
  const { root, el, press, buzz } = api, css = el('style', '', `.train{flex:1;min-height:0;display:flex;flex-direction:column;gap:12px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.train h1{flex:none;min-height:50px;display:flex;align-items:center;font-size:23px;line-height:1.1;text-align:left}
.train .train-b{flex:1;min-height:0;position:relative;overflow:hidden;border-radius:34px;background:var(--b,#ffc93f);color:#12344f;font-weight:900;line-height:1;padding:12px;box-shadow:0 8px 0 #0b2538;touch-action:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}.train-b.on{--b:#6fe08c;transform:translateY(6px);box-shadow:0 2px 0 #0b2538;outline:6px solid #fff}.train-b.hot{--b:#ff6b5e}.train-b.hurt{--b:#b9a8ff}.train-b.toot{--b:#7fd8ff}.train-b.wait{--b:#0f3350;color:#dff2ff;box-shadow:none;outline:0;transform:none}
.train-b>*{pointer-events:none}.train-w{display:block;text-align:center}.train-w b{display:block;font-size:clamp(38px,12.5vw,62px);font-weight:900}.train-w small{display:block;margin-top:10px;font-size:22px;font-weight:700}.train-b.wait b{font-size:32px}
.train-i{width:min(38vw,24vh);aspect-ratio:100/106;transition:transform .13s ease-out;transform-origin:50% 100%;transform:scale(1.25,.5)}.train-i .inky{display:block;width:100%;height:100%;overflow:visible}.on .train-i,.wait .train-i,.toot .train-i{transform:none}.train-b.on:not(.toot):not(.hurt) .train-i{animation:train-step .36s infinite alternate ease-in-out}@keyframes train-step{from{transform:rotate(-7deg)}to{transform:rotate(7deg) translateY(-7%)}}.hurt .train-i{animation:train-ouch .3s infinite alternate}@keyframes train-ouch{from{transform:scale(1.2,.6) rotate(-6deg)}to{transform:scale(1.2,.6) rotate(6deg)}}
@media (orientation:landscape) and (max-height:480px){.train{gap:8px}.train h1{min-height:34px;font-size:20px}.train .train-b{flex-direction:row;gap:38px}.train-w b{font-size:52px}.train-i{width:min(22vw,32vh)}}`);
  const box = el('div', 'train'), h = el('h1'), b = el('button', 'train-b'), pic = el('div', 'train-i'), w = el('span', 'train-w'), big = el('b'), small = el('small'); pic.innerHTML = inky('var(--me)'); w.append(big, small); b.append(pic, w); box.append(h, b); root.append(css, box);
  const now = { act: 'walk', hot: false, hurt: false, fly: false, say: '' }; let on = false;
  const show = () => {
    h.textContent = now.say; const act = ['walk', 'toot', 'wait'].includes(now.act) ? now.act : 'walk', hot = act === 'walk' && on && now.hot, hurt = act === 'walk' && now.hurt;
    b.className = `train-b ${act}${on && act !== 'wait' ? ' on' : ''}${hot ? ' hot' : ''}${hurt ? ' hurt' : ''}`;
    [big.textContent, small.textContent] = act === 'wait' ? ['Look at the TV', ''] : act === 'toot' ? ['Toot!', 'Tap the whistle'] : now.fly ? ['Hold on!', 'You are flying'] : hurt ? ['Ouch!', on ? 'Up again soon' : 'Hold to get up'] : hot ? ['Let go!', 'Duck now'] : on ? ['Walking', 'Let go to duck'] : ['Hold to walk', 'You are ducking'];
  };
  const say = v => api.send({ k: 'h', v }), up = () => { if (!on) return; on = false; b.classList.remove('down'); say(0); show() };
  press(b, () => { if (on) return; on = true; say(1); show() }, up); b.addEventListener('lostpointercapture', up);
  // while the finger is down the TV hears it again and again; when that stops, the Inky ducks
  const beat = setInterval(() => { if (on) say(1) }, 1200), gone = () => { if (document.hidden) up() }; addEventListener('blur', up); addEventListener('pagehide', up); document.addEventListener('visibilitychange', gone);
  const set = o => { for (const k in now) if (o[k] !== undefined) now[k] = o[k]; show() }; set(d);
  return { set, stop() { up(); clearInterval(beat); removeEventListener('blur', up); removeEventListener('pagehide', up); document.removeEventListener('visibilitychange', gone) } };
}
