// Bilan de saison et intersaison : coupe, classement final, un renfort à choisir, puis saison suivante.
import { MenuScene } from '../scenes/MenuScene.js';
import { buildScreen } from '../scenes/screen.js';
import { rows, buttons } from '../scenes/sheet.js';
import { trophy, choiceRows, infoRows } from '../scenes/blocks.js';
import { seasonMedals, medalById } from '../core/medals.js';
import { TEAMS, UI } from '../scenes/art.js';
import { place } from '../scenes/ui.js';
import { PLAYER } from '../core/race.js';
import { championshipRank, OFFSEASON, nextCareer, createSeason } from '../core/season.js';
import { G, saveGame } from '../game/state.js';
import * as store from '../platform/storage.js';
import { fanfare, lightBeep } from '../platform/audio.js';
import { Confetti } from '../scenes/confetti.js';

export class SeasonEndScene extends MenuScene {
  constructor() { super('seasonEnd'); }

  enter() {
    const s = G.season;
    this.choice ??= 'driver';
    this.confettiDone = false;
    if (!s.endDone) { // une seule fois par saison
      s.endDone = true;
      const rank = championshipRank(s);
      s.newBest = store.saveBest(s.points[PLAYER]);
      if (rank === 1) store.addTitle();
      s.newMedals = store.addMedals(seasonMedals(s, rank));
      saveGame();
      fanfare(rank === 1);
    }
  }

  update(time, delta) { this.confetti?.update(Math.min(0.05, delta / 1000)); }

  render() {
    const s = G.season, L = this.layer, rank = championshipRank(s);
    const table = s.points.map((p, t) => ({ t, p })).sort((a, b) => b.p - a.p)
      .map(({ t, p }, i) => ({ left: `${i + 1}. ${t === PLAYER ? 'Ton écurie' : TEAMS[t].name}`, right: `${p} pts`, dot: t, bold: t === PLAYER }));
    const titles = store.loadTitles();
    buildScreen(this, L, {
      kicker: `Fin de la saison ${s.year}`, title: rank === 1 ? 'Champion !' : `${place(rank)} du championnat`,
      sub: `${s.points[PLAYER]} pts${s.newBest ? ' · nouveau record' : ` · record ${store.loadBest()}`} · ${titles} titre${titles > 1 ? 's' : ''}`,
      tint: rank === 1 ? 0xf5c242 : 0x8e8e93,
      blocks: [
        trophy(this, L, rank), rows(this, L, table, 'Classement final'),
        ...((s.newMedals || []).length ? [infoRows(this, L, 'Nouvelles médailles', s.newMedals.map((id) => ({ title: medalById(id).name, desc: medalById(id).desc, dot: 0xf5c242 })))] : []),
        choiceRows(this, L, `Prépare la saison ${s.year + 1}`, OFFSEASON.map((o) => ({ id: o.id, title: o.name, desc: o.desc })), this.choice, (id) => { this.choice = id; lightBeep(); this.build(); }),
      ],
      bottom: buttons(this, L, [
        { label: `Saison ${s.year + 1}`, onTap: () => { G.season = createSeason(G.cfg, Math.random, nextCareer(s, this.choice)); saveGame(); this.scene.start('garage'); } },
        { label: 'Menu', onTap: () => this.scene.start('title') },
      ]),
    });
    if (rank === 1 && !this.confettiDone) this.confettiDone = true, this.confetti = new Confetti(this, [0xf5c242, 0xffffff, TEAMS[PLAYER].color, 0xc9971a], 120);
  }
}
