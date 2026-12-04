// La course : circuit filmé, tableau de bord, panneau du stand, pause. À l'arrivée → écran Podium.
import { createRace, step, order, PLAYER, ORDER_COST, setLaunch, yellowAt } from '../core/race.js';
import { pickRadio, answerRadio } from '../core/radio.js';
import { buildTrack, speedProfile, trackForRace } from '../core/track.js';
import { endRace, raceSetup, DRIVERS } from '../core/season.js';
import { applyEvent, eventById } from '../core/events.js';
import { rivalBeaten, RIVAL_PAY } from '../core/rivalry.js';
import { raceMedals } from '../core/medals.js';
import { comment } from '../core/commentary.js';
import { makeRng } from '../core/rng.js';
import { G, saveGame } from '../game/state.js';
import { RaceHud, carHint } from '../scenes/raceHud.js';
import { PitPanel } from '../scenes/pitPanel.js';
import { CAMS } from '../scenes/camera.js';
import { Layer, text, place, fr, italic, card, button } from '../scenes/ui.js';
import { showSheet, header, buttons } from '../scenes/sheet.js';
import { routeCameras, buildStage, onResize } from '../scenes/stage.js';
import { TEAMS, UI } from '../scenes/art.js';
import * as sfx from '../platform/audio.js';
import * as store from '../platform/storage.js';

const SUB = 1 / 60; // pas de simulation

export class RaceScene extends Phaser.Scene {
  constructor() { super('race'); }

  create() {
    this.cfg = G.cfg;
    this.track = buildTrack(trackForRace(G.season.raceIndex, G.season.year));
    this.profile = speedProfile(this.track);
    routeCameras(this);
    const s = G.season;
    this.raceNo = s.raceIndex + 1;
    this.race = G.race = createRace(makeRng(G.mode === 'daily' ? G.seed : (Math.random() * 1e9) | 0), this.cfg, { ...raceSetup(s), grid: G.grid }); G.grid = null; // grille des qualifs (sinon au hasard)
    this.race.profile = this.profile;
    applyEvent(this.race, s.event);
    this.rivalId = s.rival?.id ?? null; this.attacks = 0;
    this.grid = Object.fromEntries([...this.race.cars].sort((a, b) => b.s - a.s).map((c, i) => [c.id, i + 1]));
    this.speed = G.speed || 1; // x2 gardé d'une course à l'autre (pas sauvegardé)
    this.phase = 'lights'; this.lightT = 0; this.lightN = 0; this.paused = false; this.acc = 0;
    // départ : tes voitures attendent ton signal (toucher l'écran quand les feux s'éteignent)
    setLaunch(this.race, PLAYER, Infinity); this.launchDone = false; this.jumped = false; this.lightHold = 0.4 + Math.random() * 1.1;
    this.pitSlot = null; this.pitPanel = null;
    this.radio = null; this.radioAsked = []; this.radioNext = 30 + Math.random() * 12; // radio d'équipe : 1re question vers 30-40 s
    this.camMode = store.loadCamera();
    this.tuto = !store.tutoSeen() && s.raceIndex === 0 && s.year === 1 ? { queue: [], seen: {} } : null;
    const kb = this.input.keyboard;
    kb.on('keydown-P', () => this.togglePause());
    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-M', () => sfx.setMuted(!sfx.isMuted()));
    kb.on('keydown-C', () => this.nextCamera());
    kb.on('keydown-F', () => this.toggleSpeed());
    kb.on('keydown-ENTER', () => this.primary?.());
    this.input.on('pointerdown', (p, over) => { sfx.unlockAudio(); if (!over?.length) this.launchTap(); }); // un bouton touché n'est pas un départ
    kb.on('keydown-SPACE', () => this.launchTap());
    const away = () => { if (window.__noAutoPause) return; if (!this.paused && this.phase !== 'done') this.pause(); sfx.setEngine(0); };
    const vis = () => { if (document.hidden) away(); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('blur', away);
    this.events.once('shutdown', () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('blur', away); sfx.setEngine(0); });
    onResize(this, () => this.build());
    this.build();
  }

