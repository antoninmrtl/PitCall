// Garage, avant chaque course : pneus de départ, améliorations, sponsor. Puis départ.
import { MenuScene } from '../scenes/MenuScene.js';
import { buildScreen } from '../scenes/screen.js';
import { buttons, para } from '../scenes/sheet.js';
import { tirePicker, upgradeRows, choiceRows, sponsorItems, infoRows } from '../scenes/blocks.js';
import { pickEvent, eventById } from '../core/events.js';
import { pickRival, RIVAL_PAY } from '../core/rivalry.js';
import { DRIVERS } from '../core/season.js';
import { buildTrack, trackForRace } from '../core/track.js';
import { TEAMS, UI } from '../scenes/art.js';
import { buyUpgrade, sponsorOffers } from '../core/season.js';
import { PLAYER } from '../core/race.js';
import { G, saveGame } from '../game/state.js';
import { goToStart } from './QualiScene.js';
import { coinSound, lightBeep, unlockAudio } from '../platform/audio.js';

const CYCLE = { soft: 'medium', medium: 'hard', hard: 'soft' };

export class GarageScene extends MenuScene {
  constructor() { super('garage'); }

  enter() {
    const s = G.season;
    if (s.offersFor !== `${s.year}-${s.raceIndex}`) {
      s.offers = sponsorOffers(Math.random); s.offersFor = `${s.year}-${s.raceIndex}`; s.sponsor = s.offers[0];
      s.event = pickEvent(s, Math.random); s.rival = pickRival(s);
      saveGame();
    }
    if (!s.rival) { s.rival = pickRival(s); saveGame(); } // ancienne sauvegarde
  }

  render() {
    const s = G.season, cfg = G.cfg, L = this.layer, keys = ['engine', 'aero', 'battery', 'tank'];
    const buy = (k) => { if (buyUpgrade(s, k)) { coinSound(); saveGame(); this.build(); } };
    buildScreen(this, L, {
      kicker: `Saison ${s.year} · avant la course ${s.raceIndex + 1}/${cfg.RACES}`, title: 'Garage', sub: `Budget : ${s.money} €`, tint: TEAMS[PLAYER].color,
      right: this.link('Classements', () => this.scene.start('standings', { back: 'garage' })),
      blocks: [
        ...(s.year === 1 && s.raceIndex === 0 ? [para(this, L, 'Avant chaque course : choisis les pneus de départ, achète une amélioration si tu peux, prends un sponsor. Puis Départ.', 14, UI.bodyCss, 3)] : []),
        infoRows(this, L, 'Cette course', [
          (() => { const t = buildTrack(trackForRace(s.raceIndex, s.year)); return { title: `Circuit : ${t.name}`, desc: t.desc, dot: t.style.curb[0] }; })(),
          ...(eventById(s.event) ? [{ title: eventById(s.event).name, desc: eventById(s.event).desc, dot: UI.blue }] : []),
          { title: `Rival : ${DRIVERS[s.rival.id]}`, desc: `${s.rival.why}. Finis devant lui.`, right: `+${RIVAL_PAY} €`, dot: TEAMS[Math.floor(s.rival.id / 2)].color },
        ]),
        tirePicker(this, L, s, (slot) => { s.tires[slot] = CYCLE[s.tires[slot]]; lightBeep(); saveGame(); this.build(); }),
        upgradeRows(this, L, s, keys.slice(0, 2), buy),
        upgradeRows(this, L, s, keys.slice(2), buy),
        choiceRows(this, L, 'Sponsor de la course', sponsorItems(s.offers), s.sponsor, (id) => { s.sponsor = id; lightBeep(); saveGame(); this.build(); }),
      ],
      bottom: buttons(this, L, [{ label: `Départ · course ${s.raceIndex + 1}`, onTap: () => { unlockAudio(); goToStart(this); } }]),
    });
  }
}
