// Efficacité de l'Attaque : ta voiture A juste derrière une autre (8 à 20 m), dépasse-t-elle en 6 s ?
// node tools/attack-test.mjs
import { CONFIG } from '../src/core/config.js';
import { createRace, step, order, standings, PLAYER } from '../src/core/race.js';
import { makeRng } from '../src/core/rng.js';
import { buildTrack, speedProfile, TRACK_IDS } from '../src/core/track.js';
function trial(seed, mode) {
  const r = createRace(makeRng(seed), CONFIG, { raceIndex: 2, levels: { engine: 0, aero: 0, battery: 0, tank: 0 }, tires: ['medium', 'medium'] });
  r.profile = speedProfile(buildTrack(TRACK_IDS[seed % 4]));
  while (r.t < 25) step(r, 1 / 60);
  const a = r.cars.find((c) => c.team === PLAYER && c.slot === 0), ahead = standings(r)[standings(r).indexOf(a) - 1];
  if (!ahead || ahead.s - a.s > 20 || ahead.s - a.s < 6 || ahead.team === PLAYER || r.sc) return null;
  r.energy[PLAYER] = 100; r.energy[ahead.team] = 100; a.readyAt = 0; ahead.readyAt = 0;
  if (mode !== 'none') order(r, a.id, 'attack');
  if (mode === 'attack') ahead.readyAt = r.t + 6; // l'adversaire ne réagit pas
  if (mode === 'aiReact') {} // l'IA réagit comme en course
  if (mode === 'vsDef') { order(r, ahead.id, 'defend'); ahead.readyAt = r.t + 6; } // l'IA ne remplace pas la défense pendant l'essai
  const t0 = r.t;
  while (r.t < t0 + 6) step(r, 1 / 60);
  return a.s > ahead.s ? 1 : 0;
}
for (const mode of ['none', 'attack', 'aiReact', 'vsDef']) {
  let n = 0, ok = 0;
  for (let s = 0; s < 600 && n < 120; s++) { const x = trial(s, mode); if (x !== null) { n++; ok += x; } }
  console.log(mode, `${Math.round((ok / n) * 100)} % de dépassements réussis (${n} essais)`);
}
