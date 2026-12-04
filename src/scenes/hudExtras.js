// Habillage façon jeu de course GT : mini-carte du circuit (trait jaune, points des voitures)
// et carte d'arrêt au stand (chrono, 4 roues changées l'une après l'autre, pneus avant → après).
import { PLAYER } from '../core/race.js';
import { posAt } from '../core/track.js';
import { TIRES } from '../core/config.js';
import { TEAMS, UI } from './art.js';
import { text, fr, italic } from './ui.js';

const mod = (a, n) => ((a % n) + n) % n;

/** Mini-carte : visible seulement quand la caméra est proche (sinon tout le circuit est déjà à l'écran). */
export class MiniMap {
  constructor(scene, layer, track) {
    const L = scene.L, u = L.u, T = L.track, size = Math.round(Math.min(78, Math.max(60, L.cw * 0.19))) * u;
    this.scene = scene; this.track = track; this.u = u;
    this.box = { x: T.x + T.w - size - 8 * u, y: L.top.y + 44 * u, w: size, h: size };
    const B = this.box, b = track.bounds, pad = 9 * u, s = Math.min((B.w - 2 * pad) / b.w, (B.h - 2 * pad) / b.h);
    this.map = (x, y) => ({ x: B.x + (B.w - b.w * s) / 2 + (x - b.x0) * s, y: B.y + (B.h - b.h * s) / 2 + (y - b.y0) * s });
    this.base = layer.add(scene.add.graphics().setDepth(28));
    this.dots = layer.add(scene.add.graphics().setDepth(29));
    const g = this.base;
    g.fillStyle(UI.dark, 0.86).fillRoundedRect(B.x, B.y, B.w, B.h, 12 * u).lineStyle(1 * u, 0x2a2d33, 1).strokeRoundedRect(B.x, B.y, B.w, B.h, 12 * u);
    const pts = track.pts.map(([x, y]) => this.map(x, y));
    g.lineStyle(4 * u, 0x000000, 0.35).strokePoints(pts, true, true);
    g.lineStyle(2.2 * u, UI.yellow, 1).strokePoints(pts, true, true);
    const a = pts[0], p = posAt(track, 0); // ligne d'arrivée
    g.lineStyle(2 * u, 0xffffff, 1).lineBetween(a.x - p.nx * 4 * u, a.y - p.ny * 4 * u, a.x + p.nx * 4 * u, a.y + p.ny * 4 * u);
    this.visible = null;
  }

  update(r, zoom) {
    const show = zoom > 1.25;
    if (show !== this.visible) { this.visible = show; this.base.setVisible(show); this.dots.setVisible(show); }
    if (!show) return;
    const g = this.dots, u = this.u, LAP = r.cfg.LAP;
    g.clear();
    const draw = (c, mine) => {
      if (c.out) return;
      const p = posAt(this.track, mod(c.s, LAP) / LAP), q = this.map(p.x, p.y);
      if (mine) g.fillStyle(0xffffff, 1).fillCircle(q.x, q.y, 4.2 * u);
      g.fillStyle(TEAMS[c.team].color, 1).fillCircle(q.x, q.y, mine ? 3 * u : 2.4 * u);
    };
    for (const c of r.cars) if (c.team !== PLAYER) draw(c, false);
    for (const c of r.cars) if (c.team === PLAYER) draw(c, true); // tes voitures par-dessus
    if (r.scCar && !r.scCar.inPit) { const p = posAt(this.track, mod(r.scCar.m, LAP) / LAP), q = this.map(p.x, p.y); g.fillStyle(UI.yellow, 1).fillRect(q.x - 2.5 * u, q.y - 2.5 * u, 5 * u, 5 * u); }
  }
}

