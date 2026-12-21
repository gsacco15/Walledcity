import { Game, cfg } from './game.js';
const $ = i => document.getElementById(i), hot = window.claude?.hot, G = new Game($('view')); window.game = G; let last = 0;
const loop = now => { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!G.auto) G.frame(dt, now); };
const boot = async d => {
  try { await G.load(k => $('bar').firstChild.style.width = k * 100 + '%'); } catch (e) { console.error(e); $('begin').textContent = 'Could not start'; $('bar').hidden = true; document.querySelector('.lede').textContent = e.message + '. This game needs a browser with WebGL 2. Reloading the page sometimes helps.'; return; }
  const b = $('begin'); b.disabled = false; b.textContent = 'Begin the round'; $('bar').hidden = true; b.addEventListener('click', () => G.start(0)); const s = d?.step || cfg.step; if (s > 0) { $('cont').hidden = false; $('cont').addEventListener('click', () => G.start(s)); }
  if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (!ok) return; $('vr').hidden = false; $('vr').addEventListener('click', () => { G.enterVR().then(() => G.start(cfg.step)).catch(e => { $('vr').textContent = 'VR is not available here'; console.warn(e); }); }); }).catch(() => { });
  $('again').addEventListener('click', () => location.reload()); G.e.r.setAnimationLoop(loop); document.documentElement.dataset.ready = 1;
};
hot?.snapshot?.(() => ({ step: G.step })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
