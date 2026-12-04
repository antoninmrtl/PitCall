// Outil : ailerons cassés par course, et ce que coûte de ne pas réparer. node tools/wing-stats.mjs 80
import { CONFIG } from '../src/core/config.js';
import { createRace, step, requestPit } from '../src/core/race.js';
import { makeRng } from '../src/core/rng.js';
import { buildTrack, speedProfile, TRACK_IDS } from '../src/core/track.js';
const N = +process.argv[2] || 80;
let wings = 0;
for (const fix of [null, false, true]) {
  let place = 0, n = 0;
  for (let k = 0; k < N; k++) {
    const r = createRace(makeRng(k + 3), CONFIG, { raceIndex: 2, year: 1, levels: { engine: 1, aero: 1, battery: 1, tank: 1 } });
    r.profile = speedProfile(buildTrack(TRACK_IDS[k % TRACK_IDS.length]));
    for (const c of r.cars) c.react = 0.3;
    const A = r.cars.find((c) => c.team === 0);
    r.cars.find((c) => c.team === 0).wingAt = 20; // aileron de A cassé à 20 s, pour mesurer
    for (let i = 0; i < 30000 && !r.over; i++) {
      for (const e of step(r, 1 / 60)) if (e.type === 'wing' && fix === null) wings++;
      if (fix !== null && r.t > 20 && !A.done) { A.wing = true; A.done = true; }
      if (fix && A.wing && !A.pitReq && !A.pit) requestPit(r, A.id, 'medium');
    }
    place += A.finished || 7; n++;
  }
  console.log(fix === null ? 'sans dégât' : fix ? 'A répare au stand' : "A garde l'aileron cassé", 'place moy.', (place / n).toFixed(2));
}
console.log('ailerons cassés par course (toutes voitures)', (wings / N).toFixed(2));
