// Outil : nombre moyen de drapeaux jaunes et de voitures de sécurité par course (node tools/yellow-stats.mjs 100)
import { CONFIG } from '../src/core/config.js';
import { createRace, step } from '../src/core/race.js';
import { makeRng } from '../src/core/rng.js';
import { buildTrack, speedProfile, TRACK_IDS } from '../src/core/track.js';
const N = +process.argv[2] || 100; let y = 0, sc = 0;
for (let k = 0; k < N; k++) {
  const r = createRace(makeRng(k + 1), CONFIG, { raceIndex: 2, year: 1, levels: { engine: 1, aero: 1, battery: 1, tank: 1 } });
  r.profile = speedProfile(buildTrack(TRACK_IDS[k % TRACK_IDS.length]));
  for (const c of r.cars) c.react = 0.3;
  for (let i = 0; i < 20000 && !r.over; i++) for (const e of step(r, 1 / 60)) { if (e.type === 'yellow') y++; if (e.type === 'scStart') sc++; }
}
console.log({ yellow: (y / N).toFixed(2), sc: (sc / N).toFixed(2) });