  build() {
    buildStage(this, this.race, this.camMode);
    this.hudLayer = new Layer(); this.sheetLayer = new Layer(); this.toastObj = null;
    this.hud = new RaceHud(this, this.hudLayer);
    this.pitPanel = null;
    if (this.pitSlot !== null) this.openPit(this.pitSlot, this.pitAuto);
    if (this.paused) this.showPause(false);
    if (this.phase === 'lights') this.view.drawLights(this.lightN, false);
    if (this.radio) this.drawRadio();
    const ev = eventById(this.race.event);
    if (ev && this.phase === 'lights') this.hud.flashCamera(ev.name, 4500);
  }

  toggleSpeed() { this.speed = G.speed = this.speed > 1 ? 1 : 2; this.hud.flashCamera(this.speed > 1 ? 'Vitesse x2' : 'Vitesse normale'); }
  nextCamera() {
    const i = CAMS.findIndex((c) => c.id === this.director.mode), c = CAMS[(i + 1) % CAMS.length];
    this.director.mode = this.camMode = c.id; store.saveCamera(c.id);
    this.hud.flashCamera(c.name);
  }

  // ---------- pause ----------
  showPause(anim = true) {
    this.sheetLayer.destroy(); this.primary = null;
    if (!this.paused) return;
    showSheet(this, this.sheetLayer, [
      header(this, this.sheetLayer, null, 'Pause', 'La course attend.'),
      buttons(this, this.sheetLayer, [{ label: 'Reprendre', onTap: () => this.togglePause() }, { label: 'Abandonner la course', onTap: () => this.quit(), color: UI.red }]),
    ], { anim });
  }
  togglePause() {
    if (this.phase === 'done' && !this.paused) return;
    this.paused = !this.paused;
    if (this.paused) sfx.setEngine(0);
    this.showPause(true);
  }
  pause() { if (!this.paused) this.togglePause(); }
  quit() { sfx.setEngine(0); this.scene.start('title'); }

  // ---------- stand ----------
  openPit(slot, auto = false) {
    sfx.unlockAudio();
    if (this.phase !== 'race') return; // pas de stand pendant les feux
    const c = this.race.cars.find((x) => x.team === PLAYER && x.slot === slot);
    if (!c || c.out || c.finished) { sfx.denySound(); return; }
    this.pitPanel?.destroy();
    this.pitSlot = slot; this.pitAuto = auto;
    this.pitPanel = new PitPanel(this, slot, auto);
    this.hud.setCardsVisible(false, auto ? slot : null);
    if (!auto) this.tip('pit', 'Choisis la gomme, puis « Rentrer au stand » : la voiture s’arrête au prochain passage.');
  }
  closePit() {
    this.pitPanel?.destroy(); this.pitPanel = null; this.pitSlot = null;
    this.hud.setCardsVisible(true);
  }
  onPitRequest(c) { sfx.defendSound(); const p = this.view.sprites[c.id]; this.juice.pop(p.x, p.y - 20 * this.L.u, 'Stand', '#5e5ce6', 17, 300); }
  onPitCancel() { sfx.denySound(); }
  sfxTick() { sfx.lightBeep(); }

