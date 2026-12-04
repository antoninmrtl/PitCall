// Qualifications, entre le garage et la course : tu choisis Prudent ou À fond pour chaque voiture,
// puis les temps tombent un par un. Le classement devient la grille de départ (G.grid, lu par RaceScene).
import { MenuScene } from '../scenes/MenuScene.js';
import { buildScreen } from '../scenes/screen.js';
import { buttons, para, rows } from '../scenes/sheet.js';
import { choiceRows } from '../scenes/blocks.js';
import { place } from '../scenes/ui.js';
import { UI } from '../scenes/art.js';
import { TIRES } from '../core/config.js';
import { PLAYER } from '../core/race.js';
import { runQuali, QUALI_MODES } from '../core/quali.js';
import { DRIVERS, raceSetup } from '../core/season.js';
import { buildTrack, trackForRace } from '../core/track.js';
import { makeRng } from '../core/rng.js';
import { G } from '../game/state.js';
import { isSingle } from '../game/modes.js';
import { tutoSeen } from '../platform/storage.js';
import { lightBeep, goBeep, lostSound, unlockAudio } from '../platform/audio.js';

const STEP = 0.45; // s entre deux temps affichés
const secs = (t) => `${t.toFixed(3).replace('.', ',')} s`;
const first = (id) => DRIVERS[id].split(' ')[0];

/** Vers la course : qualifs d'abord, sauf pour la toute première course (tutoriel). */
export function goToStart(scene) {
  const s = G.season, tuto = !isSingle() && !tutoSeen() && s.raceIndex === 0 && s.year === 1;
  G.grid = null;
  scene.scene.start(tuto ? 'race' : 'quali');
}

export class QualiScene extends MenuScene {
  constructor() { super('quali'); }

  enter() { this.modes = ['safe', 'safe']; this.res = null; this.shown = 0; }

  launch() {
    unlockAudio();
    const s = G.season, rng = makeRng(G.mode === 'daily' ? G.seed * 7 + 3 : (Math.random() * 1e9) | 0);
    this.res = runQuali(G.cfg, raceSetup(s), this.modes, rng);
    this.order = [...this.res].sort(() => rng() - 0.5); // les voitures passent la ligne dans le désordre
    this.shown = 0;
    this.time.addEvent({ delay: STEP * 1000, repeat: this.res.length - 1, callback: () => this.reveal() });
    this.build();
  }

  reveal() {
    const r = this.order[this.shown++];
    if (r.mistake) lostSound(); else if (r.id === this.best()?.id) goBeep(); else lightBeep();
    this.build();
  }

  best() { return this.res.filter((r) => this.order.slice(0, this.shown).includes(r))[0]; }

  render() {
    const s = G.season, L = this.layer, cfg = G.cfg, t = buildTrack(trackForRace(s.raceIndex, s.year));
    const kicker = isSingle() ? (G.mode === 'daily' ? 'Défi du jour' : 'Course rapide') : `Saison ${s.year} · course ${s.raceIndex + 1}/${cfg.RACES}`;
    const head = { kicker, title: 'Qualifs', sub: t.name, tint: 0x8c4fe0 };
    if (!this.res) return this.renderPick(head);
    const done = this.shown >= this.res.length, seen = this.order.slice(0, this.shown);
    const board = this.res.filter((r) => seen.includes(r)), pole = board[0];
    const items = board.map((r, i) => {
      const c = { team: Math.floor(r.id / cfg.PER_TEAM), slot: r.id % cfg.PER_TEAM };
      const mine = c.team === PLAYER;
      return {
        left: `${place(i + 1)}  ${mine ? `${c.slot ? 'B' : 'A'} · ` : ''}${first(r.id)}`, dot: c.team, bold: mine,
        right: r.mistake ? `Erreur · ${secs(r.time)}` : i ? `+${(r.time - pole.time).toFixed(3).replace('.', ',')}` : secs(r.time),
        rightColor: r.mistake ? UI.redCss : i ? UI.softCss : '#b98cff',
      };
    });
    const left = this.res.length - this.shown;
    const mineTxt = done ? this.res.map((r, i) => (Math.floor(r.id / cfg.PER_TEAM) === PLAYER ? `${r.id % cfg.PER_TEAM ? 'B' : 'A'} part ${place(i + 1)}` : null)).filter(Boolean).sort().join(', ') : '';
    buildScreen(this, L, {
      ...head,
      blocks: [
        rows(this, L, items.length ? items : [{ left: 'Premier tour lancé…', right: '' }], done ? 'Grille de départ' : `Tours lancés · encore ${left}`),
        ...(done ? [para(this, L, `${mineTxt}.`, 15, UI.bodyCss, 1)] : []),
      ],
      bottom: buttons(this, L, [{ label: done ? 'Départ' : 'Qualifs en cours…', enabled: done, onTap: () => { G.grid = this.res.map((r) => r.id); this.scene.start('race'); } }]),
    });
  }

  renderPick(head) {
    const s = G.season, L = this.layer;
    const car = (slot) => {
      const id = PLAYER * G.cfg.PER_TEAM + slot, tire = TIRES[s.tires[slot]];
      return choiceRows(this, L, `${slot ? "B" : "A"} · ${first(id)} · ${tire.name}`, [
        { id: 'safe', title: QUALI_MODES.safe.name, desc: 'Tour propre, sans risque' },
        { id: 'push', title: QUALI_MODES.push.name, desc: 'Plus vite, mais 1 fois sur 3 : erreur' },
      ], this.modes[slot], (m) => { this.modes[slot] = m; lightBeep(); this.build(); });
    };
    buildScreen(this, L, {
      ...head,
      blocks: [
        para(this, L, 'Un tour lancé par voiture : le classement donne la grille. Les pneus Tendres aident à aller vite.', 14, UI.bodyCss, 2),
        car(0), car(1),
      ],
      bottom: buttons(this, L, [{ label: 'Lancer les qualifs', onTap: () => this.launch() }]),
    });
  }
}
