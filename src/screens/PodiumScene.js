// Écran de fin de course : podium, tes deux voitures, ce que tu as gagné.
import { MenuScene } from '../scenes/MenuScene.js';
import { buildScreen } from '../scenes/screen.js';
import { rows, buttons } from '../scenes/sheet.js';
import { podium } from '../scenes/blocks.js';
import { place } from '../scenes/ui.js';
import { TEAMS, UI } from '../scenes/art.js';
import { PLAYER } from '../core/race.js';
import { DRIVERS, seasonOver } from '../core/season.js';
import { medalById } from '../core/medals.js';
import { infoRows } from '../scenes/blocks.js';
import { G } from '../game/state.js';
import { startSingle, endSingle, isSingle, dailySeed } from '../game/modes.js';
import { loadDaily, saveDaily } from '../platform/storage.js';
import { fanfare, coinSound } from '../platform/audio.js';
import { Confetti } from '../scenes/confetti.js';
import { goToStart } from './QualiScene.js';

export class PodiumScene extends MenuScene {
  constructor() { super('podium'); }

  enter(args) {
    this.confettiDone = false;
    if (args.back) return;
    const mine = G.race.cars.filter((c) => c.team === PLAYER);
    this.party = mine.some((c) => c.finished && c.finished <= 3);
    fanfare(this.party);
    this.time.delayedCall(900, () => coinSound());
  }

  update(time, delta) { this.confetti?.update(Math.min(0.05, delta / 1000)); }

  render() {
    const s = G.season, r = G.race, res = G.res, cfg = G.cfg, L = this.layer;
    const mine = r.cars.filter((c) => c.team === PLAYER).sort((a, b) => a.slot - b.slot);
    const winner = r.cars[r.finishOrder[0]];
    const carRows = mine.map((c) => ({
      left: `${c.slot ? 'B' : 'A'} · ${DRIVERS[c.id].split(' ')[0]}`, dot: PLAYER,
      right: c.out ? (c.crashed ? 'Accident' : 'Casse moteur') : `${place(c.finished)} · +${cfg.POINTS[c.finished - 1] || 0} pt${(cfg.POINTS[c.finished - 1] || 0) > 1 ? 's' : ''}`, rightColor: c.out ? UI.redCss : UI.inkCss,
    }));
    const money = [
      { left: `Points (${res.pts[PLAYER]})`, right: `+${res.prize} €` },
      { left: `Dépassements (${res.passes})`, right: `+${res.passMoney} €` },
    ];
    const best = r.best && r.cars[r.best.car];
    if (best && best.team === PLAYER && best.finished) carRows.push({ left: `Meilleur tour · ${DRIVERS[best.id].split(' ')[0]}`, right: `${r.best.time.toFixed(1).replace('.', ',')} s · +1 pt`, rightColor: '#8c4fe0' });
    if (res.sponsor) money.push({ left: res.sponsor.name, right: res.sponsorOk ? `+${res.sponsorMoney} €` : 'Raté', rightColor: res.sponsorOk ? UI.greenCss : UI.softCss });
    if (res.rival) money.push({ left: `Rival ${DRIVERS[res.rival.id].split(' ')[0]}`, right: res.rival.beaten ? `Battu · +${res.rival.pay} €` : 'Devant toi', rightColor: res.rival.beaten ? UI.greenCss : UI.softCss });
    const medals = (res.medals || []).map((id) => ({ title: medalById(id).name, desc: medalById(id).desc, dot: 0xf5c242, right: 'Nouveau', rightColor: '#c9971a' }));
    if (G.mode === 'daily' && !this.args.back) { // défi du jour : score = points de l'écurie
      if (!res.dailySaved) { res.dailySaved = true; res.dailyRecord = saveDaily(dailySeed(), res.pts[PLAYER]); } // une seule fois, même si l'écran est redessiné
      this.dailyRecord = res.dailyRecord;
    }
    // course rapide / défi : on raconte aussi la course (dépassements, rival, meilleur tour)
    const singleExtra = [{ left: 'Dépassements', right: String(res.passes) }];
    if (res.rival) singleExtra.push({ left: `Rival ${DRIVERS[res.rival.id].split(' ')[0]}`, right: res.rival.beaten ? 'Battu' : 'Devant toi', rightColor: res.rival.beaten ? UI.greenCss : UI.softCss });
    if (r.best) singleExtra.push({ left: `Meilleur tour · ${DRIVERS[r.best.car].split(' ')[0]}`, right: `${r.best.time.toFixed(1).replace('.', ',')} s`, rightColor: '#8c4fe0' });
    const last = seasonOver(s);
    buildScreen(this, L, {
      kicker: isSingle() ? (G.mode === 'daily' ? 'Défi du jour' : 'Course rapide') : `Saison ${s.year} · course ${s.raceIndex}/${cfg.RACES}`, title: 'Arrivée', tint: winner ? TEAMS[winner.team].color : undefined,
      right: isSingle() ? null : this.link('Classements', () => this.scene.start('standings', { back: 'podium' })),
      blocks: [podium(this, L, r), rows(this, L, carRows, 'Tes voitures'), (isSingle() ? rows(this, L, [{ left: G.mode === 'daily' ? 'Défi du jour' : 'Course rapide', right: `${res.pts[PLAYER]} pts` }, ...singleExtra, ...(G.mode === 'daily' ? [{ left: this.dailyRecord ? 'Nouveau record du jour' : 'Record du jour', right: `${loadDaily(dailySeed())} pts`, rightColor: this.dailyRecord ? '#c9971a' : UI.inkCss }] : [])], 'Résultat') : rows(this, L, money, `Gains : +${res.money} € · budget ${s.money} €`)), ...(medals.length ? [infoRows(this, L, medals.length > 1 ? 'Nouvelles médailles' : 'Nouvelle médaille', medals)] : [])],
      bottom: buttons(this, L, isSingle()
        ? [...(G.mode === 'quick' ? [{ label: 'Nouvelle course rapide', onTap: () => { startSingle(false); goToStart(this); } }] : []),
          { label: 'Menu', kind: 'tint', onTap: () => { endSingle(); this.scene.start('title'); } }]
        : [{ label: last ? 'Bilan de la saison' : 'Garage', onTap: () => this.scene.start(last ? 'seasonEnd' : 'garage') }]),
    });
    if (this.party && !this.args.back && !this.confettiDone) this.confettiDone = true, this.confetti = new Confetti(this, [TEAMS[PLAYER].color, 0xffffff, 0xffcc00, 0x1c1c1e]);
  }
}
