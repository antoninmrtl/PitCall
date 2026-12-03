// Classements : pilotes, écuries, et l'histoire de ta carrière (courses de la saison, saisons passées).
import { MenuScene } from '../scenes/MenuScene.js';
import { buildScreen } from '../scenes/screen.js';
import { rows, buttons } from '../scenes/sheet.js';
import { segmented, infoRows } from '../scenes/blocks.js';
import { TEAMS, UI } from '../scenes/art.js';
import { place } from '../scenes/ui.js';
import { PLAYER } from '../core/race.js';
import { DRIVERS, driverStandings } from '../core/season.js';
import { G } from '../game/state.js';
import { lightBeep } from '../platform/audio.js';
import { MEDALS } from '../core/medals.js';
import { loadMedals } from '../platform/storage.js';

export class StandingsScene extends MenuScene {
  constructor() { super('standings'); }
  enter() { this.tab ??= 0; }

  render() {
    const s = G.season, L = this.layer, tabs = ['Pilotes', 'Écuries', 'Carrière', 'Médailles'];
    let list;
    if (this.tab === 0) list = driverStandings(s).map(({ id, pts }, i) => ({ left: `${i + 1}. ${DRIVERS[id]}`, right: `${pts} pts`, dot: Math.floor(id / 2), bold: id < 2 }));
    else if (this.tab === 1) list = s.points.map((p, t) => ({ t, p })).sort((a, b) => b.p - a.p).map(({ t, p }, i) => ({ left: `${i + 1}. ${t === PLAYER ? 'Ton écurie' : TEAMS[t].name}`, right: `${p} pts`, dot: t, bold: t === PLAYER }));
    else if (this.tab === 3) {
      const have = loadMedals();
      list = MEDALS.map((m) => ({ title: m.name, desc: m.desc, dot: have.includes(m.id) ? 0xf5c242 : 0xd1d1d6, right: have.includes(m.id) ? 'Obtenue' : '', rightColor: '#c9971a' }));
    } else {
      list = s.history.map((h, i) => ({ left: `Course ${i + 1}`, right: `${h.places.map((p) => (p ? place(p) : 'X')).join(' · ')}  +${h.pts}` }));
      if (!list.length) list.push({ left: 'Aucune course cette saison', right: '' });
      for (const p of [...(s.past || [])].reverse()) list.push({ left: `Saison ${p.year}`, right: `${place(p.rank)} · ${p.pts} pts`, rightColor: p.rank === 1 ? '#c9971a' : UI.inkCss });
    }
    const label = this.tab === 3 ? `${loadMedals().length}/${MEDALS.length} médailles` : this.tab === 2 ? `Saison ${s.year}` : `Saison ${s.year} · après ${s.raceIndex} course${s.raceIndex > 1 ? 's' : ''}`;
    buildScreen(this, L, {
      kicker: label, title: 'Classements', tint: 0x2e6bff, single: true,
      blocks: [segmented(this, L, tabs, this.tab, (i) => { this.tab = i; lightBeep(); this.build(); }), this.tab === 3 ? infoRows(this, L, null, list) : rows(this, L, list.slice(0, 9))],
      bottom: buttons(this, L, [{ label: 'Retour', onTap: () => this.scene.start(this.args.back || 'garage', { back: true }) }]),
    });
  }
}