/** Carte d'arrêt au stand d'une de tes voitures : apparaît à l'arrêt, reste 1,6 s après le départ. */
export class PitCard {
  constructor(scene, layer) {
    const L = scene.L, u = L.u, T = L.track, w = Math.min(250 * u, T.w - 40 * u), h = 112 * u;
    this.scene = scene; this.u = u;
    this.box = { x: T.x + (T.w - w) / 2, y: T.y + T.h - h - 44 * u, w, h };
    const B = this.box, add = (o) => layer.add(o).setDepth(31);
    this.g = layer.add(scene.add.graphics().setDepth(30));
    this.kick = add(text(scene, B.x + 14 * u, B.y + 12 * u, '', 12, UI.accentCss));
    this.time = add(italic(text(scene, B.x + B.w / 2, B.y + 44 * u, '', 30, UI.inkCss, [0.5, 0.5])));
    this.pill = add(text(scene, B.x + B.w - 14 * u, B.y + 13 * u, '', 11, '#0e0f12', [1, 0]));
    this.step = add(text(scene, B.x + B.w / 2, B.y + 66 * u, '', 11, UI.softCss, [0.5, 0.5]));
    this.wheels = ['AvG', 'AvD', 'ArG', 'ArD'].map((n, i) => add(text(scene, 0, B.y + 84 * u, n, 11, '#0e0f12', [0.5, 0.5])));
    this.tires = add(text(scene, B.x + B.w / 2, B.y + 101 * u, '', 11, UI.bodyCss, [0.5, 0.5]));
    this.all = [this.kick, this.time, this.pill, this.step, ...this.wheels, this.tires];
    this.cur = null; this.setVisible(false);
  }

  setVisible(on) { if (this.on === on) return; this.on = on; this.g.setVisible(on); for (const t of this.all) t.setVisible(on); }

  update(r) {
    // la voiture du joueur à l'arrêt (ou qui vient de repartir)
    for (const c of r.cars) {
      if (c.team !== PLAYER || c.pit?.phase !== 'stop') continue;
      if (!this.cur || this.cur.id !== c.id || this.cur.until !== c.pit.until) this.cur = { id: c.id, slot: c.slot, until: c.pit.until, from: c.tire, to: c.pit.compound || c.tire };
    }
    const k = this.cur;
    if (!k || r.t > k.until + 1.6) { this.cur = null; this.setVisible(false); return; }
    this.setVisible(true);
    const { g, u, box: B } = this, dur = r.cfg.STOP_TIME, el = Math.min(dur, Math.max(0, r.t - (k.until - dur))), done = r.t >= k.until;
    const f = el / dur, cur = Math.min(3, Math.floor(f * 4));
    g.clear();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(B.x + 2 * u, B.y + 4 * u, B.w, B.h, 16 * u);
    g.fillStyle(UI.card, 0.96).fillRoundedRect(B.x, B.y, B.w, B.h, 16 * u).lineStyle(1 * u, 0x34373e, 1).strokeRoundedRect(B.x, B.y, B.w, B.h, 16 * u);
    this.kick.setText(`Arrêt au stand · voiture ${k.slot ? 'B' : 'A'}`);
    this.time.setText(`${fr(el, 2)} s`);
    // pastille verte quand c'est fini
    const pw = this.pill.width + 14 * u;
    if (done) g.fillStyle(UI.green, 1).fillRoundedRect(B.x + B.w - 14 * u - pw + 7 * u, B.y + 10 * u, pw, 17 * u, 8.5 * u);
    this.pill.setText(done ? 'Parti' : '').setX(B.x + B.w - 14 * u);
    this.step.setText(done ? 'Cric baissé · voiture relâchée' : `Cric levé · roue ${['avant gauche', 'avant droite', 'arrière gauche', 'arrière droite'][cur]}`);
    // 4 roues : jaune = en cours, vert = changée, gris = à faire
    const ww = 46 * u, gap = 6 * u, x0 = B.x + (B.w - 4 * ww - 3 * gap) / 2, y = B.y + 76 * u;
    this.wheels.forEach((t, i) => {
      const st = done || i < cur ? 'ok' : i === cur ? 'now' : 'todo';
      g.fillStyle(st === 'ok' ? UI.green : st === 'now' ? UI.yellow : UI.muted, 1).fillRoundedRect(x0 + i * (ww + gap), y, ww, 16 * u, 8 * u);
      t.setX(x0 + i * (ww + gap) + ww / 2).setColor(st === 'todo' ? UI.softCss : '#0e0f12');
    });
    const name = (id) => TIRES[id]?.name ?? id;
    this.tires.setText(k.from === k.to ? `Pneus ${name(k.to).toLowerCase()} neufs` : `${name(k.from)} → ${name(k.to)}`);
  }
}
