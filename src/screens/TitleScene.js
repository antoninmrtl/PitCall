// Accueil : une vraie course de démo tourne sur le circuit (caméra TV), le titre et les boutons dessous.
import { createRace, step } from '../core/race.js';
import { buildTrack, speedProfile, TRACK_IDS } from '../core/track.js';
import { createSeason, seasonOver } from '../core/season.js';
import { makeRng } from '../core/rng.js';
import { G, loadGame, saveGame } from '../game/state.js';
import { startSingle, dailySeed } from '../game/modes.js';
import { goToStart } from './QualiScene.js';
import { routeCameras, buildStage, onResize } from '../scenes/stage.js';
import { Layer, text, button, iconButton, ICONS, italic } from '../scenes/ui.js';
import { UI, TEAMS } from '../scenes/art.js';
import { PLAYER } from '../core/race.js';
import * as sfx from '../platform/audio.js';
import * as store from '../platform/storage.js';
import { VERSION } from '../platform/version.js';

const SUB = 1 / 60;

export class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }

  create() {
    this.cfg = G.cfg;
    this.track = buildTrack(TRACK_IDS[Math.floor(Math.random() * TRACK_IDS.length)]);
    this.profile = speedProfile(this.track);
    G.mode = 'season'; loadGame(); // retour d'une course rapide : on relit la vraie saison
    routeCameras(this);
    this.newDemo();
    this.confirmUntil = 0;
    this.input.keyboard.on('keydown-ENTER', () => this.primary?.());
    this.input.keyboard.on('keydown-SPACE', () => this.primary?.());
    this.input.keyboard.on('keydown-M', () => sfx.setMuted(!sfx.isMuted()));
    this.input.on('pointerdown', () => sfx.unlockAudio());
    onResize(this, () => this.build());
    this.build();
  }

  newDemo() {
    this.race = createRace(makeRng((Math.random() * 1e9) | 0), this.cfg, { raceIndex: 2, levels: { engine: 2, aero: 1, battery: 0, tank: 0 }, tires: ['soft', 'medium'] });
    this.race.profile = this.profile;
    this.race.t = 0; this.acc = 0;
  }

  build() {
    // accueil : le circuit prend toute la place laissée par le titre et les boutons
    const contentH = (G.season ? 350 : 290);
    buildStage(this, this.race, 'tv', (L) => { if (L.portrait) { L.track.h = L.h - L.m * 2 - contentH * L.u; L.strip.y = L.track.y + L.track.h + 14 * L.u; } });
    const L = this.L, u = L.u, layer = (this.ui = new Layer());
    const R = L.portrait ? { x: L.strip.x, y: L.strip.y, w: L.strip.w, h: L.h - L.strip.y - L.m } : { x: L.strip.x, y: Math.max(L.m, (L.h - contentH * u) / 2), w: L.strip.w, h: L.h - 2 * L.m };
    const s = G.season;
    // titre
    const g = layer.add(this.add.graphics().setDepth(20));
    g.fillStyle(TEAMS[PLAYER].color, 1).fillRoundedRect(R.x, R.y + 8 * u, 6 * u, 46 * u, 3 * u);
    layer.add(italic(text(this, R.x + 14 * u, R.y, 'Pit Call', 48, UI.inkCss)).setDepth(21));
    const tag = layer.add(text(this, R.x + 16 * u, R.y + 60 * u, 'Deux voitures qui roulent seules. Toi, tu donnes les ordres, tu gères les pneus et l’énergie.', 15, UI.bodyCss).setDepth(21).setWordWrapWidth(R.w - 16 * u).setLineSpacing(2));
    // boutons
    const list = [];
    if (s) {
      const done = seasonOver(s);
      list.push({ label: done ? `Saison ${s.year} : le bilan` : `Continuer · saison ${s.year}, course ${s.raceIndex + 1}/${this.cfg.RACES}`, kind: 'primary', color: TEAMS[PLAYER].color, onTap: () => this.scene.start(done ? 'seasonEnd' : 'garage') });
    }
    list.push({ label: 'Nouvelle saison', kind: s ? 'tint' : 'primary', color: s ? UI.blue : TEAMS[PLAYER].color, onTap: () => this.newSeason() });
    let y = tag.y + tag.height + 16 * u;
    const bh = 50 * u;
    this.btns = list.map((b, i) => {
      const btn = button(this, layer, { x: R.x, y: y + i * (bh + 10 * u), w: R.w, h: bh, ...b, depth: 22 });
      if (i === 0) this.primary = () => btn.tap();
      return btn;
    });
    y += list.length * (bh + 10 * u);
    // course rapide et défi du jour : côte à côte
    const hw = (R.w - 10 * u) / 2, best = store.loadDaily(dailySeed());
    button(this, layer, { x: R.x, y, w: hw, h: 46 * u, label: 'Course rapide', kind: 'tint', color: 0x2e6bff, size: 16, depth: 22, onTap: () => { sfx.unlockAudio(); startSingle(false); goToStart(this); } });
    button(this, layer, { x: R.x + hw + 10 * u, y, w: hw, h: 46 * u, label: best === null ? 'Défi du jour' : `Défi du jour · ${best} pts`, kind: 'tint', color: 0x8c4fe0, size: 16, depth: 22, onTap: () => { sfx.unlockAudio(); startSingle(true); goToStart(this); } });
    y += 46 * u + 4 * u;
    layer.add(text(this, R.x, y + 14 * u, `Record ${store.loadBest()} pts · ${store.loadTitles()} titre${store.loadTitles() > 1 ? 's' : ''}`, 13, UI.softCss, [0, 0.5]).setDepth(21));
    layer.add(text(this, L.w - 6 * u, L.h - 4 * u, `v${VERSION}`, 11, UI.softCss, [1, 1]).setDepth(30));
    const snd = iconButton(this, layer, R.x + R.w - 18 * u, y + 14 * u, 17 * u, ICONS.sound(sfx.isMuted), () => { sfx.setMuted(!sfx.isMuted()); snd.redraw(); });
  }

  newSeason() {
    sfx.unlockAudio();
    if (G.season && this.time.now > this.confirmUntil) { // une saison est en cours : on confirme
      this.confirmUntil = this.time.now + 3000;
      this.btns[this.btns.length - 1].set({ label: 'Effacer la saison ? Retoucher', color: UI.red });
      sfx.denySound();
      return;
    }
    G.season = createSeason(this.cfg, Math.random);
    saveGame();
    this.scene.start('garage');
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    this.acc += dt;
    while (this.acc >= SUB) {
      this.acc -= SUB;
      step(this.race, SUB);
      if (this.race.over) { this.newDemo(); this.view.setRace(this.race); }
    }
    this.view.update(time);
    this.director.update(dt, this.view, this.race, this.juice.shake, true);
    this.juice.update(dt);
  }
}
