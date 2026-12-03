// Point d'entrée : attend la police locale, puis crée le jeu Phaser (chargé par lib/phaser.min.js).
import { GameScene } from './scenes/GameScene.js';
import { DPR } from './platform/screen.js';

const parent = document.getElementById('game');
const size = () => [Math.round(parent.clientWidth * DPR), Math.round(parent.clientHeight * DPR)];

async function boot() {
  try { await document.fonts.load('600 20px "Barlow Semi Condensed"'); } catch { /* police de secours */ }
  const [w, h] = size();
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, transparent: true, banner: false,
    scale: { mode: Phaser.Scale.NONE, width: w, height: h, zoom: 1 / DPR },
    scene: [GameScene],
  });
  window.__equipier = game; // pour les vérifications (console)
  let pending = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => { const [nw, nh] = size(); game.scale.resize(nw, nh); game.scale.setZoom(1 / DPR); });
  });
}
boot();

// Service worker (sw.js) : seulement sur le site d'Antonin, jamais sur les portails ni en local.
if ('serviceWorker' in navigator && /(^|\.)(github\.io|amartel\.website)$/.test(location.hostname)) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* pas grave */ });
}
