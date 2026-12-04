// Petits éléments d'interface (habillage course) : textes, cartes à coin coupé, boutons inclinés de 44 px et plus,
// calques à détruire d'un coup.
import { FONT, UI } from './art.js';
import { denySound } from '../platform/audio.js';

/** Un calque = une liste d'objets Phaser détruits ensemble (feuille, écran…). */
export class Layer {
  constructor() { this.list = []; }
  add(o) { this.list.push(o); return o; }
  destroy() { for (const o of this.list) o.destroy(); this.list = []; }
}

export function text(scene, x, y, str, size, color = UI.inkCss, origin = [0, 0]) {
  const u = scene.L.u;
  return scene.add.text(x, y, str, { fontFamily: FONT, fontStyle: '600', fontSize: `${Math.round(size * u)}px`, color })
    .setOrigin(origin[0], origin[1]);
}

/** Carte : coin haut-droit coupé, ombre franche décalée (pas de flou). */
export function card(g, x, y, w, h, u, r = 14, color = UI.card) {
  const c = Math.min(r * u, h * 0.35);
  const pts = (o) => [{ x: x + o, y: y + o }, { x: x + w - c + o, y: y + o }, { x: x + w + o, y: y + c + o }, { x: x + w + o, y: y + h + o }, { x: x + o, y: y + h + o }];
  g.fillStyle(UI.shadow, 0.45).fillPoints(pts(2.5 * u), true);
  g.fillStyle(color, 1).fillPoints(pts(0), true);
}

/** Parallélogramme incliné (boutons, pastilles) : décalage s en haut à gauche. Couleur : fillStyle avant l'appel. */
export function slant(g, x, y, w, h, s) {
  s = Math.min(s, w / 3);
  g.fillPoints([{ x: x + s, y }, { x: x + w, y }, { x: x + w - s, y: y + h }, { x, y: y + h }], true);
  return g;
}
export function slantStroke(g, x, y, w, h, s) {
  s = Math.min(s, w / 3);
  g.strokePoints([{ x: x + s, y }, { x: x + w, y }, { x: x + w - s, y: y + h }, { x, y: y + h }], true, true);
  return g;
}
export const italic = (t) => t.setFontStyle('italic 600').setPadding(4, 0, 4, 0);

/**
 * Bouton : { x, y, w, h, label, kind: 'primary' | 'gray' | 'tint', color, onTap, size }.
 * Réagit à l'appui (pointerdown) pour être vif ; set({ enabled, label }) pour le mettre à jour.
 */
export function button(scene, layer, b) {
  const u = scene.L.u, depth = b.depth ?? 40;
  const g = layer.add(scene.add.graphics().setDepth(depth));
  const t = layer.add(italic(text(scene, b.x + b.w / 2, b.y + b.h / 2, b.label, b.size || 18, '#fff', [0.5, 0.5])).setDepth(depth + 1));
  const z = layer.add(scene.add.zone(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h).setInteractive().setDepth(depth + 2));
  const btn = {
    enabled: b.enabled ?? true, pressed: false,
    draw() {
      const kind = btn.enabled ? b.kind || 'primary' : 'gray', col = b.color ?? UI.blue;
      g.clear();
      const fill = kind === 'primary' ? col : kind === 'tint' ? col : UI.muted;
      const alpha = kind === 'tint' ? 0.24 : 1, s = Math.min(12 * u, b.h * 0.24), lip = 3.5 * u, dy = btn.pressed ? lip * 0.6 : 0;
      if (kind === 'primary') slant(g.fillStyle(UI.shadow, 0.5), b.x, b.y + lip, b.w, b.h, s); // lèvre sombre : on a envie d'appuyer
      slant(g.fillStyle(fill, alpha), b.x, b.y + dy, b.w, b.h, s);
      if (kind === 'primary') slant(g.fillStyle(0xffffff, 0.16), b.x + s * 0.5, b.y + dy, b.w * 0.55, b.h * 0.42, s * 0.42);
      t.setY(b.y + b.h / 2 + dy);
      const css = '#' + col.toString(16).padStart(6, '0');
      t.setColor(kind === 'primary' ? '#ffffff' : kind === 'tint' ? UI.inkCss : UI.softCss);
    },
    set(o) { Object.assign(btn, o); if (o.label) t.setText(o.label); btn.draw(); },
    tap() { if (!btn.enabled) { denySound(); return; } b.onTap?.(); },
  };
  z.on('pointerdown', () => { btn.pressed = true; btn.draw(); btn.tap(); });
  z.on('pointerup', () => { btn.pressed = false; btn.draw(); });
  z.on('pointerout', () => { btn.pressed = false; btn.draw(); });
  btn.draw();
  return btn;
}

