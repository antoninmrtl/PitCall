// Outil : course sous la pluie, le joueur passe (ou non) en pneus Pluie. node tools/rain-stats.mjs 60
import { CONFIG } from '../src/core/config.js';
import { createRace, step, requestPit, standings } from '../src/core/race.js';
import { applyEvent } from '../src/core/events.js';
import { makeRng } from '../src/core/rng.js';
import { buildTrack, speedProfile, TRACK_IDS } from '../src/core/track.js';
const N = +process.argv[2] || 60;
for (const mode of ['reste sur le sec', 'pneus Pluie à l\'annonce', 'pneus Pluie quand il pleut']) {
  let place = 0, crash = 0, punct = 0;
  for (let k = 0; k < N; k++) {
    const r = createRace(makeRng(k + 7), CONFIG, { raceIndex: 2, year: 1, levels: { engine: 1, aero: 1, battery: 1, tank: 1 } });
    r.profile = speedProfile(buildTrack(TRACK_IDS[k % TRACK_IDS.length])); applyEvent(r, 'rain');
    for (const c of r.cars) c.react = 0.3;
    for (let i = 0; i < 30000 && !r.over; i++) {
      for (const e of step(r, 1 / 60)) { if (e.type === 'crash' && r.cars[e.car].team === 0) crash++; if (e.type === 'puncture' && r.cars[e.car].team === 0) punct++; }
      const go = mode.includes('annonce') ? r.rain.said : mode.includes('quand') ? r.wet > 0.3 : false;
      if (go) for (const c of r.cars) if (c.team === 0 && c.tire !== 'wet' && !c.pitReq && !c.pit) requestPit(r, c.id, 'wet');
    }
    for (const c of r.cars) if (c.team === 0) place += (c.finished || 7);
  }
  console.log(mode.padEnd(28), 'place moy.', (place / N / 2).toFixed(2), 'accidents', (crash / N).toFixed(2), 'crevaisons', (punct / N).toFixed(2));
}