  // ---------- ordres ----------
  playerOrder(slot, kind) {
    sfx.unlockAudio();
    const r = this.race, c = r.cars.find((x) => x.team === PLAYER && x.slot === slot);
    if (this.paused || this.phase !== 'race') return;
    if (order(r, c.id, kind)) {
      const p = this.view.sprites[c.id], u = this.L.u;
      if (kind === 'attack') { this.attacks++; sfx.attackSound(); this.director.punch = 0.06; this.juice.trauma = Math.min(1, this.juice.trauma + 0.08); this.juice.pop(p.x, p.y - 20 * u, `Attaque +${fr(this.cfg.ATTACK_BONUS * 100, 0)} % · ${this.cfg.ATTACK_TIME} s`, '#d95a00', 17, 420);
        const ah = r.cars.filter((o) => o !== c && !o.out && !o.pit && !o.finished && o.s > c.s).sort((x, y) => x.s - y.s)[0]; // voiture juste devant
        if (ah && ah.s - c.s < 150) c.atkInfo = { until: c.attackUntil, ahead: ah.id, gap: (ah.s - c.s) / Math.max(5, c.v) }; } // pour dire ensuite ce que l'attaque a rapporté
      else if (kind === 'defend') { sfx.defendSound(); this.juice.pop(p.x, p.y - 20 * u, `Défense · bloque ${this.cfg.DEFEND_TIME} s`, '#1d8aa8', 17, 420); }
      else { sfx.coinSound(); this.juice.pop(p.x, p.y - 20 * u, `Éco · recharge ${this.cfg.ECO_TIME} s`, '#1f8a3c', 17, 420); }
      if (r.energy[PLAYER] < this.cfg.ATTACK_COST) this.tip('energy', 'L’énergie est partagée par A et B. « Éco » la recharge et refroidit le moteur.');
      if (c.heat >= this.cfg.HEAT_WARN) this.tip('heat', 'Moteur trop chaud ! Encore des attaques et il peut casser. Passe en Éco.');
    } else {
      sfx.denySound();
      const need = ORDER_COST(this.cfg, kind, c);
      if (!c.finished && !c.out && r.energy[PLAYER] < need) this.hud.denyEnergy();
      const why = c.out || c.finished ? null : c.pit ? 'Voiture au stand' : r.sc && kind !== 'eco' ? 'Voiture de sécurité : seulement Éco' : kind === 'attack' && yellowAt(r, c.s) ? 'Drapeaux jaunes : interdit de doubler' : r.t < c.readyAt ? `Ordre possible dans ${fr(c.readyAt - r.t)} s` : r.energy[PLAYER] < need ? `Pas assez d'énergie : il en faut ${need}` : null;
      if (why) this.hud.say(`${c.slot ? 'B' : 'A'} · ${why}`, true);
    }
  }

  /** Fin d'une attaque : écart gagné (ou non) sur la voiture visée, pour voir l'effet de l'ordre. */
  attackResults() {
    const r = this.race, u = this.L.u;
    for (const c of r.cars) {
      const k = c.atkInfo; if (!k || r.t < k.until) continue;
      c.atkInfo = null;
      const a = r.cars[k.ahead], sp = this.view.sprites[c.id];
      if (!a || c.out || c.pit || a.s < c.s) continue; // dépassement réussi : le « +1 » le dit déjà
      const d = k.gap - (a.s - c.s) / Math.max(5, c.v);
      this.juice.pop(sp.x, sp.y - 22 * u, d > 0.05 ? `Écart −${fr(d, 1)} s` : 'Attaque sans effet', d > 0.05 ? UI.greenCss : UI.softCss, 15, 500);
    }
  }