/** Bouton rond (pause, son) dessiné en icône simple. */
export function iconButton(scene, layer, x, y, r, drawIcon, onTap) {
  const u = scene.L.u;
  const g = layer.add(scene.add.graphics().setDepth(30));
  const z = layer.add(scene.add.zone(x, y, Math.max(44 * u, r * 2), Math.max(44 * u, r * 2)).setInteractive().setDepth(31));
  const redraw = () => { g.clear(); g.fillStyle(UI.dark, 0.82).fillCircle(x, y, r).lineStyle(1 * u, 0x3a3d44, 1).strokeCircle(x, y, r); drawIcon(g, x, y, r); };
  z.on('pointerdown', () => { onTap(); redraw(); });
  redraw();
  return { redraw };
}

export const ICONS = {
  pause(g, x, y, r) { g.fillStyle(UI.ink, 1); g.fillRoundedRect(x - r * 0.32, y - r * 0.36, r * 0.22, r * 0.72, r * 0.06); g.fillRoundedRect(x + r * 0.1, y - r * 0.36, r * 0.22, r * 0.72, r * 0.06); },
  sound(muted) {
    return (g, x, y, r) => {
      g.fillStyle(UI.ink, 1).fillPoints([{ x: x - r * 0.45, y: y - r * 0.16 }, { x: x - r * 0.25, y: y - r * 0.16 }, { x: x, y: y - r * 0.4 }, { x: x, y: y + r * 0.4 }, { x: x - r * 0.25, y: y + r * 0.16 }, { x: x - r * 0.45, y: y + r * 0.16 }], true);
      g.lineStyle(r * 0.1, UI.ink, 1);
      if (muted()) { g.lineBetween(x + r * 0.15, y - r * 0.18, x + r * 0.5, y + r * 0.18); g.lineBetween(x + r * 0.15, y + r * 0.18, x + r * 0.5, y - r * 0.18); }
      else { g.beginPath(); g.arc(x + r * 0.05, y, r * 0.25, -0.9, 0.9); g.strokePath(); g.beginPath(); g.arc(x + r * 0.05, y, r * 0.45, -0.9, 0.9); g.strokePath(); }
    };
  },
  /** Avance rapide : deux triangles, jaunes quand la course va 2 fois plus vite. */
  fast(isOn) {
    return (g, x, y, r) => {
      const c = isOn() ? UI.yellow : UI.ink;
      g.fillStyle(c, 1).fillTriangle(x - r * 0.46, y - r * 0.32, x - r * 0.46, y + r * 0.32, x - r * 0.02, y).fillTriangle(x - r * 0.02, y - r * 0.32, x - r * 0.02, y + r * 0.32, x + r * 0.42, y);
    };
  },
  camera(g, x, y, r) {
    g.fillStyle(UI.ink, 1).fillRoundedRect(x - r * 0.48, y - r * 0.28, r * 0.68, r * 0.56, r * 0.1);
    g.fillTriangle(x + r * 0.22, y, x + r * 0.5, y - r * 0.26, x + r * 0.5, y + r * 0.26);
  },
  /** Éclair (énergie). */
  bolt(g, x, y, s, color, alpha = 1) {
    g.fillStyle(color, alpha).fillPoints([{ x: x + s * 0.1, y: y - s * 0.5 }, { x: x - s * 0.3, y: y + s * 0.08 }, { x: x - s * 0.02, y: y + s * 0.08 }, { x: x - s * 0.12, y: y + s * 0.5 }, { x: x + s * 0.3, y: y - s * 0.1 }, { x: x + s * 0.02, y: y - s * 0.1 }], true);
  },
};

/** Format français : 0,4 */
export const fr = (x, d = 1) => x.toFixed(d).replace('.', ',');
export const place = (n) => (n === 1 ? '1er' : `${n}e`);
