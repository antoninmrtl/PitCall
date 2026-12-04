// Écran plein (pas une fenêtre par-dessus) : bandeau de couleur coupé en biseau avec un grand titre en italique,
// blocs de contenu (une colonne en portrait, deux en paysage) et boutons fixés en bas.
// Les blocs viennent de sheet.js ({ h, draw(x, y, w) } en px CSS). Si la place manque, tout est réduit
// d'un même facteur k (on travaille alors dans un écran « virtuel » de cw/k × ch/k px CSS).
import { UI } from './art.js';
import { DPR } from '../platform/screen.js';
import { text, italic } from './ui.js';

/** Mélange une couleur vers le noir (f < 0) ou le blanc (f > 0). */
export function shade(c, f) {
  const ch = (k) => { const v = (c >> k) & 255; return Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f); };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function screenLayout(scene) {
  const w = scene.scale.width, h = scene.scale.height, u = DPR;
  return { u, w, h, cw: w / u, ch: h / u, m: (w / u < 360 ? 12 : 16) * u, portrait: w / h < 0.95 };
}

const splitCols = (blocks) => {
  const total = blocks.reduce((s, b) => s + b.h, 0);
  let best = 1, bestD = Infinity, acc = 0;
  for (let i = 0; i < blocks.length - 1; i++) { acc += blocks[i].h; const d = Math.abs(acc - total / 2); if (d < bestD) { bestD = d; best = i + 1; } }
  return [blocks.slice(0, best), blocks.slice(best)];
};

/**
 * @param o { kicker, title, sub, tint, blocks, bottom (bloc fixé en bas), right (fn(xDroite, yMilieuTitre)) }
 */
export function buildScreen(scene, layer, o) {
  const L = scene.L, u0 = L.u;
  const bg = layer.add(scene.add.graphics().setDepth(0));
  bg.fillStyle(UI.bg, 1).fillRect(0, 0, L.w, L.h);
  const tint = o.tint ?? 0xff7a1a;

  const blocks = o.blocks || [], bottom = o.bottom, two = !L.portrait && blocks.length > 1 && !o.single;
  const cols = two ? splitCols(blocks) : [blocks];
  const pad = L.cw < 360 ? 14 : 18, headH = 22 + 40 + (o.sub ? 22 : 0) + 50; // 50 : marge sous le biseau du bandeau (le texte ne passe jamais dessus)
  const colH = Math.max(...cols.map((c) => c.reduce((s, b) => s + b.h, 0)));
  const needH = two ? pad + headH + Math.max(colH, 0) + pad : pad + headH + colH + (bottom ? bottom.h : 0) + pad;
  const needH2 = two ? pad + headH + cols[1].reduce((s, b) => s + b.h, 0) + (bottom ? bottom.h : 0) + pad : 0;
  const k = Math.min(1, L.ch / Math.max(needH, needH2));
  const cw = L.cw / k, ch = L.ch / k;
  const maxW = two ? 1000 : 560, W = Math.min(cw, maxW), x0 = (cw - W) / 2 + pad, innerW = W - 2 * pad;
  const colW = two ? (innerW - pad) / 2 : innerW;
  L.u = u0 * k;
  const P = (v) => v * L.u;
  try {
    // bandeau : couleur de l'écran, bord bas en biseau, liseré jaune, découpe plus sombre façon livrée
    const bandB = P(pad + headH - 20), tilt = Math.min(P(14), L.w * 0.035);
    bg.fillStyle(tint, 1).fillPoints([{ x: 0, y: 0 }, { x: L.w, y: 0 }, { x: L.w, y: bandB - tilt }, { x: 0, y: bandB + tilt }], true);
    bg.fillStyle(shade(tint, -0.22), 1).fillPoints([{ x: L.w * 0.62, y: 0 }, { x: L.w, y: 0 }, { x: L.w, y: bandB - tilt }, { x: L.w * 0.78, y: bandB - tilt * 0.36 }], true);
    bg.fillStyle(UI.yellow, 1).fillPoints([{ x: 0, y: bandB + tilt + P(3) }, { x: L.w, y: bandB - tilt + P(3) }, { x: L.w, y: bandB - tilt + P(8) }, { x: 0, y: bandB + tilt + P(8) }], true);
    let y = pad;
    if (o.kicker) layer.add(text(scene, P(x0), P(y), o.kicker, 14, 'rgba(255,255,255,0.86)').setDepth(2));
    y += 22;
    layer.add(italic(text(scene, P(x0) - P(3), P(y) - P(2), o.title, 38, '#ffffff')).setDepth(2));
    if (o.right) o.right(P(x0 + innerW), P(y + 20));
    y += 40;
    if (o.sub) { layer.add(text(scene, P(x0), P(y), o.sub, 15, 'rgba(255,255,255,0.92)').setDepth(2)); y += 22; }
    y += 50;
    cols.forEach((col, ci) => {
      let yy = y;
      for (const b of col) { b.draw(P(x0 + ci * (colW + pad)), P(yy), P(colW)); yy += b.h; }
    });
    if (bottom) {
      const bx = two ? x0 + colW + pad : x0, bw = two ? colW : innerW;
      bottom.draw(P(bx), P(ch - pad - bottom.h), P(bw));
    }
  } finally { L.u = u0; }
  return k;
}
