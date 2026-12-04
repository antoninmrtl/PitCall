// Cuisson du décor : le dessin fixe (des dizaines de milliers de formes) est rendu UNE fois dans des
// textures, en haute résolution (net quand la caméra zoome), découpé en tuiles de 2048 px max.
// Les textes peints au sol (numéros de stands, « PIT », publicités) sont ajoutés à la cuisson.
import { FONT } from '../art.js';

const TILE = 2048, BUDGET = 20e6; // pixels de texture au total (~80 Mo de mémoire graphique)

export function bake(scene, B, drawFn, labels = [], depth = 0) {
  const k = Math.max(1, Math.min(5, Math.sqrt(BUDGET / Math.max(1, B.w * B.h))));
  const tg = scene.make.graphics({ x: 0, y: 0, add: false });
  drawFn(tg);
  tg.setScale(k);
  // un objet texte PAR texte peint : le rendu de la texture est différé, un objet réutilisé n'afficherait que le dernier texte
  const temp = [];
  const mk = (l) => { const t = scene.make.text({ x: 0, y: 0, text: l.t, style: { fontFamily: FONT, fontStyle: 'italic 700', fontSize: `${Math.max(4, Math.round(l.size * k))}px`, color: l.color }, add: false }).setOrigin(0.5).setAlpha(l.alpha).setRotation(l.rot); temp.push(t); return t; };
  const fullW = Math.max(2, Math.ceil(B.w * k)), fullH = Math.max(2, Math.ceil(B.h * k)), tiles = [];
  for (let ty = 0; ty < fullH; ty += TILE) for (let tx = 0; tx < fullW; tx += TILE) {
    const w = Math.min(TILE, fullW - tx), h = Math.min(TILE, fullH - ty);
    const rt = scene.add.renderTexture(B.x + tx / k, B.y + ty / k, w, h).setOrigin(0).setScale(1 / k).setDepth(depth);
    rt.draw(tg, -B.x * k - tx, -B.y * k - ty);
    for (const l of labels) {
      const x = (l.x - B.x) * k - tx, y = (l.y - B.y) * k - ty, r = l.size * k * 2;
      if (x < -r || y < -r || x > w + r || y > h + r) continue;
      rt.draw(mk(l), x, y);
    }
    rt.render?.();
    tiles.push(rt);
  }
  tg.destroy(); for (const t of temp) t.destroy();
  return { tiles, k, destroy() { for (const t of tiles) t.destroy(); } };
}