  // ---------- radio d'équipe ----------
  radioTick() {
    const r = this.race;
    if (this.radio) { if (r.t > this.radio.until) this.radioAnswer(false); return; }
    if (this.tuto || r.t < this.radioNext) return; // pas pendant la première course (déjà assez de conseils)
    const q = pickRadio(r, Math.random, this.radioAsked);
    this.radioNext = r.t + (q ? 40 + Math.random() * 20 : 5);
    if (!q) return;
    this.radioAsked.push(q.id); this.radio = { ...q, until: r.t + 7 };
    sfx.lightBeep?.(); this.drawRadio();
  }
  /** Carte radio en bas du circuit : la question de l'ingénieur, Oui / Non, et le temps qui reste. */
  drawRadio() {
    this.radioLayer?.destroy();
    const L = this.L, u = L.u, T = L.track, lay = this.radioLayer = new Layer(), q = this.radio, c = this.race.cars[q.car];
    const w = Math.min(T.w - 16 * u, 380 * u), x = T.x + (T.w - w) / 2, pad = 10 * u, bh = 40 * u;
    const kick = lay.add(italic(text(this, x + pad, 0, `Radio · voiture ${c.slot ? 'B' : 'A'}`, 12, UI.accentCss))).setDepth(39);
    const msg = lay.add(text(this, x + pad, 0, q.text, 14, '#ffffff')).setDepth(39).setWordWrapWidth(w - 2 * pad);
    const h = pad + kick.height + 2 * u + msg.height + 8 * u + bh + pad + 4 * u, y = T.y + T.h - 44 * u - h;
    kick.setY(y + pad); msg.setY(y + pad + kick.height + 2 * u);
    const g = lay.add(this.add.graphics().setDepth(38));
    card(g, x, y, w, h, u, 14, UI.track);
    g.fillStyle(TEAMS[PLAYER].color, 1).fillRect(x, y, 4 * u, h);
    q.box = { x, y, w, h };
    const by = y + h - pad - 4 * u - bh, bw = (w - 2 * pad - 10 * u) / 2;
    button(this, lay, { x: x + pad, y: by, w: bw, h: bh, label: 'Oui', kind: 'primary', color: UI.green, size: 16, onTap: () => this.radioAnswer(true) });
    button(this, lay, { x: x + pad + bw + 10 * u, y: by, w: bw, h: bh, label: 'Non', kind: 'gray', size: 16, onTap: () => this.radioAnswer(false) });
    this.radioBar = lay.add(this.add.graphics().setDepth(39));
    for (const o of lay.list) { if (typeof o.alpha !== 'number') continue; const a = o.alpha; o.alpha = 0; this.tweens.add({ targets: o, alpha: a, duration: 180 }); }
  }
  radioAnswer(yes) {
    const q = this.radio; if (!q || (this.paused && yes)) return;
    this.radio = null; this.radioLayer?.destroy(); this.radioLayer = null; this.radioBar = null;
    if (!yes) return;
    const msg = answerRadio(this.race, q, true, Math.random);
    if (msg) { sfx.coinSound(); this.hud.say(`Radio · ${msg}`, true); } else { sfx.denySound(); this.hud.say('Radio · trop tard', true); }
  }

  // ---------- conseils de la première course ----------
  tip(key, str) {
    if (!this.tuto || this.tuto.seen[key]) return;
    this.tuto.seen[key] = true; this.tuto.queue.push(str);
    if (!this.toastObj) this.nextToast();
  }
  nextToast() {
    if (this.tuto?.queue.length && this.hud?.pitCard?.on) { this.toastObj = { wait: true }; this.time.delayedCall(800, () => this.nextToast()); return; } // pas par-dessus la carte d'arrêt au stand
    const str = this.tuto?.queue.shift();
    if (!str) { this.toastObj = null; return; }
    const L = this.L, u = L.u, box = L.track;
    const t = text(this, box.x + box.w / 2, box.y + box.h - 52 * u, str, 15, '#fff', [0.5, 1]).setDepth(31).setWordWrapWidth(box.w - 56 * u).setAlign('center');
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(UI.dark, 0.9).fillRoundedRect(t.x - t.width / 2 - 14 * u, t.y - t.height - 10 * u, t.width + 28 * u, t.height + 20 * u, 14 * u);
    this.toastObj = { t, g };
    for (const o of [t, g]) { o.alpha = 0; this.tweens.add({ targets: o, alpha: 1, duration: 200 }); }
    t.setInteractive().on('pointerdown', () => { t.destroy(); g.destroy(); }); // toucher le conseil le ferme tout de suite
    this.time.delayedCall(3200, () => {
      if (!t.active) { this.nextToast(); return; }
      this.tweens.add({ targets: [t, g], alpha: 0, duration: 250, onComplete: () => { t.destroy(); g.destroy(); this.nextToast(); } });
    });
  }
  tutoWatch() {
    const r = this.race;
    for (const c of r.cars.filter((x) => x.team === PLAYER)) {
      const h = carHint(r, c), n = c.slot ? 'B' : 'A';
      if (h.suggest === 'attack') this.tip('contact', `${n} est collée à un rival : touche Attaque pour doubler.`);
      if (h.suggest === 'defend') this.tip('attacked', `Un rival attaque ${n} : Défense bloque le dépassement.`);
      if (c.tread < 0.35 && !c.pits) this.tip('tires', `Les pneus de ${n} s’usent : touche Stand pour en changer.`);
    }
  }

