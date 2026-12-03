// Chef d'orchestre : enchaîne accueil → course → résultats → garage → … → bilan.
// Les règles sont dans src/core ; ici on affiche, on écoute les touches et on joue les sons.
import { CONFIG } from '../core/config.js';
import { buildTrack } from '../core/track.js';
import { createRace, step, order, PLAYER } from '../core/race.js';
import { createSeason, endRace, buyUpgrade, seasonOver, championshipRank } from '../core/season.js';
import { makeRng } from '../core/rng.js';
import { computeLayout } from './layout.js';
import { RaceView } from './raceView.js';
import { RaceHud, carHint } from './raceHud.js';
import { Juice } from './effects.js';
import { CamDirector, CAMS } from './camera.js';
import { Layer, text, place } from './ui.js';
import { showSheet } from './sheet.js';
import { titleBlocks, pauseBlocks, resultBlocks, garageBlocks, endBlocks } from './screens.js';
import { TEAMS, UI } from './art.js';
import * as sfx from '../platform/audio.js';
import * as store from '../platform/storage.js';

const SUB = 1 / 60; // pas de simulation

export class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  create() {
    this.cfg = CONFIG;
    this.track = buildTrack();
    const saved = store.loadSeason();
    this.season = saved && saved.levels && !seasonOver({ ...saved, cfg: CONFIG }) ? { ...saved, cfg: CONFIG } : null;
    this.mode = 'title'; this.paused = false; this.acc = 0;
    this.newDemo();
    const kb = this.input.keyboard;
    kb.on('keydown-P', () => this.togglePause());
    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-M', () => sfx.setMuted(!sfx.isMuted()));
    kb.on('keydown-ENTER', () => this.primary?.());
    kb.on('keydown-SPACE', () => this.primary?.());
    this.input.on('pointerdown', () => sfx.unlockAudio());
    const away = () => { if (this.mode === 'race' && !this.paused && this.phase !== 'done') this.pause(); sfx.setEngine(0); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
    window.addEventListener('blur', away);
    kb.on('keydown-C', () => this.nextCamera());
    this.camMode = store.loadCamera();
    this.events.on('addedtoscene', (o) => { if (!this.hudCam) return; if (this.inTrack) this.hudCam.ignore(o); else this.cameras.main.ignore(o); });
    this.scale.on('resize', () => this.build(false));
    this.build(true);
  }

  // ---------- construction de l'écran ----------
  build(anim) {
    this.tweens.killAll();
    for (const o of this.children.getChildren().slice()) o.destroy();
    this.L = computeLayout(this.scale.width, this.scale.height);
    if (this.hudCam) this.cameras.remove(this.hudCam);
    this.hudCam = null;
    this.cameras.main.setRotation(0).setZoom(1);
    this.hudCam = this.cameras.add(0, 0, this.L.w, this.L.h);
    this.director = new CamDirector(this, this.mode === 'title' ? 'tv' : this.camMode);
    this.juice = new Juice(this);
    this.view = new RaceView(this, this.track);
    this.view.setRace(this.race);
    this.hudLayer = new Layer(); this.sheetLayer = new Layer(); this.toastObj = null;
    this.hud = this.mode === 'title' ? null : new RaceHud(this, this.hudLayer);
    this.drawCorners();
    this.sheet(anim);
  }

