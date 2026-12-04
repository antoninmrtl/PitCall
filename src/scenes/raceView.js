// Le circuit et les voitures à l'écran. Lit l'état de la course (src/core/race.js) sans le modifier.
// Dépassements visibles : quand la règle fait passer une voiture devant, l'affichage garde un « retard »
// qui se résorbe en ~1 s ; la voiture qui double se déporte et remonte à côté, celle doublée s'écarte.
import { posAt } from '../core/track.js';
import { PLAYER } from '../core/race.js';
import { drawPitLane, pitOff, TEAMS, UI } from './art.js';
import { drawTrackReal, makeCarTexturesReal, drawPaddock, REAL } from './artReal.js'; // ancien visuel : drawTrack / makeCarTextures (art.js)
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
    makeCarTexturesReal(scene, u * HI);
    // décor fixe dessiné UNE fois dans une texture (sinon des dizaines de milliers de formes à chaque image)
    const B = L.track, k = Math.min(1.6, 2048 / Math.max(B.w, B.h, 1)); // plus fin que l'écran (net quand la caméra zoome), mémoire GPU raisonnable
    const tg = scene.make.graphics({ x: 0, y: 0, add: false });
    drawTrackReal(tg, B, this.fit, track, u);
    drawPitLane(tg, this.fit, track, scene.cfg, u, posAt, { ...REAL, paddock: drawPaddock });
    // limites de secteur : ligne pointillée en travers de la piste et deux panneaux violets
    for (const f of [1 / 3, 2 / 3]) {
      const p = posAt(track, f), q = this.fit.map(p.x, p.y), W = this.fit.width / 2;
      for (let d = -W; d < W; d += 6 * u) { const a = d, b = Math.min(W, d + 3 * u); tg.lineStyle(1.6 * u, 0xffffff, 0.55).lineBetween(q.x + p.nx * a, q.y + p.ny * a, q.x + p.nx * b, q.y + p.ny * b); }
      for (const sd of [-1, 1]) { const o = sd * (W + 5 * u); tg.fillStyle(0x1d2230, 1).fillRect(q.x + p.nx * o - 3 * u, q.y + p.ny * o - 3 * u, 6 * u, 6 * u); tg.fillStyle(0x8c4fe0, 1).fillRect(q.x + p.nx * o - 2 * u, q.y + p.ny * o - 2 * u, 4 * u, 4 * u); }
    }
    tg.setScale(k);
    this.bgTex = scene.add.renderTexture(B.x, B.y, Math.max(2, Math.ceil(B.w * k) || 2), Math.max(2, Math.ceil(B.h * k) || 2)).setOrigin(0).setScale(1 / k).setDepth(0);
    this.bgTex.draw(tg, -B.x * k, -B.y * k).render();
    tg.destroy();
    this.fx = scene.add.graphics().setDepth(4);   // traînées, boucliers, halos
    this.glow = scene.add.graphics().setDepth(5).setBlendMode(Phaser.BlendModes.ADD); // phares et feux arrière (lumière additive)
    this.tagG = scene.add.graphics().setDepth(7);
    scene.inTrack = false;
    this.lights = scene.add.graphics().setDepth(12); // feux : sur l'interface, pas sur le circuit
    // lumière de fin de journée sur l'image du circuit : reflet chaud en haut, bords assombris
    const vg = scene.add.graphics().setDepth(1);
    vg.fillGradientStyle(0xff9a3c, 0xffb347, 0x140c24, 0x140c24, 0.16, 0.1, 0.05, 0.16).fillRect(B.x, B.y, B.w, B.h);
    for (let k = 0; k < 14; k++) vg.lineStyle(3 * u, 0x000000, 0.2 * (1 - k / 14) ** 2).strokeRoundedRect(B.x + (k + 0.5) * 3 * u, B.y + (k + 0.5) * 3 * u, B.w - (2 * k + 1) * 3 * u, B.h - (2 * k + 1) * 3 * u, Math.max(2 * u, 16 * u - k * 3 * u));
    this.vignette = vg;
    let per = 0;
    for (let i = 0; i < track.n; i++) { const a = track.pts[i], b = track.pts[(i + 1) % track.n]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    this.ppm = (per * this.fit.s) / scene.cfg.LAP; // px par mètre
    this.carLen = Math.max(11 * u, Math.min(25 * u, this.ppm * scene.cfg.MIN_GAP * 0.9));
    this.line = racingLine(track);
    this.sprites = [];
    // postes de commissaires (un par secteur), à l'extérieur de la piste
    const fit = this.fit, cx0 = track.pts.reduce((a, p) => a + p[0], 0) / track.n, cy0 = track.pts.reduce((a, p) => a + p[1], 0) / track.n;
    this.posts = [0.13, 0.3, 0.46, 0.62, 0.78, 0.92].map((f) => {
      const p = posAt(track, f), side = (p.x - cx0) * p.nx + (p.y - cy0) * p.ny > 0 ? 1 : -1, q = fit.map(p.x, p.y), o = side * fit.width * 0.95;
      return { f, x: q.x + p.nx * o, y: q.y + p.ny * o, m: f * scene.cfg.LAP };
    });
    scene.inTrack = true;
    const pg = scene.add.graphics().setDepth(3);
    for (const p of this.posts) { // cabane blanche à toit orange
      pg.fillStyle(0x000000, 0.15).fillRect(p.x - 4 * u, p.y - 2 * u, 9 * u, 7 * u);
      pg.fillStyle(0xffffff, 1).fillRect(p.x - 5 * u, p.y - 4 * u, 8 * u, 7 * u);
      pg.fillStyle(0xff7a1a, 1).fillRect(p.x - 5 * u, p.y - 4 * u, 8 * u, 2.4 * u);
    }
    this.flagG = scene.add.graphics().setDepth(5);
    this.sc = scene.add.image(0, 0, 'carSC').setDepth(6).setVisible(false);
    scene.inTrack = false;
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
      const rival = c.id === s.rivalId;
      const tag = c.team === PLAYER || rival ? text(s, 0, 0, rival ? 'Rival' : c.slot ? 'B' : 'A', rival ? 10 : 12, '#ffffff', [0.5, 0.5]).setResolution(HI).setDepth(8) : null;
      if (tag) tag.rival = rival;
      // trajectoire propre à chaque pilote : plus ou moins à la corde, et un léger écart qui varie
      const line = { k: 0.55 + Math.random() * 0.75, ph: Math.random() * 6.3, sp: 0.1 + Math.random() * 0.12, amp: 0.012 + Math.random() * 0.02 };
      return { car, shadow, tag, x: 0, y: 0, angle: 0, lag: 0, prevS: c.s, vl: 0, dodgeUntil: 0, line };
    });
    s.inTrack = false;
    this.update(0);
  }

  /** La voiture doublée s'écarte un instant. */
  dodge(id) { const sp = this.sprites[id]; if (sp) sp.dodgeUntil = this.race.t + 0.9; }

  /** Position écran d'une voiture, `back` mètres derrière sa position affichée ; l'angle suit sa vraie trajectoire. */
  carPos(c, back = 0) {
    const r = this.race, sp = this.sprites[c.id], m = c.s - sp.lag - back;
    const at = (mm) => {
      const f = mod(mm, r.cfg.LAP) / r.cfg.LAP, p = posAt(this.track, f), q = this.fit.map(p.x, p.y);
      // trajectoire de course (extérieur, corde, extérieur), effacée quand la voiture se déporte
      const pl = sp.line, line = (this.lineAt(f) * pl.k + pl.amp * Math.sin(mm * 0.012 * pl.sp * 6 + pl.ph)) * Math.max(0, 1 - Math.abs(sp.vl));
      let off = line + sp.vl * 0.3 - 0.05;
      if (sp.pb > 0.001) { const pm = mod(mm + r.cfg.LAP / 2, r.cfg.LAP) - r.cfg.LAP / 2; off += (pitOff(pm, r.cfg) - off) * sp.pb; }
      off *= this.fit.width;
      return { x: q.x + p.nx * off, y: q.y + p.ny * off };
    };
    const a = at(m), b = at(m + 2);
    return { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  lineAt(f) { const n = this.line.length, x = f * n, i = Math.floor(x) % n, k = x - Math.floor(x); return this.line[i] * (1 - k) + this.line[(i + 1) % n] * k; }

  update(time) {
    const r = this.race; if (!r) return;
    const u = this.scene.L.u, juice = this.scene.juice, dt = Math.max(0, r.t - this.lastT);
    this.lastT = r.t;
    this.fx.clear(); this.tagG.clear(); this.glow.clear();
    this.drawMarshals(time);
    for (const c of r.cars) { // retard d'affichage et file (côté) de chaque voiture
      const sp = this.sprites[c.id], jump = c.s - sp.prevS - c.v * dt;
      if (Math.abs(jump) > 0.8) sp.lag += jump;
      sp.prevS = c.s;
      sp.lag *= Math.exp(-dt * 2.6);
      sp.pb = (sp.pb || 0) + ((c.pit ? 1 : 0) - (sp.pb || 0)) * Math.min(1, dt * 4); // mélange vers la voie des stands
      const duelled = r.cars.some((o) => o.duel === c.id); // on se fait attaquer : on serre l'autre côté
      const target = c.pit ? 0 : c.out ? -3.2 : c.finished ? -1.1 : c.duel != null ? 1.2 : r.t < (c.laneUntil || 0) ? 0.8 : c.pass > 0.35 ? 0.3 + Math.min(0.4, c.pass / 10) : duelled ? -0.75 : r.t < c.defendUntil && r.cars.some((o) => o.ahead === c && c.s - o.s < 14) ? 0.55 : r.t < sp.dodgeUntil ? -0.4 : 0;
      { const lim = dt * (c.out || c.pit ? 2.5 : 0.9); sp.vl += Math.max(-lim, Math.min(lim, (target - sp.vl) * Math.min(1, dt * 3))); } // déport progressif, vitesse latérale bornée
    }
    for (const c of r.cars) {
      const sp = this.sprites[c.id], p = this.carPos(c);
      // vraie conduite : la voiture vise un point devant elle sur sa trajectoire, braque avec une vitesse
      // de rotation limitée (moins vite quand elle va vite) et avance dans la direction où elle pointe.
      const W = (a) => Math.atan2(Math.sin(a), Math.cos(a)), far = Math.hypot(p.x - (sp.px ?? 1e9), p.y - (sp.py ?? 1e9));
      if (sp.px === undefined || c.pit || dt <= 0 || dt > 0.2 || far > this.carLen * 4 || r.t < (c.spin || 0)) {
        if (sp.px === undefined || far > this.carLen * 4 || c.pit) { sp.px = p.x; sp.py = p.y; sp.hd = p.angle; }
        else { sp.px += (p.x - sp.px) * Math.min(1, dt * 8); sp.py += (p.y - sp.py) * Math.min(1, dt * 8); sp.hd += W(p.angle - sp.hd) * Math.min(1, dt * 6); }
        sp.yaw = 0;
      } else {
        const look = this.carPos(c, -(5 + c.v * 0.35)), want = Math.atan2(look.y - sp.py, look.x - sp.px);
        const maxYaw = Math.min(3.2, 26 / Math.max(8, c.v)), yaw = Math.max(-maxYaw, Math.min(maxYaw, W(want - sp.hd) * 7));
        sp.hd = W(sp.hd + yaw * dt);
        const step = c.v * this.ppm * dt;
        sp.px += Math.cos(sp.hd) * step; sp.py += Math.sin(sp.hd) * step;
        // rappel doux vers la position de course (l'image ne s'éloigne jamais du classement)
        const k = Math.min(1, dt * 2.5); sp.px += (p.x - sp.px) * k; sp.py += (p.y - sp.py) * k;
        sp.yaw = (sp.yaw || 0) + (yaw - (sp.yaw || 0)) * Math.min(1, dt * 5);
      }
      // dérive : en courbe rapide l'arrière décroche un peu, davantage sur pneus usés
      const wear = 1 + Math.max(0, 0.5 - c.tread) * 2;
      sp.slip = Math.max(-0.1 * wear, Math.min(0.1 * wear, sp.yaw * (c.v / 33) * 0.05 * wear));
      p.x = sp.px; p.y = sp.py; p.angle = sp.hd + sp.slip;
      sp.x = p.x; sp.y = p.y; sp.angle = p.angle;
      const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
      const tilt = 0; // le cap suit déjà la vraie trajectoire
      sp.vlPrev = sp.vl;
      let wob = c.puncture && !c.pit ? Math.sin(time / 45 + c.id) * 0.08 : 0; // pneu crevé : la voiture tangue
      if (r.t < (c.spin || 0)) { wob += 2.2 * (c.spin - r.t) ** 2 * (c.id % 2 ? 1 : -1); if (Math.random() < 0.6) juice.puff(p.x, p.y); } // tête-à-queue
      sp.car.setPosition(p.x, p.y).setRotation(p.angle + Math.PI / 2 + tilt + wob);
      sp.shadow.setPosition(p.x + 1.5 * u, p.y + 2 * u).setRotation(p.angle + Math.PI / 2 + tilt);
      if (!c.finished || c.v > 3) this.trail(c);
      if (!c.out) { // faisceaux des phares (cône chaud devant) et feux arrière toujours allumés
        const L = this.carLen, nx = -dy, ny = dx, fx0 = p.x + dx * L * 0.5, fy0 = p.y + dy * L * 0.5, far = L * 1.9, wd = L * 0.55;
        this.glow.fillStyle(0xfff1c8, 0.07).fillTriangle(fx0 + nx * L * 0.14, fy0 + ny * L * 0.14, fx0 - nx * L * 0.14, fy0 - ny * L * 0.14, fx0 + dx * far - nx * wd, fy0 + dy * far - ny * wd);
        this.glow.fillStyle(0xfff1c8, 0.07).fillTriangle(fx0 + nx * L * 0.14, fy0 + ny * L * 0.14, fx0 - nx * L * 0.14, fy0 - ny * L * 0.14, fx0 + dx * far + nx * wd, fy0 + dy * far + ny * wd);
        const bx = p.x - dx * L * 0.5, by = p.y - dy * L * 0.5, k = 0.35 + 0.65 * (sp.brake || 0);
        this.glow.fillStyle(0xff2a1a, 0.16 * k).fillCircle(bx, by, L * (0.28 + 0.12 * k));
        this.glow.fillStyle(0xff3b20, 0.3 * k).fillCircle(bx, by, L * 0.14);
      }
      const back = { x: p.x - dx * this.carLen * 0.55, y: p.y - dy * this.carLen * 0.55 };
      const ah = c.ahead, prof = r.profile;
      if (ah && !ah.pit && !c.pit && !c.finished && !ah.finished && ah.s - c.s < 16 && ah.s - c.s > 4 && (!prof || prof[Math.floor((mod(c.s, r.cfg.LAP) / r.cfg.LAP) * prof.length) % prof.length] >= 1)) {
        const as = this.sprites[ah.id], ax = Math.cos(as.angle), ay = Math.sin(as.angle), len = (ah.s - c.s) * this.ppm * 0.75;
        for (const k of [-0.18, 0, 0.18]) {
          const sx = as.x - ax * this.carLen * 0.5 - ay * this.carLen * k, sy = as.y - ay * this.carLen * 0.5 + ax * this.carLen * k, ph = (time / 90 + k * 7) % 1;
          this.fx.lineStyle(1.2 * u, 0xffffff, 0.22).lineBetween(sx - ax * len * ph * 0.4, sy - ay * len * ph * 0.4, sx - ax * len * (ph * 0.4 + 0.45), sy - ay * len * (ph * 0.4 + 0.45));
        }
      }
      if (r.t < c.attackUntil && !c.finished) {
        juice.flame(back.x, back.y, -dx, -dy);
        if (Math.random() < 0.6) juice.flame(back.x, back.y, -dx, -dy);
      }
      if (r.t < c.defendUntil && !c.finished) { // bouclier derrière la voiture : bloque celui qui suit
        const a = p.angle + Math.PI, rad = this.carLen * 0.85;
        this.fx.lineStyle(1.5 * u, 0x5ac8fa, 0.55).beginPath().arc(p.x, p.y, rad, a - 0.7, a + 0.7).strokePath();
      }
      if (c.pit?.phase === 'stop') { // l'équipe du stand autour de la voiture
        const L2 = this.carLen * 0.62;
        for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const wob = Math.sin(time / 60 + a * 2 + b) * 1.2 * u, x = p.x + dx * a * L2 * 0.5 - dy * b * L2 + wob, y = p.y + dy * a * L2 * 0.5 + dx * b * L2;
          this.fx.fillStyle(0x000000, 0.3).fillCircle(x + 0.8 * u, y + 1 * u, 2.8 * u); // mécanicien : épaules à la couleur de l'écurie, casque blanc, pistolet de roue
          this.fx.fillStyle(TEAMS[c.team].dark, 1).fillEllipse(x, y, 5.2 * u, 3.4 * u); this.fx.fillStyle(0xf2f2f2, 1).fillCircle(x, y, 1.5 * u);
          this.fx.lineStyle(0.8 * u, 0xffd23f, 0.9).lineBetween(x, y, x - dy * b * 3 * u, y + dx * b * 3 * u);
        }
      }
      if (c.out && Math.random() < 0.3) juice.puff(p.x, p.y);
      if (c.puncture && !c.pit && Math.random() < 0.35) juice.puff(back.x, back.y); // pneu crevé : fumée et étincelles
      // gros freinage : petite fumée de pneus
      const dv = dt > 0 ? (c.v - (sp.vPrev ?? c.v)) / dt : 0; sp.vPrev = c.v;
      sp.brake = (sp.brake || 0) + ((dv < -4 && !c.out ? 1 : 0) - (sp.brake || 0)) * Math.min(1, dt * 12);
      if (sp.brake > 0.1 && !c.finished) { // feux stop
        const bx = p.x - dx * this.carLen * 0.47, by = p.y - dy * this.carLen * 0.47, w = this.carLen * 0.13;
        this.fx.fillStyle(0xff2a1a, 0.22 * sp.brake).fillCircle(bx, by, this.carLen * 0.2);
        for (const sd of [-1, 1]) this.fx.fillStyle(0xff3b20, sp.brake).fillCircle(bx - dy * w * sd, by + dx * w * sd, this.carLen * 0.055);
      }
      if (dv < -17 && !c.pit && Math.random() < 0.4) juice.puff(back.x, back.y);
      if (c.team === PLAYER && !c.out && !c.finished && !c.pit && (c.temp < 0.42 || c.temp > 0.88)) { // pneus hors fenêtre : arc fin
        const hot = c.temp > 0.88, a0 = p.angle + Math.PI * 0.6;
        this.fx.lineStyle(2 * u, hot ? 0xff3b30 : 0x2e6bff, 0.75).beginPath().arc(p.x, p.y, this.carLen * 0.62, a0, a0 + Math.PI * 0.8).strokePath();
      }
      if (sp.tag) sp.tag.setVisible(!(sp.tag.rival && r.t < 6)); // au départ, l'étiquette Rival cacherait la grille
      if (sp.tag && sp.tag.visible) { // étiquette A / B sur une pastille orange
        const k = 1 / (this.scene.director?.zoom || 1); let tx = p.x, ty = p.y - this.carLen * 0.7 - 7 * u * k;
        // A et B collées : l'étiquette de B se décale pour rester lisible
        const o = c.slot && this.sprites[c.id - 1]?.tagPos;
        if (o && Math.hypot(o.x - tx, o.y - ty) < 17 * u * k) tx = o.x + (tx >= o.x ? 1 : -1) * 17 * u * k;
        sp.tagPos = { x: tx, y: ty };
        if (sp.tag.rival) { const hw = sp.tag.width / 2 * k + 5 * u * k; this.tagG.fillStyle(UI.red, 1).fillRoundedRect(tx - hw, ty - 7 * u * k, 2 * hw, 14 * u * k, 7 * u * k); }
        else this.tagG.fillStyle(TEAMS[PLAYER].dark, 1).fillCircle(tx, ty, 8 * u * k);
        this.tagG.fillStyle(sp.tag.rival ? UI.red : TEAMS[PLAYER].dark, 1);
        this.tagG.fillTriangle(tx - 2.6 * u * k, ty + 6.5 * u * k, tx + 2.6 * u * k, ty + 6.5 * u * k, tx, ty + 10 * u * k);
        sp.tag.setPosition(tx, ty).setScale(k);
      }
    }
  }

  /** Commissaires : drapeau jaune agité près d'un incident ou sous voiture de sécurité, vert juste après. */
  drawMarshals(time) {
    const r = this.race, g = this.flagG, u = this.scene.L.u, LAP = r.cfg.LAP;
    g.clear();
    if (r.sc) this.greenUntil = r.t + 3;
    const near = (m) => r.cars.some((c) => (c.out || c.puncture) && Math.abs(((c.s - m) % LAP + LAP * 1.5) % LAP - LAP / 2) < 70);
    for (const p of this.posts) {
      const col = r.sc || near(p.m) ? 0xffd23f : r.t < (this.greenUntil || 0) ? 0x34c759 : null;
      g.fillStyle(0x1d2230, 1).fillCircle(p.x + 6 * u, p.y + 1 * u, 2.2 * u); // le commissaire
      if (!col) continue;
      const w = Math.sin(time / 90 + p.f * 20) * 3 * u;
      g.lineStyle(1 * u, 0x1d2230, 1).lineBetween(p.x + 6 * u, p.y, p.x + 6 * u + w * 0.3, p.y - 9 * u);
      g.fillStyle(col, 1).fillTriangle(p.x + 6 * u + w * 0.3, p.y - 9 * u, p.x + 13 * u + w, p.y - 7 * u, p.x + 6 * u + w * 0.3, p.y - 4.5 * u);
    }
    this.drawSafetyCar(time);
  }

  /** Traînée de vitesse : la piste échantillonnée derrière la voiture, d'autant plus longue qu'elle va vite. */
  trail(c) {
    const r = this.race, u = this.scene.L.u, atk = r.t < c.attackUntil && !c.finished;
    const len = Math.max(0, c.v) * (atk ? 0.55 : 0.28), N = 5, w0 = this.carLen * (atk ? 0.6 : 0.42);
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
  /** Voiture de sécurité : garée dans la voie des stands, elle sort par la sortie des stands, se place
   *  devant le premier, puis rentre aux stands à la fin de la neutralisation. Jamais d'apparition magique. */
  drawSafetyCar(time) {
    const r = this.race, cfg = r.cfg, LAP = cfg.LAP, u = this.scene.L.u, S = r.scCar;
    if (!S) { this.sc.setVisible(false); return; }
    const dt = Math.min(0.1, Math.max(0, r.t - (this.scT ?? r.t))); this.scT = r.t;
    const pm = (m) => mod(m + LAP / 2, LAP) - LAP / 2;
    this.scPb = (this.scPb ?? 1) + ((S.lane ? 1 : 0) - (this.scPb ?? 1)) * Math.min(1, dt * 4);
    const at = (mm) => {
      const p = posAt(this.track, mod(mm, LAP) / LAP), q = this.fit.map(p.x, p.y);
      let off = -0.05; if (this.scPb > 0.001) off += (pitOff(pm(mm), cfg) - off) * this.scPb;
      off *= this.fit.width;
      return { x: q.x + p.nx * off, y: q.y + p.ny * off };
    };
    const a = at(S.m), b = at(S.m + 2), ang = Math.atan2(b.y - a.y, b.x - a.x);
    this.scHd = this.scHd === undefined ? ang : this.scHd + Math.atan2(Math.sin(ang - this.scHd), Math.cos(ang - this.scHd)) * Math.min(1, dt * 8 + 0.05);
    this.sc.setVisible(true).setScale(this.carLen / (22 * u * HI)).setPosition(a.x, a.y).setRotation(this.scHd + Math.PI / 2);
    if (S.state !== 'park') { // gyrophare
      const on = Math.sin(time / 70) > 0;
      this.fx.fillStyle(on ? 0xffb300 : 0x2e6bff, 0.55).fillCircle(a.x, a.y, this.carLen * 0.5);
    }
  }

  drawLights(n, go) {
    const g = this.lights, u = this.scene.L.u, box = this.scene.L.track;
    g.clear();
    if (n < 0) return;
    const cx = box.x + box.w / 2, cy = box.y + 66 * u, r = 11 * u, w = 5 * (2 * r) + 6 * 6 * u;
    g.fillStyle(UI.dark, 0.9).fillRoundedRect(cx - w / 2, cy - r - 8 * u, w, 2 * r + 16 * u, r + 8 * u);
    for (let i = 0; i < 5; i++) {
      const x = cx - w / 2 + 6 * u + r + i * (2 * r + 6 * u);
      g.fillStyle(go ? 0x34c759 : i < n ? 0xff3b30 : 0x3a3a3c, 1).fillCircle(x, cy, r);
    }
  }
}

/** Trajectoire idéale, en largeurs de piste (+ = côté droit) : à la corde au sommet des virages,
 *  à l'extérieur avant et après. Calculée une fois à partir de la courbure du tracé. */
function racingLine(track) {
  const { pts, n } = track, K = 6, ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const curv = pts.map((p, i) => { const d = ang(p, pts[(i + K) % n]) - ang(pts[(i - K + n) % n], p); return Math.atan2(Math.sin(d), Math.cos(d)); });
  const smooth = (arr, w) => arr.map((_, i) => { let s = 0; for (let k = -w; k <= w; k++) s += arr[(i + k + n) % n]; return s / (2 * w + 1); });
  const c = smooth(curv, 10);
  const raw = c.map((v, i) => v - 0.5 * (c[(i - 22 + n) % n] + c[(i + 22) % n]));
  return smooth(raw, 8).map((v) => Math.max(-0.27, Math.min(0.27, v * 2.2)));
}