  // ---------- boucle ----------
  update(time, delta) {
    const realDt = Math.min(0.05, delta / 1000), r = this.race;
    if (!this.paused) {
      if (this.phase === 'lights') this.startLights(realDt);
      else { this.acc += realDt * this.juice.timeScale(time) * this.speed; let k = 0; while (this.acc >= SUB && k++ < 3 * this.speed) { this.acc -= SUB; this.tick(SUB); } if (this.acc > SUB) this.acc = SUB; }
    }
    this.view.update(time);
    if (this.phase === 'race') this.attackResults();
    const pc = this.pitSlot !== null ? r.cars.find((c) => c.team === PLAYER && c.slot === this.pitSlot) : null;
    this.director.focusId = pc && (pc.pit || pc.pitReq) ? pc.id : null;
    this.director.update(realDt, this.view, r, this.juice.shake, false);
    this.hud.update(time);
    if (this.radio && this.radioBar?.active) { const R = this.radio.box, k = Math.max(0, (this.radio.until - r.t) / 7); this.radioBar.clear().fillStyle(UI.yellow, 1).fillRect(R.x + 10 * this.L.u, R.y + R.h - 5 * this.L.u, (R.w - 20 * this.L.u) * k, 2.5 * this.L.u); }
    this.pitPanel?.update(time);
    this.juice.update(this.paused ? 0 : realDt);
    if (!this.paused && this.phase === 'race') {
      const v = r.cars.filter((c) => c.team === PLAYER).reduce((a, c) => a + c.v, 0) / 2;
      sfx.setEngine(Math.min(1, v / 40));
    }
  }

  /** Toucher au départ : trop tôt = faux départ (patinage), vite = bon envol. */
  launchTap() {
    if (this.launchDone || this.paused) return;
    if (this.phase === 'lights') { if (this.lightN >= 1) this.jumped = true; return; }
    if (this.phase !== 'race') return;
    const rt = this.race.t, launch = rt < 0.3 ? 1.18 : rt < 0.5 ? 1.08 : 1;
    this.launch(rt, launch, rt < 0.3 ? 'Départ parfait !' : rt < 0.5 ? 'Bon départ' : 'Départ lent', rt < 0.5 ? UI.greenCss : UI.softCss);
  }
  /** Feux éteints : un gros « TOUCHE ! » au centre du circuit, jusqu'au toucher (ou 1 s). */
  goPrompt() {
    const T = this.L.track, u = this.L.u;
    const t = this.hudLayer.add(italic(text(this, T.x + T.w / 2, T.y + T.h * 0.42, 'TOUCHE !', 46, UI.accentCss, [0.5, 0.5])).setDepth(40).setStroke('#0e0f12', 8 * u));
    t.setScale(0.6); this.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.goT = t; this.time.delayedCall(1100, () => this.hideGo());
  }
  hideGo() { const t = this.goT; this.goT = null; if (t?.active) this.tweens.add({ targets: t, alpha: 0, scale: 1.3, duration: 200, onComplete: () => t.destroy() }); }
  launch(react, mul, label, color) {
    this.hideGo();
    this.launchDone = true; setLaunch(this.race, PLAYER, react, mul);
    const u = this.L.u;
    for (const c of this.race.cars) if (c.team === PLAYER) { const sp = this.view.sprites[c.id]; this.juice.pop(sp.x, sp.y - 22 * u, c.slot ? '' : label, color, 16, 600); }
    this.hud.say(this.jumped ? 'Faux départ : tu as touché trop tôt' : `${label} · réaction ${fr(react)} s`, true);
  }

