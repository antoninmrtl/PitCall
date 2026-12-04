// Qualifications : un tour lancé par voiture, avant la course. Le classement donne la grille de départ.
// Le joueur choisit pour chacune de ses voitures : tour Prudent (sûr) ou À fond (plus vite, risque d'erreur).
// Ses voitures roulent avec leurs pneus de départ (Tendres = un peu plus vite) ; les rivales en Médiums. Sans Phaser.
import { TIRES } from './config.js';
import { teamSpeeds, PLAYER } from './race.js';

export const QUALI_MODES = {
  safe: { name: 'Prudent', gain: 0, risk: 0 },
  push: { name: 'À fond', gain: 0.012, risk: 0.3 },
};
const RIVAL = { gain: 0.016, risk: 0.1 }; // les rivales sont rodées au tour lancé : tu pars plutôt derrière, sauf pari réussi
const MISTAKE = 0.04, NOISE = 0.006, TIRE_K = 0.4; // en qualif, l'écart entre pneus compte moins (un seul tour)

/**
 * @param setup  réglages de course (raceSetup) : il faut talent
 * @param modes  ['safe' | 'push', …] pour tes voitures A et B
 * @returns [{ id, time, mistake }] du plus rapide au plus lent
 */
export function runQuali(cfg, setup, modes, rng) {
  const speeds = teamSpeeds(cfg, setup), res = [];
  for (let id = 0; id < cfg.TEAMS * cfg.PER_TEAM; id++) {
    const team = Math.floor(id / cfg.PER_TEAM), slot = id % cfg.PER_TEAM, mine = team === PLAYER;
    const m = mine ? QUALI_MODES[modes[slot]] || QUALI_MODES.safe : RIVAL;
    const grip = TIRES[mine ? setup.tires?.[slot] || 'medium' : 'medium'].grip * TIRE_K;
    const mistake = rng() < m.risk;
    const v = (speeds[team] + (setup.talent?.[id] || 0)) * (1 + grip) * (1 + m.gain + (rng() * 2 - 1) * NOISE - (mistake ? MISTAKE : 0));
    res.push({ id, time: cfg.LAP / v, mistake });
  }
  return res.sort((a, b) => a.time - b.time);
}
