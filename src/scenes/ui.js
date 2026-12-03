// Petits éléments d'interface façon iOS : textes, cartes blanches, boutons de 44 px, calques à détruire d'un coup.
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

export function card(g, x, y, w, h, u, r = 14, color = UI.card) {
  g.fillStyle(0x000000, 0.05).fillRoundedRect(x, y + u, w, h, r * u);
  g.fillStyle(color, 1).fillRoundedRect(x, y, w, h, r * u);
}

/**
 * Bouton : { x, y, w, h, label, kind: 'primary' | 'gray' | 'tint', color, onTap, size }.
 * Réagit à l'appui (pointerdown) pour être vif ; set({ enabled, label }) pour le mettre à jour.
 */
export function button(scene, layer, b) {
  const u = scene.L.u, depth = b.depth ?? 40;
  const g = layer.add(scene.add.graphics().setDepth(depth));
  const t = layer.add(text(scene, b.x + b.w / 2, b.y + b.h / 2, b.label, b.size || 17, '#fff', [0.5, 0.5]).setDepth(depth + 1));
  const z = layer.add(scene.add.zone(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h).setInteractive().setDepth(depth + 2));
  const btn = {
    enabled: b.enabled ?? true, pressed: false,
    draw() {
      const kind = btn.enabled ? b.kind || 'primary' : 'gray', col = b.color ?? UI.blue;
      g.clear();
      const fill = kind === 'primary' ? col : kind === 'tint' ? col : 0xe5e5ea;
      const alpha = kind === 'tint' ? 0.14 : 1;
      g.fillStyle(fill, alpha).fillRoundedRect(b.x, b.y, b.w, b.h, Math.min(b.h / 2, 12 * u));
      if (btn.pressed) g.fillStyle(0x000000, 0.12).fillRoundedRect(b.x, b.y, b.w, b.h, Math.min(b.h / 2, 12 * u));
      const css = '#' + col.toString(16).padStart(6, '0');
      t.setColor(kind === 'primary' ? '#ffffff' : kind === 'tint' ? css : UI.softCss);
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
  const redraw = () => { g.clear(); g.fillStyle(0xffffff, 0.92).fillCircle(x, y, r); drawIcon(g, x, y, r); };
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