  startLights(dt) {
    this.lightT += dt;
    const n = Math.min(5, Math.floor(this.lightT / 0.55) + 1), goAt = 5 * 0.55 + this.lightHold;
    if (n !== this.lightN && this.lightT < 5 * 0.55) { this.lightN = n; sfx.lightBeep(); this.hud.say('Touche la piste au feu vert · trop tôt = faux départ', true); }
    if (this.lightT >= goAt) {
      this.phase = 'race'; sfx.goBeep(); this.view.drawLights(5, true);
      if (this.jumped) this.launch(0.9, 0.72, 'Faux départ', UI.redCss); // patinage : pire qu'un départ lent
      this.time.delayedCall(700, () => this.view?.drawLights(-1));
      this.tip('go', 'Tes voitures A et B roulent seules. Toi, tu donnes les ordres.');
      if (!this.jumped && !this.launchDone) this.goPrompt();
    } else this.view.drawLights(n, false);
  }

  tick(dt) {
    const r = this.race;
    if (r.over) { for (const c of r.cars) { c.v *= 0.985; c.s += c.v * dt; } return; } // roue libre après l'arrivée
    if (!this.launchDone && r.t >= 1) this.launch(1, 1, 'Départ lent', UI.softCss); // pas touché : réaction moyenne
    const evs = step(r, dt);
    if (this.tuto) this.tutoWatch();
    for (const e of evs) this.onEvent(e);
    this.radioTick();
  }

