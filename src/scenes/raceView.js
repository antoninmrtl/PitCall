// Le circuit et les voitures à l'écran. Lit l'état de la course (src/core/race.js) sans le modifier.
// Dépassements visibles : quand la règle fait passer une voiture devant, l'affichage garde un « retard »
// qui se résorbe en ~1 s ; la voiture qui double se déporte et remonte à côté, celle doublée s'écarte.
import { posAt } from '../core/track.js';
import { PLAYER } from '../core/race.js';
import { drawTrack, drawPitLane, PIT_OFFSET, makeCarTextures, TEAMS, UI } from './art.js';
import { fitTrack } from './layout.js';
import { text } from './ui.js';

const mod = (a, n) => ((a % n) + n) % n;
const HI = 3; // textures dessinées 3 fois plus fines : nettes quand la caméra zoome

export class RaceView {
  constructor(scene, track) {
    const L = scene.L, u = L.u;
    this.scene = scene; this.track = track;
    this.fit = fitTrack(L.track, track.bounds, u);
    scene.inTrack = true; // tout ce qui suit est filmé par la caméra du circuit
    makeCarTextures(scene, u * HI);
    const tg = scene.add.graphics().setDepth(0);
    drawTrack(tg, L.track, this.fit, track, u);
    drawPitLane(tg, this.fit, track, scene.cfg, u, posAt);
    this.fx = scene.add.graphics().setDepth(4);   // traînées, boucliers, halos
    this.tagG = scene.add.graphics().setDepth(7);
    scene.inTrack = false;
    this.lights = scene.add.graphics().setDepth(12); // feux : sur l'interface, pas sur le circuit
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
    this.race = r; this.lastT = r.t;
    const scale = this.carLen / (22 * u * HI);
    s.inTrack = true;
    this.sprites = r.cars.map((c) => {
      const shadow = s.add.image(0, 0, `car${c.team}`).setTint(0x000000).setTintMode(Phaser.TintModes.FILL).setAlpha(0.22).setScale(scale * 1.05).setDepth(5);
      const car = s.add.image(0, 0, `car${c.team}`).setScale(scale).setDepth(6);
      const tag = c.team === PLAYER ? text(s, 0, 0, c.slot ? 'B' : 'A', 12, '#ffffff', [0.5, 0.5]).setResolution(HI).setDepth(8) : null;
      return { car, shadow, tag, x: 0, y: 0, angle: 0, lag: 0, prevS: c.s, vl: 0, dodgeUntil: 0 };
    });
    s.inTrack = false;
    this.update(0);
  }

  /** La voiture doublée s'écarte un instant. */
  dodge(id) { const sp = this.sprites[id]; if (sp) sp.dodgeUntil = this.race.t + 0.9; }

  /** Position écran d'une voiture, `back` mètres derrière sa position affichée. */
  carPos(c, back = 0) {
    const r = this.race, sp = this.sprites[c.id];
    const f = mod(c.s - sp.lag - back, r.cfg.LAP) / r.cfg.LAP, p = posAt(this.track, f), q = this.fit.map(p.x, p.y);
    const off = (sp.vl * 0.32 - 0.05) * this.fit.width;
    return { x: q.x + p.nx * off, y: q.y + p.ny * off, angle: p.angle };
  }

  update(time) {
    const r = this.race; if (!r) return;
    const u = this.scene.L.u, juice = this.scene.juice, dt = Math.max(0, r.t - this.lastT);
    this.lastT = r.t;
    this.fx.clear(); this.tagG.clear();
    for (const c of r.cars) { // retard d'affichage et file (côté) de chaque voiture
      const sp = this.sprites[c.id], jump = c.s - sp.prevS - c.v * dt;
      if (Math.abs(jump) > 0.8) sp.lag += jump;
      sp.prevS = c.s;
      sp.lag *= Math.exp(-dt * 2.6);
      const target = c.pit ? (PIT_OFFSET + 0.05) / 0.32 : sp.lag > 0.6 || c.pass > 0.5 ? 1 : r.t < sp.dodgeUntil ? -0.8 : c.out ? -3.2 : 0;
      sp.vl += (target - sp.vl) * Math.min(1, dt * (c.pit ? 3 : 5));
    }
    for (const c of r.cars) {
      const sp = this.sprites[c.id], p = this.carPos(c);
      sp.x = p.x; sp.y = p.y; sp.angle = p.angle;
      const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
      const tilt = dt > 0 ? Math.max(-0.35, Math.min(0.35, -(sp.vl - (sp.vlPrev ?? sp.vl)) / dt * 0.08)) : 0; // braque en changeant de file
      sp.vlPrev = sp.vl;
      sp.car.setPosition(p.x, p.y).setRotation(p.angle + Math.PI / 2 + tilt);
      sp.shadow.setPosition(p.x + 1.5 * u, p.y + 2 * u).setRotation(p.angle + Math.PI / 2 + tilt);
      if (!c.finished || c.v > 3) this.trail(c);
      const back = { x: p.x - dx * this.carLen * 0.55, y: p.y - dy * this.carLen * 0.55 };
      if (r.t < c.attackUntil && !c.finished) {
        juice.flame(back.x, back.y, -dx, -dy);
        if (Math.random() < 0.6) juice.flame(back.x, back.y, -dx, -dy);
        this.fx.fillStyle(0xffb020, 0.25 + 0.1 * Math.sin(time / 60)).fillCircle(p.x, p.y, this.carLen * 0.75);
      }
      if (r.t < c.defendUntil && !c.finished) { // bouclier derrière la voiture : bloque celui qui suit
        const a = p.angle + Math.PI, rad = this.carLen * 0.85;
        this.fx.lineStyle(3 * u, 0x5ac8fa, 0.9).beginPath().arc(p.x, p.y, rad, a - 1.1, a + 1.1).strokePath();
        this.fx.lineStyle(7 * u, 0x5ac8fa, 0.2).beginPath().arc(p.x, p.y, rad, a - 1.1, a + 1.1).strokePath();
      }
      if (c.pit?.phase === 'stop') { // l'équipe du stand autour de la voiture
        const L2 = this.carLen * 0.62;
        for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const wob = Math.sin(time / 60 + a * 2 + b) * 1.2 * u, x = p.x + dx * a * L2 * 0.5 - dy * b * L2 + wob, y = p.y + dy * a * L2 * 0.5 + dx * b * L2;
          this.fx.fillStyle(0x1c1c1e, 1).fillCircle(x, y, 2.6 * u); this.fx.fillStyle(TEAMS[c.team].color, 1).fillCircle(x, y, 1.6 * u);
        }
      }
      if (c.out && Math.random() < 0.3) juice.puff(p.x, p.y);
      if (sp.tag) { // étiquette A / B sur une pastille orange
        const k = 1 / (this.scene.director?.zoom || 1), tx = p.x, ty = p.y - this.carLen * 0.7 - 7 * u * k;
        this.tagG.fillStyle(TEAMS[PLAYER].dark, 1).fillCircle(tx, ty, 8 * u * k);
        this.tagG.fillTriangle(tx - 2.6 * u * k, ty + 6.5 * u * k, tx + 2.6 * u * k, ty + 6.5 * u * k, tx, ty + 10 * u * k);
        sp.tag.setPosition(tx, ty).setScale(k);
      }
    }
  }

  /** Traînée de vitesse : la piste échantillonnée derrière la voiture, d'autant plus longue qu'elle va vite. */
  trail(c) {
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
