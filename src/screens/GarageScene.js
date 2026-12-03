// Garage, avant chaque course : pneus de départ, améliorations, sponsor. Puis départ.
import { MenuScene } from '../scenes/MenuScene.js';
import { buildScreen } from '../scenes/screen.js';
import { buttons, para } from '../scenes/sheet.js';
import { tirePicker, upgradeRows, choiceRows, sponsorItems } from '../scenes/blocks.js';
import { TEAMS } from '../scenes/art.js';
import { buyUpgrade, sponsorOffers } from '../core/season.js';
import { PLAYER } from '../core/race.js';
import { G, saveGame } from '../game/state.js';
import { coinSound, lightBeep, unlockAudio } from '../platform/audio.js';

const CYCLE = { soft: 'medium', medium: 'hard', hard: 'soft' };

export class GarageScene extends MenuScene {
  constructor() { super('garage'); }

  enter() {
    const s = G.season;
    if (s.offersFor !== `${s.year}-${s.raceIndex}`) {
      s.offers = sponsorOffers(Math.random); s.offersFor = `${s.year}-${s.raceIndex}`; s.sponsor = s.offers[0];
      saveGame();
    }
  }

  render() {
    const s = G.season, cfg = G.cfg, L = this.layer, keys = ['engine', 'aero', 'battery', 'tank'];
    const buy = (k) => { if (buyUpgrade(s, k)) { coinSound(); saveGame(); this.build(); } };
    buildScreen(this, L, {
      kicker: `Saison ${s.year} · avant la course ${s.raceIndex + 1}/${cfg.RACES}`, title: 'Garage', sub: `Budget : ${s.money} €`, tint: TEAMS[PLAYER].color,
      right: this.link('Classements', () => this.scene.start('standings', { back: 'garage' })),
      blocks: [
        ...(s.year === 1 && s.raceIndex === 0 ? [para(this, L, 'Avant chaque course : choisis les pneus de départ, achète une amélioration si tu peux, prends un sponsor. Puis Départ.', 14, '#3a3a3c', 3)] : []),
        tirePicker(this, L, s, (slot) => { s.tires[slot] = CYCLE[s.tires[slot]]; lightBeep(); saveGame(); this.build(); }),
        upgradeRows(this, L, s, keys.slice(0, 2), buy),
        upgradeRows(this, L, s, keys.slice(2), buy),
        choiceRows(this, L, 'Sponsor de la course', sponsorItems(s.offers), s.sponsor, (id) => { s.sponsor = id; lightBeep(); saveGame(); this.build(); }),
      ],
      bottom: buttons(this, L, [{ label: `Départ · course ${s.raceIndex + 1}`, onTap: () => { unlockAudio(); this.scene.start('race'); } }]),
    });
  }
}
