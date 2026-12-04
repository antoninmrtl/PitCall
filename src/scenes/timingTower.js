// Tableau des écarts (style TV) : place, équipe, pneu, écart avec la voiture de devant.
// Seulement s'il reste de la place sous les cartes (16:9) ; en portrait, la bande de pastilles suffit.
import { PLAYER, running } from '../core/race.js';
import { TEAMS, UI } from './art.js';
import { text, card, fr, slant, italic } from './ui.js';
import { tireChip } from './blocks.js';

const ROWS = 6;

export class TimingTower {
  /** Renvoie null si la zone libre est trop petite. */
  static fit(scene, layer, area) {
    const u = scene.L.u;
    return area.h >= 150 * u ? new TimingTower(scene, layer, area) : null;
  }

  constructor(scene, layer, A) {
    const u = scene.L.u, add = (o) => layer.add(o);
    this.A = A; this.u = u; this.nextText = 0;
    this.pad = 10 * u; this.head = 24 * u;
    this.rowH = Math.min(30 * u, (A.h - this.head - this.pad) / ROWS);
    card(add(scene.add.graphics().setDepth(9)), A.x, A.y, A.w, A.h, u);
    add(text(scene, A.x + 12 * u, A.y + 8 * u, 'Écarts', 13, UI.softCss).setDepth(11));
    this.g = add(scene.add.graphics().setDepth(10));
    const y = (i) => A.y + this.head + this.pad / 2 + (i + 0.5) * this.rowH;
    this.rows = Array.from({ length: ROWS }, (_, i) => ({
      pos: add(italic(text(scene, A.x + 24 * u, y(i), String(i + 1), 15, UI.inkCss, [0.5, 0.5])).setDepth(11)),
      name: add(text(scene, A.x + 54 * u, y(i), '', 14, UI.inkCss, [0, 0.5]).setDepth(11)),
      gap: add(text(scene, A.x + A.w - 12 * u, y(i), '', 14, UI.softCss, [1, 0.5]).setDepth(11)),
      y: y(i),
    }));
  }

  update(r, ranked, time) {
    const { A, u, g } = this;
    g.clear();
    const refresh = time >= this.nextText; // textes rafraîchis 4 fois par seconde : lisibles, pas de clignotement
    if (refresh) this.nextText = time + 250;
    ranked.slice(0, ROWS).forEach((c, i) => {
      const row = this.rows[i], mine = c.team === PLAYER, x = A.x + 40 * u;
      if (mine) g.fillStyle(UI.yellow, 0.22).fillRect(A.x + 6 * u, row.y - this.rowH / 2 + 1 * u, A.w - 12 * u, this.rowH - 2 * u);
      slant(g.fillStyle(TEAMS[c.team].color, c.out ? 0.3 : 1), x, row.y - 9 * u, 7 * u, 18 * u, 2 * u);
      if (!c.out) tireChip(g, A.x + A.w - 92 * u, row.y, 7 * u, c.tire);
      if (!refresh) return;
      row.name.setText(mine ? `Toi ${c.slot ? 'B' : 'A'}` : TEAMS[c.team].name);
      row.gap.setText(gapText(r, c, ranked[i - 1]));
    });
  }
}

function gapText(r, c, ahead) {
  if (c.out) return 'Abandon';
  if (c.finished) return 'Arrivé';
  if (c.pit) return 'Stand';
  if (!ahead) return 'En tête';
  if (!running(ahead) && !ahead.finished) return '—';
  const d = ahead.s - c.s;
  if (d >= r.cfg.LAP) return `+${Math.floor(d / r.cfg.LAP)} tour`;
  return `+${fr(d / Math.max(5, c.v || r.cfg.BASE_SPEED))} s`;
}
