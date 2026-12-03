// Le circuit et les voitures à l'écran. Lit l'état de la course (src/core/race.js) sans le modifier.
import { posAt } from '../core/track.js';
import { PLAYER } from '../core/race.js';
import { drawTrack, makeCarTextures, TEAMS, UI } from './art.js';
import { fitTrack } from './layout.js';
import { text } from './ui.js';

const mod = (a, n) => ((a % n) + n) % n;

export class RaceView {
  constructor(scene, track) {
    const L = scene.L, u = L.u;
    this.scene = scene; this.track = track;
    this.fit = fitTrack(L.track, track.bounds, u);
    makeCarTextures(scene, u);
    drawTrack(scene.add.graphics().setDepth(0), L.track, this.fit, track, u);
    this.fx = scene.add.graphics().setDepth(4);   // boucliers, halos
    this.lights = scene.add.graphics().setDepth(12);
    // taille des voitures : jamais plus longues que l'écart minimal entre deux voitures
    let per = 0;
    for (let i = 0; i < track.n; i++) { const a = track.pts[i], b = track.pts[(i + 1) % track.n]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    this.ppm = (per * this.fit.s) / scene.cfg.LAP; // px par mètre
    this.carLen = Math.max(11 * u, Math.min(22 * u, this.ppm * scene.cfg.MIN_GAP * 1.1));
    this.sprites = [];
  }

  /** Crée les sprites pour une course (6 voitures). */
  setRace(r) {
    const s = this.scene, u = s.L.u;
    for (const sp of this.sprites) { sp.car.destroy(); sp.shadow.destroy(); sp.tag?.destroy(); }
    this.race = r;
    const scale = this.carLen / (22 * u);
    this.sprites = r.cars.map((c) => {
      const shadow = s.add.image(0, 0, `car${c.team}`).setTint(0x000000).setTintMode(Phaser.TintModes.FILL).setAlpha(0.22).setScale(scale * 1.05).setDepth(5);
      const car = s.add.image(0, 0, `car${c.team}`).setScale(scale).setDepth(6);
      const tag = c.team === PLAYER ? text(s, 0, 0, c.slot ? 'B' : 'A', 12, '#ffffff', [0.5, 0.5]).setDepth(8) : null;
      return { car, shadow, tag, x: 0, y: 0, dirx: 0, diry: -1 };
    });
    this.update(0);
  }

  /** Position écran d'une voiture. */
  carPos(c, back = 0) {
    const r = this.race, f = mod(c.s - back, r.cfg.LAP) / r.cfg.LAP, p = posAt(this.track, f), q = this.fit.map(p.x, p.y);
    const off = (c.lane * 0.3 - 0.06) * this.fit.width; // légèrement à droite ; l'attaquant se décale
    return { x: q.x + p.nx * off, y: q.y + p.ny * off, angle: p.angle };
  }

  update(time) {
    const r = this.race; if (!r) return;
    const u = this.scene.L.u, juice = this.scene.juice;
    this.fx.clear();
    for (const c of r.cars) {
      const sp = this.sprites[c.id], p = this.carPos(c);
      sp.x = p.x; sp.y = p.y; sp.dirx = Math.cos(p.angle); sp.diry = Math.sin(p.angle);
      sp.car.setPosition(p.x, p.y).setRotation(p.angle + Math.PI / 2);
      sp.shadow.setPosition(p.x + 1.5 * u, p.y + 2 * u).setRotation(p.angle + Math.PI / 2);
      if (!c.finished || c.v > 3) this.trail(c, time);
      const back = { x: p.x - sp.dirx * this.carLen * 0.55, y: p.y - sp.diry * this.carLen * 0.55 };
      if (r.t < c.attackUntil && !c.finished) {
        if (Math.random() < 0.8) juice.flame(back.x, back.y, -sp.dirx, -sp.diry);
        this.fx.fillStyle(0xffb020, 0.25 + 0.1 * Math.sin(time / 60)).fillCircle(p.x, p.y, this.carLen * 0.75);
      }
      if (r.t < c.defendUntil && !c.finished) { // bouclier derrière la voiture : bloque celui qui suit
        const a = p.angle + Math.PI, rad = this.carLen * 0.85;
        this.fx.lineStyle(3 * u, 0x5ac8fa, 0.9).beginPath().arc(p.x, p.y, rad, a - 1.1, a + 1.1).strokePath();
        this.fx.lineStyle(7 * u, 0x5ac8fa, 0.2).beginPath().arc(p.x, p.y, rad, a - 1.1, a + 1.1).strokePath();
      }
      if (sp.tag) { // étiquette A / B sur une pastille orange
        const tx = p.x, ty = p.y - this.carLen * 0.95 - 6 * u;
        this.fx.fillStyle(TEAMS[PLAYER].dark, 1).fillCircle(tx, ty, 8 * u);
        this.fx.fillStyle(0xffffff, 1).fillTriangle(tx - 3 * u, ty + 7 * u, tx + 3 * u, ty + 7 * u, tx, ty + 10 * u);
        this.fx.fillStyle(TEAMS[PLAYER].dark, 1).fillTriangle(tx - 2.2 * u, ty + 6.5 * u, tx + 2.2 * u, ty + 6.5 * u, tx, ty + 9 * u);
        sp.tag.setPosition(tx, ty);
      }
    }
  }

  /** Traînée de vitesse : la piste échantillonnée derrière la voiture, d'autant plus longue qu'elle va vite. */
  trail(c, time) {
    const r = this.race, u = this.scene.L.u, atk = r.t < c.attackUntil && !c.finished;
    const len = Math.max(0, c.v) * (atk ? 0.55 : 0.28), N = 8, w0 = this.carLen * (atk ? 0.6 : 0.42);
    if (len < 0.5) return;
    let prev = this.carPos(c);
    for (let k = 1; k <= N; k++) {
      const q = this.carPos(c, (len * k) / N), a = 1 - k / N;
      this.fx.lineStyle(w0 * a + u, atk ? 0xffd166 : 0xffffff, (atk ? 0.75 : 0.45) * a).lineBetween(prev.x, prev.y, q.x, q.y);
      prev = q;
    }
    if (atk && c.team === PLAYER) { // lignes de vitesse autour de l'attaquant
      const p = this.carPos(c), dx = Math.cos(p.angle), dy = Math.sin(p.angle);
      for (let i = 0; i < 3; i++) {
        const side = (Math.random() - 0.5) * this.fit.width * 2.4, back = this.carLen * (0.8 + Math.random() * 2), l = this.carLen * (1 + Math.random() * 1.5);
        const x = p.x - dx * back - dy * side, y = p.y - dy * back + dx * side;
        this.fx.lineStyle(1.4 * u, 0xffffff, 0.8).lineBetween(x, y, x - dx * l, y - dy * l);
      }
    }
  }

  /** Feux de départ : n = nombre de feux rouges allumés (0..3), go = vert. */
  drawLights(n, go) {
    const g = this.lights, u = this.scene.L.u, box = this.scene.L.track;
    g.clear();
    if (n < 0) return;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2, r = 14 * u, w = 3 * (2 * r) + 4 * 8 * u;
    g.fillStyle(UI.ink, 0.9).fillRoundedRect(cx - w / 2, cy - r - 8 * u, w, 2 * r + 16 * u, r + 8 * u);
    for (let i = 0; i < 3; i++) {
      const x = cx - w / 2 + 8 * u + r + i * (2 * r + 8 * u);
      g.fillStyle(go ? 0x34c759 : i < n ? 0xff3b30 : 0x3a3a3c, 1).fillCircle(x, cy, r);
    }
  }
}
