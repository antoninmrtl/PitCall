// Feuille façon iOS (fond #f2f2f7, cartes blanches groupées). Le contenu est une liste de blocs
// { h, draw(x, y, w) } en px CSS : une colonne en portrait, deux colonnes en paysage.
// Si la place manque, tout le contenu est réduit d'un même facteur.
import { UI, TEAMS } from './art.js';
import { text, card, button } from './ui.js';

export function showSheet(scene, layer, blocks, { anim = true, dim = 0.28 } = {}) {
  const L = scene.L, u0 = L.u, pad = 18, gap = 0;
  const total = blocks.reduce((s, b) => s + b.h, 0);
  const two = !L.portrait && blocks.length > 1;
  let cols = [blocks];
  if (two) { // coupe au plus près de la moitié
    let best = 1, bestD = Infinity, acc = 0;
    for (let i = 0; i < blocks.length - 1; i++) { acc += blocks[i].h; const d = Math.abs(acc - total / 2); if (d < bestD) { bestD = d; best = i + 1; } }
    cols = [blocks.slice(0, best), blocks.slice(best)];
  }
  const colH = Math.max(...cols.map((c) => c.reduce((s, b) => s + b.h, 0)));
  const needH = colH + 2 * pad + (L.portrait ? 8 : 0);
  const availH = L.ch - (L.portrait ? 48 : 2 * L.m / u0);
  const k = Math.min(1, availH / needH);
  const colW = two ? Math.min(330, (L.cw - 2 * L.m / u0 - 3 * pad) / 2) : L.portrait ? L.cw - 2 * pad : Math.min(380, L.cw - 2 * pad);
  // dimensions du panneau (px CSS)
  const sw = L.portrait ? L.cw : cols.length * colW * k + (cols.length + 1) * pad * k;
  const sh = needH * k;
  const sx = (L.cw - sw) / 2, sy = L.portrait ? L.ch - sh : (L.ch - sh) / 2;
  const U = u0; // px réels
  const dimG = layer.add(scene.add.graphics().setDepth(35));
  dimG.fillStyle(0x000000, dim).fillRect(-50 * U, -50 * U, L.w + 100 * U, L.h + 100 * U);
  dimG.setInteractive(new Phaser.Geom.Rectangle(-50 * U, -50 * U, L.w + 100 * U, L.h + 100 * U), Phaser.Geom.Rectangle.Contains); // bloque les touches dessous
  const bg = layer.add(scene.add.graphics().setDepth(36));
  const r = 22 * U;
  bg.fillStyle(UI.bg, 1).fillRoundedRect(sx * U, sy * U, sw * U, (sh + (L.portrait ? 40 : 0)) * U, L.portrait ? { tl: r, tr: r, bl: 0, br: 0 } : r);
  if (L.portrait) bg.fillStyle(0xc7c7cc, 1).fillRoundedRect((L.cw / 2 - 18) * U, (sy + 6) * U, 36 * U, 5 * U, 2.5 * U); // poignée
  // contenu, construit avec une unité réduite si besoin
  const first = layer.list.length;
  L.u = u0 * k;
  try {
    cols.forEach((col, ci) => {
      let y = (sy * u0) / L.u + pad + (L.portrait ? 8 : 0);
      const x = (sx * u0) / L.u + pad + ci * (colW + pad);
      for (const b of col) { b.draw(x * L.u, y * L.u, colW * L.u); y += b.h; }
    });
  } finally { L.u = u0; }
  const moved = layer.list.slice(first);
  if (anim) {
    for (const o of [bg, ...moved]) { const y0 = o.y; o.y += 60 * U; o.alpha = 0; scene.tweens.add({ targets: o, y: y0, alpha: 1, duration: 260, ease: 'Cubic.easeOut' }); }
    dimG.alpha = 0; scene.tweens.add({ targets: dimG, alpha: 1, duration: 200 });
  }
  return { x: sx * U, y: sy * U, w: sw * U, h: sh * U };
}

// ---- blocs ----
/** Titre : petite ligne grise, gros titre, sous-titre. */
export function header(scene, layer, small, big, sub, bigColor = UI.inkCss) {
  const h = (small ? 20 : 0) + 40 + (sub ? 26 : 0) + 10;
  return {
    h,
    draw(x, y, w) {
      const u = scene.L.u;
      if (small) { layer.add(text(scene, x, y, small.toUpperCase(), 13, UI.softCss).setDepth(40)); y += 20 * u; }
      layer.add(text(scene, x, y, big, 32, bigColor).setDepth(40)); y += 40 * u;
      if (sub) layer.add(text(scene, x, y, sub, 15, UI.softCss).setDepth(40).setWordWrapWidth(w));
    },
  };
}

export function para(scene, layer, str, size = 15, color = UI.softCss, lines = 2) {
  return { h: lines * size * 1.3 + 12, draw(x, y, w) { layer.add(text(scene, x, y, str, size, color).setDepth(40).setWordWrapWidth(w).setLineSpacing(2)); } };
}

/** Carte de lignes : [{ left, right, rightColor, dot, bold }], avec un titre de section facultatif. */
export function rows(scene, layer, items, label) {
  const rh = 40;
  return {
    h: (label ? 24 : 0) + items.length * rh + 14,
    draw(x, y, w) {
      const u = scene.L.u;
      if (label) { layer.add(text(scene, x + 14 * u, y, label.toUpperCase(), 12, UI.softCss).setDepth(40)); y += 24 * u; }
      const g = layer.add(scene.add.graphics().setDepth(39));
      card(g, x, y, w, items.length * rh * u, u, 12);
      items.forEach((it, i) => {
        const cy = y + (i + 0.5) * rh * u;
        let lx = x + 14 * u;
        if (i > 0) g.fillStyle(UI.sep, 1).fillRect(lx, y + i * rh * u, w - lx + x, Math.max(1, 0.6 * u));
        if (it.dot !== undefined) { g.fillStyle(TEAMS[it.dot].color, 1).fillCircle(lx + 6 * u, cy, 6 * u); lx += 20 * u; }
        layer.add(text(scene, lx, cy, it.left, 16, it.bold ? UI.inkCss : '#3a3a3c', [0, 0.5]).setDepth(40));
        if (it.right !== undefined) layer.add(text(scene, x + w - 14 * u, cy, String(it.right), 16, it.rightColor || UI.inkCss, [1, 0.5]).setDepth(40));
      });
    },
  };
}

/** Boutons empilés : [{ label, kind, color, onTap, enabled }]. Le premier est le bouton principal (Entrée). */
export function buttons(scene, layer, list) {
  return {
    h: list.length * 58 + 4,
    draw(x, y, w) {
      const u = scene.L.u;
      list.forEach((b, i) => {
        const btn = button(scene, layer, { x, y: y + (i * 58 + 4) * u, w, h: 50 * u, label: b.label, kind: b.kind || (i ? 'tint' : 'primary'), color: b.color, onTap: b.onTap, enabled: b.enabled, depth: 41 });
        if (i === 0) scene.primary = () => btn.tap();
      });
    },
  };
}
