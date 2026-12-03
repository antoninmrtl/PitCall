// Base des écrans pleins (podium, garage, classements, bilan) : reconstruit tout au redimensionnement,
// Entrée = bouton principal. Chaque écran écrit render() ; enter(args) est appelé une fois à l'arrivée.
import { Layer, text, slant } from './ui.js';
import { screenLayout } from './screen.js';
import { onResize } from './stage.js';
import { UI } from './art.js';
import { unlockAudio } from '../platform/audio.js';

export class MenuScene extends Phaser.Scene {
  create(args) {
    this.args = args || {};
    this.enter?.(this.args);
    this.input.keyboard.on('keydown-ENTER', () => this.primary?.());
    this.input.keyboard.on('keydown-SPACE', () => this.primary?.());
    this.input.on('pointerdown', () => unlockAudio());
    onResize(this, () => this.build());
    this.build();
  }

  build() {
    this.tweens.killAll();
    for (const o of this.children.getChildren().slice()) o.destroy();
    this.L = screenLayout(this);
    this.layer = new Layer();
    this.primary = null;
    this.render();
  }

  /** Lien bleu en haut à droite de l'en-tête (ex. « Classements »). */
  link(label, onTap) {
    return (xr, ym) => {
      const u = this.L.u, t = this.layer.add(text(this, xr - 12 * u, ym, label, 15, '#ffffff', [1, 0.5]).setDepth(3));
      const g = this.layer.add(this.add.graphics().setDepth(2));
      slant(g.fillStyle(0x000000, 0.18), xr - t.width - 26 * u, ym - 15 * u, t.width + 28 * u, 30 * u, 8 * u);
      this.layer.add(this.add.zone(xr - t.width / 2, ym, t.width + 20 * u, 44 * u).setInteractive().setDepth(4)).on('pointerdown', onTap);
    };
  }

  /** Pastille d'information en haut à droite (ex. budget). */
  pill(label, color = UI.inkCss) {
    return (xr, ym) => {
      const u = this.L.u, t = this.layer.add(text(this, xr - 12 * u, ym, label, 16, color, [1, 0.5]).setDepth(3));
      const g = this.layer.add(this.add.graphics().setDepth(2));
      g.fillStyle(0xffffff, 1).fillRoundedRect(xr - t.width - 24 * u, ym - 16 * u, t.width + 24 * u, 32 * u, 16 * u);
    };
  }
}