  onEvent(e) {
    const r = this.race, u = this.L.u, sp = (id) => this.view.sprites[id];
    const say = comment(e, r);
    if (e.type === 'duel' && (r.cars[e.car].team === PLAYER || r.cars[e.over].team === PLAYER)) { this.juice.slowmo(650); this.director.punch = 0.08; } // ton pilote au contact : ralenti
    // une phrase à la fois : un événement de tes voitures passe devant le reste
    if (say && (say.mine || this.game.loop.time > (this.hud.sayUntil || 0) - 2000)) this.hud.say(say.text, say.mine);
    if (e.type === 'pass') {
      const b = r.cars[e.car], f = r.cars[e.over];
      this.view.dodge(f.id);
      if (b.team === PLAYER && f.team !== PLAYER) {
        sfx.passSound();
        this.juice.feedback(e.place === 1 ? 'medium' : 'small', sp(b.id).x, sp(b.id).y, [TEAMS[PLAYER].color, 0xffffff, 0xffcc00]);
        this.juice.pop(sp(b.id).x, sp(b.id).y - 22 * u, e.place === 1 ? 'En tête !' : `+1 · ${place(e.place)}`, e.place === 1 ? UI.accentCss : UI.greenCss, e.place === 1 ? 28 : 24);
      } else if (f.team === PLAYER && b.team !== PLAYER) {
        sfx.lostSound();
        this.juice.trauma = Math.min(1, this.juice.trauma + 0.1);
        this.juice.pop(sp(f.id).x, sp(f.id).y - 22 * u, '-1', UI.redCss, 24);
      }
    } else if (e.type === 'pitIn') {
      const c = r.cars[e.car];
      // panneau compact sur la carte de cette voiture (l'autre carte reste jouable)
      if (c.team === PLAYER && (this.pitSlot === null || (this.pitSlot === c.slot && !this.pitAuto))) this.openPit(c.slot, true);
    } else if (e.type === 'puncture') {
      const c = r.cars[e.car];
      this.juice.feedback(c.team === PLAYER ? 'medium' : 'small', sp(c.id).x, sp(c.id).y, [0x1c1c1e, 0x3a3a3c, 0xffffff]);
      this.juice.pop(sp(c.id).x, sp(c.id).y - 22 * u, 'Crevaison !', UI.redCss, 18, 700);
      if (c.team === PLAYER) sfx.lostSound();
    } else if (e.type === 'crash') {
      const c = r.cars[e.car], mine = c.team === PLAYER || r.cars[e.other].team === PLAYER;
      this.juice.feedback(mine ? 'medium' : 'small', sp(c.id).x, sp(c.id).y, [0x1d2230, 0xffffff, 0xff9500]);
      this.juice.pop(sp(c.id).x, sp(c.id).y - 22 * u, e.out ? 'Accident !' : 'Tête-à-queue', UI.redCss, 18, 700);
      this.juice.trauma = Math.min(1, this.juice.trauma + (mine ? 0.35 : 0.15));
      if (mine) sfx.lostSound();
    } else if (e.type === 'wing') {
      const c = r.cars[e.car];
      this.juice.feedback(c.team === PLAYER ? 'medium' : 'small', sp(c.id).x, sp(c.id).y, [0x1c1c1e, 0x3a3a3c, TEAMS[c.team].color]);
      this.juice.pop(sp(c.id).x, sp(c.id).y - 22 * u, 'Aileron cassé', UI.redCss, 16, 700);
      if (c.team === PLAYER) { sfx.lostSound(); this.tip?.('wing', 'Aileron cassé : la voiture glisse en virage. Le stand le répare (+2 s).'); }
    } else if (e.type === 'rainSoon') {
      sfx.denySound(); this.hud.flashCamera('Pluie dans 15 s', 6000);
    } else if (e.type === 'rainStart') {
      this.hud.flashCamera('Il pleut', 3000);
    } else if (e.type === 'yellow') {
      sfx.lightBeep?.();
    } else if (e.type === 'scStart') {
      sfx.denySound(); this.juice.trauma = Math.min(1, this.juice.trauma + 0.15);
    } else if (e.type === 'scEnd') {
      sfx.lightBeep?.();
    } else if (e.type === 'pitLate') {
      const c = r.cars[e.car];
      if (c.team === PLAYER) { sfx.denySound(); this.juice.pop(sp(c.id).x, sp(c.id).y - 22 * u, 'Trop tard pour le stand', UI.redCss, 15, 600); }
    } else if (e.type === 'pitDone') {
      const c = r.cars[e.car];
      if (c.team === PLAYER) { sfx.coinSound(); this.juice.pop(sp(c.id).x, sp(c.id).y - 22 * u, e.wing ? 'Aileron réparé' : 'Pneus neufs', '#5e5ce6', 16, 400); }
    } else if (e.type === 'pitOut') {
      const c = r.cars[e.car];
      if (c.team === PLAYER && this.pitSlot === c.slot) this.time.delayedCall(700, () => { if (this.pitSlot === c.slot && !c.pit) this.closePit(); });
    } else if (e.type === 'broken') {
      const c = r.cars[e.car];
      this.juice.feedback(c.team === PLAYER ? 'medium' : 'small', sp(c.id).x, sp(c.id).y, [0x3a3a3c, 0x8e8e93, 0xff9500]);
      this.juice.pop(sp(c.id).x, sp(c.id).y - 22 * u, 'Casse !', UI.redCss, 20, 700);
      if (c.team === PLAYER) { sfx.lostSound(); if (this.pitSlot === c.slot) this.closePit(); }
    } else if (e.type === 'finish') {
      const c = r.cars[e.car];
      if (c.team === PLAYER) {
        this.juice.feedback(e.place <= 2 ? 'medium' : 'small', sp(c.id).x, sp(c.id).y, [0x1c1c1e, 0xffffff, TEAMS[PLAYER].color]);
        this.juice.pop(sp(c.id).x, sp(c.id).y - 24 * u, place(e.place), TEAMS[PLAYER].css, 26, 700);
        sfx.coinSound();
        if (this.pitSlot === c.slot) this.closePit();
      }
    } else if (e.type === 'over') {
      this.phase = 'done';
      sfx.setEngine(0);
      const s = G.season;
      G.res = endRace(G.season, r);
      if (this.rivalId !== null) { // prime du rival
        const beaten = rivalBeaten(r, this.rivalId), pay = beaten ? RIVAL_PAY : 0;
        s.money += pay; G.res.money += pay; s.rivalWins = (s.rivalWins || 0) + (beaten ? 1 : 0);
        G.res.rival = { id: this.rivalId, beaten, pay };
      }
      G.res.medals = store.addMedals(raceMedals(r, { attacks: this.attacks, grid: this.grid, rivalWins: s.rivalWins || 0 }));
      saveGame();
      if (this.tuto) store.setTutoSeen();
      this.time.delayedCall(1600, () => this.scene.start('podium'));
    }
  }
}