  /** Coins arrondis du cadre du circuit (la caméra filme un rectangle). */
  drawCorners() {
    const g = this.add.graphics().setDepth(9), b = this.L.track, r = 16 * this.L.u;
    g.fillStyle(UI.bg, 1);
    for (const [cx, cy, a] of [[b.x + r, b.y + r, Math.PI], [b.x + b.w - r, b.y + r, -Math.PI / 2], [b.x + b.w - r, b.y + b.h - r, 0], [b.x + r, b.y + b.h - r, Math.PI / 2]]) {
      const pts = [{ x: cx + Math.cos(a + Math.PI / 4) * r * Math.SQRT2, y: cy + Math.sin(a + Math.PI / 4) * r * Math.SQRT2 }];
      for (let k = 0; k <= 8; k++) { const t = a + (k / 8) * (Math.PI / 2); pts.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r }); }
      g.fillPoints(pts, true);
    }
  }

  nextCamera() {
    if (this.mode === 'title' || !this.director) return;
    const c = this.director.next(); this.camMode = c.id; store.saveCamera(c.id);
    this.hud?.flashCamera(c.name);
  }

  /** Affiche la feuille du mode en cours (ou aucune pendant la course). */
  sheet(anim = true) {
    this.sheetLayer.destroy(); this.primary = null;
    const L = this.sheetLayer, s = this.season;
    let blocks = null, dim = 0.28;
    if (this.mode === 'title') {
      dim = 0.08;
      blocks = titleBlocks(this, L, { season: s, best: store.loadBest(), titles: store.loadTitles(), onNew: () => this.newSeason(), onContinue: () => this.goGarageOrRace() });
    } else if (this.mode === 'race' && this.paused) blocks = pauseBlocks(this, L, { onResume: () => this.togglePause(), onQuit: () => this.toTitle() });
    else if (this.mode === 'results') blocks = resultBlocks(this, L, { season: s, res: this.res, race: this.race, onNext: () => (seasonOver(s) ? this.toEnd() : this.toGarage()) });
    else if (this.mode === 'garage') blocks = garageBlocks(this, L, { season: s, onBuy: (k) => this.buy(k), onRace: () => this.startRace() });
    else if (this.mode === 'end') blocks = endBlocks(this, L, { ...this.endInfo, season: s, onNew: () => this.newSeason(), onMenu: () => this.toTitle() });
    if (blocks) showSheet(this, L, blocks, { anim, dim });
  }

  // ---------- enchaînement ----------
  newDemo() { this.race = createRace(makeRng((Math.random() * 1e9) | 0), CONFIG, { raceIndex: 2, levels: { engine: 2, aero: 0, battery: 0, tank: 0 } }); this.phase = 'race'; }
  newSeason() { this.season = createSeason(CONFIG); store.saveSeason(this.season); this.startRace(); }
  goGarageOrRace() { if (this.season.raceIndex > 0) this.toGarage(); else this.startRace(); }
  toTitle() { this.mode = 'title'; this.paused = false; sfx.setEngine(0); this.newDemo(); this.build(true); }
  toGarage() { this.mode = 'garage'; sfx.setEngine(0); this.build(true); }

  startRace() {
    sfx.unlockAudio();
    const s = this.season;
    this.race = createRace(makeRng((Math.random() * 1e9) | 0), CONFIG, { raceIndex: s.raceIndex, levels: s.levels });
    this.mode = 'race'; this.phase = 'lights'; this.lightT = 0; this.lightN = 0; this.paused = false; this.acc = 0;
    this.tuto = !store.tutoSeen() && s.raceIndex === 0 ? { queue: [], seen: {} } : null;
    this.build(false);
  }

  toEnd() {
    const s = this.season, rank = championshipRank(s), pts = s.points[PLAYER], best = store.loadBest();
    const newBest = store.saveBest(pts);
    if (rank === 1) store.addTitle();
    store.clearSeason();
    this.endInfo = { rank, best, newBest, titles: store.loadTitles() };
    this.mode = 'end';
    sfx.fanfare(rank === 1);
    this.build(true);
    if (rank === 1) { const L = this.L; for (let i = 0; i < 4; i++) this.time.delayedCall(i * 250, () => this.juice.confetti(L.w * (0.2 + 0.2 * i), L.h * 0.3, [TEAMS[0].color, 0xffffff, 0xffcc00], 30)); }
  }

  buy(key) {
    if (buyUpgrade(this.season, key)) { sfx.coinSound(); store.saveSeason(this.season); this.sheet(false); }
  }

  togglePause() {
    if (this.mode !== 'race' || this.phase === 'done') return;
    this.paused = !this.paused;
    if (this.paused) sfx.setEngine(0);
    this.sheet(true);
  }
  pause() { if (!this.paused) this.togglePause(); }

  // ---------- ordres du joueur ----------
  playerOrder(slot, kind) {
    sfx.unlockAudio();
    const r = this.race, c = r.cars.find((x) => x.team === PLAYER && x.slot === slot);
    if (this.mode !== 'race' || this.paused || this.phase !== 'race') return;
    if (order(r, c.id, kind)) {
      const p = this.view.sprites[c.id];
      if (kind === 'attack') { sfx.attackSound(); this.director.punch = 0.06; this.juice.trauma = Math.min(1, this.juice.trauma + 0.08); this.juice.pop(p.x, p.y - 20 * this.L.u, 'Attaque', '#d95a00', 17, 250); }
      else { sfx.defendSound(); this.juice.pop(p.x, p.y - 20 * this.L.u, 'Défense', '#1d8aa8', 17, 250); }
      this.tutoAfterOrder();
    } else {
      sfx.denySound();
      if (!c.finished && r.energy[PLAYER] < (kind === 'attack' ? CONFIG.ATTACK_COST : CONFIG.DEFEND_COST)) this.hud?.denyEnergy();
    }
  }

  // ---------- conseils de la première course ----------
  tip(key, str) {
    if (!this.tuto || this.tuto.seen[key]) return;
    this.tuto.seen[key] = true; this.tuto.queue.push(str);
    if (!this.toastObj) this.nextToast();
  }
  nextToast() {
    const str = this.tuto?.queue.shift();
    if (!str) { this.toastObj = null; return; }
    const L = this.L, u = L.u, box = L.track;
    const t = text(this, box.x + box.w / 2, box.y + box.h - 16 * u, str, 15, '#fff', [0.5, 1]).setDepth(31).setWordWrapWidth(box.w - 56 * u).setAlign('center');
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(UI.ink, 0.88).fillRoundedRect(t.x - t.width / 2 - 14 * u, t.y - t.height - 10 * u, t.width + 28 * u, t.height + 20 * u, 14 * u);
    this.toastObj = { t, g };
    for (const o of [t, g]) { o.alpha = 0; this.tweens.add({ targets: o, alpha: 1, duration: 200 }); }
    this.time.delayedCall(3600, () => {
      this.tweens.add({ targets: [t, g], alpha: 0, duration: 250, onComplete: () => { t.destroy(); g.destroy(); this.nextToast(); } });
    });
  }
  tutoAfterOrder() {
    if (this.race.energy[PLAYER] < CONFIG.ATTACK_COST) this.tip('energy', 'L’énergie est partagée par A et B : elle revient doucement, choisis bien.');
  }
  tutoWatch() {
    const r = this.race;
    for (const c of r.cars.filter((x) => x.team === PLAYER)) {
      const h = carHint(r, c);
      if (h.suggest === 'attack') this.tip('contact', `${c.slot ? 'B' : 'A'} est collée à un rival : touche Attaque pour doubler.`);
      if (h.suggest === 'defend') this.tip('attacked', `Un rival attaque ${c.slot ? 'B' : 'A'} : Défense bloque le dépassement.`);
    }
  }

  // ---------- boucle ----------
  update(time, delta) {
    const realDt = Math.min(0.05, delta / 1000), r = this.race;
    if (!this.paused) {
      if (this.mode === 'race' && this.phase === 'lights') this.startLights(realDt);
      else {
        this.acc += realDt * this.juice.timeScale(time);
        while (this.acc >= SUB) { this.acc -= SUB; this.tick(SUB); }
      }
    }
    this.view.update(time);
    if (r) this.director.update(realDt, this.view, r, this.juice.shake, this.mode === 'title');
    if (this.hud && r) this.hud.update(time);
    this.juice.update(this.paused ? 0 : realDt);
    if (this.mode === 'race' && !this.paused && this.phase !== 'lights') {
      const v = r.cars.filter((c) => c.team === PLAYER).reduce((a, c) => a + c.v, 0) / 2;
      sfx.setEngine(Math.min(1, v / 40) * (this.phase === 'done' ? 0 : 1));
    }
  }

  startLights(dt) {
    this.lightT += dt;
    const n = Math.min(3, Math.floor(this.lightT / 0.7) + 1);
    if (n !== this.lightN && this.lightT < 2.1) { this.lightN = n; sfx.lightBeep(); }
    if (this.lightT >= 2.1 + 0.5) {
      this.phase = 'race'; sfx.goBeep(); this.view.drawLights(3, true);
      this.time.delayedCall(700, () => this.view.drawLights(-1));
      this.tip('go', 'Tes voitures A et B roulent seules. Toi, tu donnes les ordres.');
    } else this.view.drawLights(n, false);
  }

  tick(dt) {
    const r = this.race;
    if (this.mode === 'title' && r.over) { this.newDemo(); this.view.setRace(this.race); return; }
    if (r.over) { for (const c of r.cars) { c.v *= 0.985; c.s += c.v * dt; } return; } // roue libre après l'arrivée
    const evs = step(r, dt);
    if (this.mode === 'title') { if (r.over) this.newDemo(), this.view.setRace(this.race); return; }
    if (this.mode !== 'race') return;
    if (this.tuto) this.tutoWatch();
    for (const e of evs) this.onEvent(e);
  }

  onEvent(e) {
    const r = this.race, u = this.L.u, sp = (id) => this.view.sprites[id];
    if (e.type === 'pass') {
      const b = r.cars[e.car], f = r.cars[e.over];
      if (b.team !== PLAYER || f.team !== PLAYER) this.view.dodge(f.id);
      if (b.team === PLAYER && f.team !== PLAYER) {
        sfx.passSound();
        this.juice.feedback('small', sp(b.id).x, sp(b.id).y, [TEAMS[PLAYER].color, 0xffffff, 0xffcc00]);
        this.juice.pop(sp(b.id).x, sp(b.id).y - 22 * u, '+1', UI.greenCss, 24);
      } else if (f.team === PLAYER && b.team !== PLAYER) {
        sfx.lostSound();
        this.view.dodge(f.id);
        this.juice.trauma = Math.min(1, this.juice.trauma + 0.1);
        this.juice.pop(sp(f.id).x, sp(f.id).y - 22 * u, '-1', UI.redCss, 24);
      }
    } else if (e.type === 'finish') {
      const c = r.cars[e.car];
      if (c.team === PLAYER) {
        this.juice.feedback(e.place <= 2 ? 'medium' : 'small', sp(c.id).x, sp(c.id).y, [0x1c1c1e, 0xffffff, TEAMS[PLAYER].color]);
        this.juice.pop(sp(c.id).x, sp(c.id).y - 24 * u, place(e.place), TEAMS[PLAYER].css, 26, 700);
        sfx.coinSound();
      }
    } else if (e.type === 'over') {
      this.phase = 'done';
      sfx.setEngine(0);
      this.res = endRace(this.season, r);
      store.saveSeason(this.season);
      if (this.tuto) store.setTutoSeen();
      this.time.delayedCall(1100, () => { sfx.fanfare(this.res.pts[PLAYER] >= 10); this.mode = 'results'; this.sheet(true); });
    }
  }
}
