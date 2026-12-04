// Le circuit et les voitures à l'écran. Lit l'état de la course (src/core/race.js) sans le modifier.
// Dépassements visibles : quand la règle fait passer une voiture devant, l'affichage garde un « retard »
// qui se résorbe en ~1 s ; la voiture qui double se déporte et remonte à côté, celle doublée s'écarte.
import { posAt, widthAt } from '../core/track.js';
import { PLAYER } from '../core/race.js';
import { pitOff, TEAMS, UI } from './art.js';
import { makeCarTexturesGT, carTexHeight } from './cars.js'; // anciens visuels : makeCarTextures (art.js), makeCarTexturesReal (artReal.js)
import { geometry, bake, drawWorld } from './world/index.js';
import { fitTrack } from './layout.js';
import { text } from './ui.js';
import { TIRES } from '../core/config.js';

const mod = (a, n) => ((a % n) + n) % n;
const HI = 5; // textures dessinées 5 fois plus fines : nettes même caméra collée à la voiture (stand)

export class RaceView {
  constructor(scene, track) {
    const L = scene.L, u = L.u;
    this.scene = scene; this.track = track;
    this.fit = fitTrack(L.track, track.bounds, u);
    scene.inTrack = true; // tout ce qui suit est filmé par la caméra du circuit
    makeCarTexturesGT(scene, u * HI);
    // décor fixe (des dizaines de milliers de formes) cuit UNE fois en tuiles haute résolution : net quand la caméra zoome
    const B = L.track, G = geometry(B, this.fit, track, scene.cfg, u);
    this.bg = bake(scene, B, (tg) => {
      drawWorld(tg, G);
      // limites de secteur : ligne pointillée en travers de la piste et deux panneaux violets
      for (const f of [1 / 3, 2 / 3]) {
        const p = posAt(track, f), q = this.fit.map(p.x, p.y), W = this.fit.width * widthAt(track, f) / 2;
        for (let d = -W; d < W; d += 6 * u) { const a = d, b = Math.min(W, d + 3 * u); tg.lineStyle(1.6 * u, 0xffffff, 0.55).lineBetween(q.x + p.nx * a, q.y + p.ny * a, q.x + p.nx * b, q.y + p.ny * b); }
        for (const sd of [-1, 1]) { const o = sd * (W + 5 * u); tg.fillStyle(0x1d2230, 1).fillRect(q.x + p.nx * o - 3 * u, q.y + p.ny * o - 3 * u, 6 * u, 6 * u); tg.fillStyle(0x8c4fe0, 1).fillRect(q.x + p.nx * o - 2 * u, q.y + p.ny * o - 2 * u, 4 * u, 4 * u); }
      }
    }, G.labels);
    this.fx = scene.add.graphics().setDepth(4);   // traînées, boucliers, halos
    // la nuit tombe pendant la course : voile bleu nuit au-dessus des voitures, lumières (additives) par-dessus le voile
    this.night = scene.add.rectangle(B.x - B.w, B.y - B.h, B.w * 3, B.h * 3, 0x0a1130, 1).setOrigin(0).setDepth(6.5).setAlpha(0);
    this.nightK = 0;
    this.glow = scene.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD); // phares et feux arrière (lumière additive)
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
    this.carLen = Math.max(11 * u, Math.min(30 * u, this.ppm * scene.cfg.MIN_GAP * 1.05));
    this.line = racingLine(track);
    this.sprites = [];
    // postes de commissaires (un par secteur), à l'extérieur de la piste
    const fit = this.fit, cx0 = track.pts.reduce((a, p) => a + p[0], 0) / track.n, cy0 = track.pts.reduce((a, p) => a + p[1], 0) / track.n;
    this.posts = [0.13, 0.3, 0.46, 0.62, 0.78, 0.92].map((f) => {
      const p = posAt(track, f), side = (p.x - cx0) * p.nx + (p.y - cy0) * p.ny > 0 ? 1 : -1, q = fit.map(p.x, p.y), o = side * fit.width * widthAt(track, f) * 0.95;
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
    // pluie : voile gris-bleu et gouttes, dessinés à l'écran (au-dessus du circuit, sous l'interface)
    this.rainVeil = scene.add.rectangle(B.x, B.y, B.w, B.h, 0x2a3445, 1).setOrigin(0).setDepth(1).setAlpha(0);
    this.rainG = scene.add.graphics().setDepth(1); this.drops = [];
  }

  /** Crée les sprites pour une course (6 voitures). */
  setRace(r) {
    const s = this.scene, u = s.L.u;
    for (const sp of this.sprites) { sp.car.destroy(); sp.shadow.destroy(); sp.tag?.destroy(); }
    this.race = r; this.lastT = r.t;
    const scale = this.carLen / carTexHeight(u * HI);
    s.inTrack = true;
    this.sprites = r.cars.map((c) => {
      const key = s.textures.exists(`car${c.team}_${c.slot}`) ? `car${c.team}_${c.slot}` : `car${c.team}`;
      const shadow = s.add.image(0, 0, key).setTint(0x000000).setTintMode(Phaser.TintModes.FILL).setAlpha(0.22).setScale(scale * 1.05).setDepth(5);
      const car = s.add.image(0, 0, key).setScale(scale).setDepth(6);
      const rival = c.id === s.rivalId;
      const tag = c.team === PLAYER || rival ? text(s, 0, 0, rival ? 'Rival' : c.slot ? 'B' : 'A', rival ? 10 : 12, '#ffffff', [0.5, 0.5]).setResolution(HI).setDepth(8) : null;
      if (tag) tag.rival = rival;
      // trajectoire propre à chaque pilote : plus ou moins à la corde, et un léger écart qui varie
      const line = { k: 0.6 + Math.random() * 0.35, ph: Math.random() * 6.3, sp: 0.1 + Math.random() * 0.12, amp: 0.012 + Math.random() * 0.02 };
      return { car, shadow, tag, x: 0, y: 0, angle: 0, lag: 0, prevS: c.s, vl: 0, dodgeUntil: 0, line, pb: c.pit ? 1 : 0 }; // déjà au stand (écran reconstruit) : dans la voie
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
      if (sp.pb < 0.001 && !c.out) off = Math.max(-0.36, Math.min(0.36, off)); // toujours sur l'asphalte (jamais sur les vibreurs ni dans l'herbe)
      off *= this.fit.width * widthAt(this.track, f); // piste plus ou moins large selon l'endroit
      return { x: q.x + p.nx * off, y: q.y + p.ny * off };
    };
    const a = at(m), b = at(m + 4), c0 = at(m - 2); // cap calculé sur 6 m : pas d'à-coups
    return { x: a.x, y: a.y, angle: Math.atan2(b.y - c0.y, b.x - c0.x) };
  }
  /** Phares (2 faisceaux en couches + point brillant) et feux arrière (rampe, halo, reflet rouge au sol la nuit, plus fort au freinage). */
  carLights(c, sp, p, dx, dy) {
    const g = this.glow, L = this.carLen, nt = this.nightK, nx = -dy, ny = dx, lamp = nt; // de jour : seulement le point des phares, faisceaux et halos à la nuit tombée
    for (const sd of [-1, 1]) {
      const hx = p.x + dx * L * 0.47 + nx * L * 0.25 * sd, hy = p.y + dy * L * 0.47 + ny * L * 0.25 * sd;
      if (lamp > 0.02) for (const [far, wd, a] of [[L * (1.7 + 1.8 * nt), L * 0.62, 0.04], [L * (1.1 + 1.1 * nt), L * 0.34, 0.06]]) {
        const cx = hx + dx * far + nx * L * 0.12 * sd, cy = hy + dy * far + ny * L * 0.12 * sd;
        g.fillStyle(0xfff1c8, a * lamp).fillTriangle(hx, hy, cx - nx * wd, cy - ny * wd, cx + nx * wd, cy + ny * wd);
      }
      if (lamp > 0.02) g.fillStyle(0xfff6e0, 0.14 * lamp).fillCircle(hx, hy, L * 0.2);
      g.fillStyle(0xffffff, 0.3 + 0.4 * lamp).fillCircle(hx, hy, L * 0.045);
    }
    const tk = Math.min(1, 0.22 + 0.4 * nt + 0.8 * (c.finished ? 0 : sp.brake || 0)), bx = p.x - dx * L * 0.47, by = p.y - dy * L * 0.47;
    if (nt > 0.15) { const len = L * (0.7 + 0.6 * tk), wd = L * 0.4; g.fillStyle(0xff2a1a, 0.07 * tk * nt).fillTriangle(bx + nx * L * 0.3, by + ny * L * 0.3, bx - nx * L * 0.3, by - ny * L * 0.3, bx - dx * len, by - dy * len); g.fillStyle(0xff2a1a, 0.05 * tk * nt).fillEllipse(bx - dx * len * 0.4, by - dy * len * 0.4, wd * 2, wd * 2); }
    g.fillStyle(0xff2a1a, 0.1 * tk).fillCircle(bx, by, L * (0.2 + 0.2 * tk));
    for (const sd of [-1, 1]) {
      const tx = bx + nx * L * 0.27 * sd, ty = by + ny * L * 0.27 * sd;
      g.fillStyle(0xff2a1a, 0.22 * tk).fillCircle(tx, ty, L * 0.13);
      g.fillStyle(0xff5a3c, 0.7 * tk).fillCircle(tx, ty, L * 0.05);
    }
  }
  /** Conduite : la voiture suit sa trajectoire de course de près (jamais hors piste), le cap tourne avec la
   *  courbe sans retard, et une légère dérive visuelle seulement (l'arrière glisse un peu en courbe rapide). */
  steer(c, sp, dt) {
    const r = this.race, p = this.carPos(c); sp._p = p;
    const W = (a) => Math.atan2(Math.sin(a), Math.cos(a)), far = Math.hypot(p.x - (sp.px ?? 1e9), p.y - (sp.py ?? 1e9));
    if (sp.px === undefined || far > this.carLen * 4 || c.pit || dt <= 0 || dt > 0.2) {
      if (sp.px === undefined || far > this.carLen * 4 || c.pit) { sp.px = p.x; sp.py = p.y; sp.hd = p.angle; }
      sp.yaw = 0; return;
    }
    const k = 1 - Math.exp(-dt * 14); sp.px += (p.x - sp.px) * k; sp.py += (p.y - sp.py) * k;
    const ex = sp.px - p.x, ey = sp.py - p.y, d = Math.hypot(ex, ey), lim = this.carLen * 0.2; // jamais à plus de 20 % d'une longueur de sa trajectoire
    if (d > lim) { sp.px = p.x + (ex / d) * lim; sp.py = p.y + (ey / d) * lim; }
    const prev = sp.hd; sp.hd = W(sp.hd + W(p.angle - sp.hd) * (1 - Math.exp(-dt * 12)));
    sp.yaw = (sp.yaw || 0) + (W(sp.hd - prev) / dt - (sp.yaw || 0)) * Math.min(1, dt * 5);
  }
  /** Deux voitures ne se dessinent jamais l'une sur l'autre : on les écarte sur le côté (ou l'une derrière l'autre si c'est plus court). */
  separate(r) {
    const L = this.carLen, LO = L * 0.94, LA = L * 0.5;
    const live = r.cars.filter((c) => !c.out && !c.pit && (this.sprites[c.id].pb || 0) < 0.05 && this.sprites[c.id].px !== undefined).map((c) => this.sprites[c.id]);
    for (let it = 0; it < 3; it++) for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const A = live[i], B = live[j], rx = B.px - A.px, ry = B.py - A.py;
      if (rx * rx + ry * ry > L * L * 1.2) continue;
      const ca = Math.cos(A.hd), sa = Math.sin(A.hd), dl = rx * ca + ry * sa, dw = -rx * sa + ry * ca;
      const eL = LO - Math.abs(dl), eW = LA - Math.abs(dw);
      if (eL <= 0 || eW <= 0) continue;
      if (Math.abs(dw) > LA * 0.4) { // déjà côte à côte : on s'écarte un peu sur le côté
        const k = (eW / 2) * (dw >= 0 ? 1 : -1); A.px += sa * k; A.py -= ca * k; B.px -= sa * k; B.py += ca * k;
      } else { const k = (eL / 2) * (dl >= 0 ? 1 : -1); A.px -= ca * k; A.py -= sa * k; B.px += ca * k; B.py += sa * k; }
    }
    for (const sp of live) { const p = sp._p; if (!p) continue; const ex = sp.px - p.x, ey = sp.py - p.y, dd = Math.hypot(ex, ey), lim = L * 0.6; if (dd > lim) { sp.px = p.x + (ex / dd) * lim; sp.py = p.y + (ey / dd) * lim; } }
  }
  lineAt(f) { const n = this.line.length, x = f * n, i = Math.floor(x) % n, k = x - Math.floor(x); return this.line[i] * (1 - k) + this.line[(i + 1) % n] * k; }

  update(time) {
    const r = this.race; if (!r) return;
    const u = this.scene.L.u, juice = this.scene.juice, dt = Math.max(0, r.t - this.lastT);
    this.lastT = r.t;
    this.fx.clear(); this.tagG.clear(); this.glow.clear();
    { // avancement de la course → coucher de soleil puis nuit (2e moitié)
      let lead = 0; for (const c of r.cars) lead = Math.max(lead, c.s);
      const x = Math.min(1, Math.max(0, (lead / (r.cfg.LAP * r.cfg.LAPS) - 0.3) / 0.5));
      this.nightK = x * x * (3 - 2 * x); this.night.setAlpha(0.58 * this.nightK);
    }
    this.drawMarshals(time);
    this.drawRain(dt);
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
    for (const c of r.cars) this.steer(c, this.sprites[c.id], dt);
    this.separate(r);
    for (const c of r.cars) {
      const sp = this.sprites[c.id], p = sp._p;
      // dérive : en courbe rapide l'arrière décroche un peu, davantage sur pneus usés
      const wear = 1 + Math.max(0, 0.5 - c.tread) * 2;
      sp.slip = Math.max(-0.05 * wear, Math.min(0.05 * wear, sp.yaw * (c.v / 33) * 0.03 * wear));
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
      if (!c.out) this.carLights(c, sp, p, dx, dy);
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
        if (Math.random() < 0.5) for (const sd of [-1, 1]) juice.flame(back.x - dy * this.carLen * 0.18 * sd, back.y + dx * this.carLen * 0.18 * sd, -dx, -dy); // petites flammes d'échappement
      }
      if (r.t < c.defendUntil && !c.finished) { // bouclier derrière la voiture : bloque celui qui suit
        const a = p.angle + Math.PI, rad = this.carLen * 0.85;
        this.fx.lineStyle(1.5 * u, 0x5ac8fa, 0.55).beginPath().arc(p.x, p.y, rad, a - 0.7, a + 0.7).strokePath();
      }
      if (c.pit?.phase === 'stop') this.drawCrew(c, p, dx, dy, time);
      if (c.out && Math.random() < 0.3) juice.puff(p.x, p.y);
      if (c.puncture && !c.pit && Math.random() < 0.35) juice.puff(back.x, back.y); // pneu crevé : fumée et étincelles
      if (c.wing && !c.pit && !c.out) { // aileron cassé : un morceau de carbone pend sur le côté du nez, quelques étincelles
        const L = this.carLen, nx = -dy, ny = dx, fx0 = p.x + dx * L * 0.5 + nx * L * 0.16, fy0 = p.y + dy * L * 0.5 + ny * L * 0.16;
        const flap = Math.sin(time / 70 + c.id) * 0.12;
        this.tagG.lineStyle(L * 0.07, 0x1c1c1e, 1).lineBetween(fx0, fy0, fx0 - dx * L * (0.28 + flap * 0.3) + nx * L * (0.14 + flap), fy0 - dy * L * (0.28 + flap * 0.3) + ny * L * (0.14 + flap));
        if (c.v > 12 && Math.random() < 0.12) juice.flame(fx0, fy0, -dx, -dy);
      }
      if ((r.wet || 0) > 0.2 && !c.pit && c.v > 15 && Math.random() < 0.45 * r.wet) juice.puff(back.x, back.y, -dx * 0.6, -dy * 0.6); // gerbe d'eau derrière la voiture
      // gros freinage : petite fumée de pneus
      const dv = dt > 0 ? (c.v - (sp.vPrev ?? c.v)) / dt : 0; sp.vPrev = c.v;
      sp.brake = (sp.brake || 0) + ((dv < -4 && !c.out ? 1 : 0) - (sp.brake || 0)) * Math.min(1, dt * 12);
      if (dv < -24 && !c.pit && (!c.ahead || c.ahead.s - c.s > r.cfg.MIN_GAP + 3) && Math.random() < 0.15) for (const sd of [-1, 1]) juice.puff(back.x - dy * this.carLen * 0.2 * sd, back.y + dx * this.carLen * 0.2 * sd, -dx, -dy); // fumée des deux pneus arrière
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

  /** Équipe au stand : 4 mécaniciens aux roues (pistolet, tuyau d'air vers le garage, pneu neuf posé à côté),
   *  cric avant et arrière, homme à la sucette devant. Côté garage = +normale (la voie des stands est à droite). */
  drawCrew(c, p, dx, dy, time) {
    const g = this.fx, L = this.carLen, u = this.scene.L.u, nx = -dy, ny = dx, team = TEAMS[c.team], k = L / 46;
    const pt = (f, s) => ({ x: p.x + dx * f * L + nx * s * L, y: p.y + dy * f * L + ny * s * L });
    const person = (q, ang, gun) => { // vu de dessus : ombre, épaules (combinaison), casque
      g.fillStyle(0x000000, 0.35).fillEllipse(q.x + 1.2 * k * 4, q.y + 1 * k * 4, 7 * k, 5 * k);
      g.fillStyle(team.dark, 1).fillEllipse(q.x, q.y, 6.4 * k, 4.4 * k);
      g.fillStyle(team.color, 1).fillEllipse(q.x, q.y, 4.6 * k, 3 * k);
      g.fillStyle(0xf2f2f2, 1).fillCircle(q.x, q.y, 1.6 * k);
      g.fillStyle(0x1c1c1e, 1).fillCircle(q.x + Math.cos(ang) * 0.7 * k, q.y + Math.sin(ang) * 0.7 * k, 0.8 * k); // visière
      if (gun) { g.lineStyle(1.1 * k, 0xffd23f, 1).lineBetween(q.x, q.y, gun.x, gun.y); g.fillStyle(0x1c1c1e, 1).fillCircle(gun.x, gun.y, 1 * k); }
    };
    const busy = Math.sin(time / 70) * 0.6 * k;
    for (const [f, s] of [[0.3, 1], [0.3, -1], [-0.25, 1], [-0.25, -1]]) {
      const wheel = pt(f, s * 0.22), man = pt(f, s * 0.42), tyre = pt(f + 0.18, s * 0.5), hoseTo = pt(f - 0.1, 1.6);
      // pneu neuf posé à côté (liseré de la couleur du mélange)
      g.fillStyle(0x0d0e10, 1).fillCircle(tyre.x, tyre.y, 3.2 * k);
      g.lineStyle(1 * k, (TIRES[c.pit.compound]?.color ?? 0xffcc00), 1).strokeCircle(tyre.x, tyre.y, 2.1 * k);
      // tuyau d'air (courbe vers le garage)
      g.lineStyle(0.9 * k, s > 0 ? 0xff3b30 : 0xffd23f, 0.9).beginPath().moveTo(man.x, man.y);
      for (let t = 0.2; t <= 1.001; t += 0.2) { const mx = man.x + (hoseTo.x - man.x) * t + nx * Math.sin(t * Math.PI) * 4 * k * -s, my = man.y + (hoseTo.y - man.y) * t + ny * Math.sin(t * Math.PI) * 4 * k * -s; g.lineTo(mx, my); }
      g.strokePath();
      person({ x: man.x + dx * busy, y: man.y + dy * busy }, Math.atan2(wheel.y - man.y, wheel.x - man.x), wheel);
    }
    // cric avant et arrière (barre jaune), hommes au cric
    for (const f of [0.66, -0.64]) { const a = pt(f, -0.12), b = pt(f, 0.12), m = pt(f + Math.sign(f) * 0.1, 0); g.lineStyle(1.6 * k, 0xffd23f, 1).lineBetween(a.x, a.y, b.x, b.y); person(m, Math.atan2(p.y - m.y, p.x - m.x), null); }
    // homme à la sucette : panneau rond rouge au bout d'une perche, devant la voiture
    const lp = pt(0.95, -0.35), sign = pt(0.78, 0.02);
    g.lineStyle(0.8 * k, 0xd9d9d9, 1).lineBetween(lp.x, lp.y, sign.x, sign.y);
    g.fillStyle(0xff3b30, 1).fillCircle(sign.x, sign.y, 2.6 * k); g.lineStyle(0.6 * k, 0xffffff, 1).strokeCircle(sign.x, sign.y, 2.6 * k);
    person(lp, Math.atan2(sign.y - lp.y, sign.x - lp.x), null);
    void u;
  }

  /** Commissaires : drapeau jaune agité près d'un incident ou sous voiture de sécurité, vert juste après. */
  /** Averse : gouttes obliques qui tombent dans le cadre du circuit (écran), voile qui assombrit la piste. */
  drawRain(dt) {
    const w = this.race.wet || 0, B = this.scene.L.track, u = this.scene.L.u, g = this.rainG;
    this.rainVeil.setAlpha(0.22 * w); g.clear();
    if (w <= 0) return;
    const want = Math.round(140 * w * (B.w * B.h) / (400 * 700 * u * u));
    while (this.drops.length < Math.min(260, want)) this.drops.push({ x: B.x + Math.random() * B.w, y: B.y + Math.random() * B.h, v: 0.8 + Math.random() * 0.5 });
    for (const d of this.drops) {
      d.y += 900 * u * d.v * dt; d.x += 180 * u * d.v * dt;
      if (d.y > B.y + B.h || d.x > B.x + B.w) { d.y = B.y - Math.random() * 40 * u; d.x = B.x + Math.random() * B.w * 1.1 - B.w * 0.1; }
      if (d.x < B.x || d.y < B.y) continue;
      const l = 9 * u * d.v, x2 = Math.min(B.x + B.w, d.x + l * 0.2), y2 = Math.min(B.y + B.h, d.y + l);
      g.lineStyle(1 * u, 0xdce8f5, 0.35 * w).lineBetween(d.x, d.y, x2, y2);
    }
  }

  drawMarshals(time) {
    const r = this.race, g = this.flagG, u = this.scene.L.u, LAP = r.cfg.LAP;
    g.clear();
    if (r.sc) this.greenUntil = r.t + 3;
    if (r.yellow) { // drapeaux jaunes : bords du secteur soulignés en jaune clignotant
      this.greenUntil = r.t + 3;
      const sec = r.yellow.sec, al = 0.65 + 0.3 * Math.sin(time / 120), tr = this.track;
      if (this.yellowSec !== sec) { // bords du secteur, calculés une fois
        this.yellowSec = sec; this.yellowEdges = [[], []];
        for (let k = 0; k <= 100; k++) {
          const f = (sec + k / 100) / 3, p = posAt(tr, f), q = this.fit.map(p.x, p.y), W = this.fit.width * widthAt(tr, f) / 2 + 1.5 * u;
          this.yellowEdges[0].push({ x: q.x + p.nx * W, y: q.y + p.ny * W }); this.yellowEdges[1].push({ x: q.x - p.nx * W, y: q.y - p.ny * W });
        }
      }
      for (const e of this.yellowEdges) g.lineStyle(2.6 * u, 0xffd23f, al).strokePoints(e, false);
    }
    const near = (m) => r.cars.some((c) => (c.out || c.puncture) && Math.abs(((c.s - m) % LAP + LAP * 1.5) % LAP - LAP / 2) < 70);
    for (const p of this.posts) {
      const col = r.sc || near(p.m) || (r.yellow && Math.floor(p.f * 3) === r.yellow.sec) ? 0xffd23f : r.t < (this.greenUntil || 0) ? 0x34c759 : null;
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
    if (len < 0.5 || !atk) return; // traînée seulement en attaque (sinon : réalisme, les feux suffisent)
    for (const sd of [-1, 1]) {
      let prev = null;
      for (let k = 0; k <= N; k++) {
        const q = this.carPos(c, (len * k) / N), nx = -Math.sin(q.angle), ny = Math.cos(q.angle), o = this.carLen * 0.3 * sd, a = 1 - k / N;
        const pt = { x: q.x + nx * o, y: q.y + ny * o };
        if (prev) this.fx.lineStyle(0.9 * u, 0xffd166, 0.35 * a).lineBetween(prev.x, prev.y, pt.x, pt.y);
        prev = pt;
      }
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
    this.sc.setVisible(true).setScale(this.carLen / carTexHeight(u * HI)).setPosition(a.x, a.y).setRotation(this.scHd + Math.PI / 2);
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
  return smooth(smooth(raw, 14).map((v) => Math.max(-0.24, Math.min(0.24, v * 2.2))), 10); // lissée deux fois : la voiture traverse la piste en douceur (pas de zigzag dans les chicanes)
}
