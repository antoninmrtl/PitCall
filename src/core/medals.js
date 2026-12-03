// Médailles d'exploit : objectifs à long terme, gardés d'une saison à l'autre. Sans Phaser.
import { PLAYER } from './race.js';

export const MEDALS = [
  { id: 'win', name: 'Première victoire', desc: 'Gagner une course' },
  { id: 'double', name: 'Doublé', desc: 'Tes deux voitures 1re et 2e' },
  { id: 'nostop', name: 'Sans escale', desc: 'Gagner sans arrêt au stand' },
  { id: 'hunter', name: 'Chasseur', desc: '8 dépassements en une course' },
  { id: 'comeback', name: 'Remontée', desc: 'Gagner en partant 5e ou 6e' },
  { id: 'calm', name: 'Sang-froid', desc: 'Podium sans aucune Attaque' },
  { id: 'sprint', name: 'Roi du sprint', desc: 'Gagner un sprint' },
  { id: 'enemy', name: 'Bête noire', desc: 'Battre ton rival 3 fois dans une saison' },
  { id: 'clean', name: 'Fiabilité', desc: 'Une saison entière sans casse' },
  { id: 'champion', name: 'Champion', desc: 'Gagner le championnat' },
  { id: 'fastest', name: 'Chrono', desc: 'Signer le meilleur tour en course' },
];
export const medalById = (id) => MEDALS.find((m) => m.id === id);

/** Médailles gagnées pendant une course. ctx = { attacks, grid: {id: place de départ}, rivalWins } */
export function raceMedals(race, ctx) {
  const mine = race.cars.filter((c) => c.team === PLAYER), won = mine.find((c) => c.finished === 1), got = [];
  if (won) got.push('win');
  if (mine.every((c) => c.finished && c.finished <= 2)) got.push('double');
  if (won && won.pits === 0) got.push('nostop');
  if (mine.reduce((a, c) => a + c.passes, 0) >= 8) got.push('hunter');
  if (won && ctx.grid[won.id] >= 5) got.push('comeback');
  if (ctx.attacks === 0 && mine.some((c) => c.finished && c.finished <= 3)) got.push('calm');
  if (won && race.event === 'sprint') got.push('sprint');
  if (ctx.rivalWins >= 3) got.push('enemy');
  if (race.best && race.cars[race.best.car].team === PLAYER && race.cars[race.best.car].finished) got.push('fastest');
  return got;
}

/** Médailles de fin de saison. */
export function seasonMedals(season, rank) {
  const got = [];
  if (rank === 1) got.push('champion');
  if (season.history.length >= season.cfg.RACES && season.history.every((h) => !h.out.some((id) => Math.floor(id / 2) === PLAYER))) got.push('clean');
  return got;
}
