// Statistiques rapides de course sur les vrais circuits : durée, dépassements, accidents, voiture de sécurité.
// node tools/race-stats.mjs [nombre de courses]
import { CONFIG } from '../src/core/config.js';
import { createRace, step } from '../src/core/race.js';
import { makeRng } from '../src/core/rng.js';
import { buildTrack, speedProfile, TRACK_IDS } from '../src/core/track.js';
const N = +process.argv[2] || 60;
const sum = { dur: 0, passes: 0, crashes: 0, sc: 0, overlap: 0, vmin: Infinity, vmax: 0 };
for (let s = 0; s < N; s++) {
  const r = createRace(makeRng(s), CONFIG, { raceIndex: 2, levels: { engine: 0, aero: 0, battery: 0, tank: 0 }, tires: ['medium', 'medium'] });
  r.profile = speedProfile(buildTrack(TRACK_IDS[s % TRACK_IDS.length]));
  while (!r.over && r.t < 400) {
    const ev = step(r, 1 / 60) || [];
    for (const e of (r.lastEvents || ev)) { if (e.type === 'pass') sum.passes++; if (e.type === 'crash') sum.crashes++; if (e.type === 'scStart') sum.sc++; }
    if (r.t > 5) for (const c of r.cars) if (!c.out && !c.pit && !c.finished) { sum.vmin = Math.min(sum.vmin, c.v); sum.vmax = Math.max(sum.vmax, c.v); }
    const live = r.cars.filter((c) => !c.out && !c.pit && !c.finished).sort((a, b) => b.s - a.s);
    for (let i = 1; i < live.length; i++) if (live[i - 1].s - live[i].s < 2.9 && live[i].duel == null && live[i - 1].duel == null) sum.overlap++;
  }
  sum.dur += r.t;
}
console.log({ dur: (sum.dur / N).toFixed(1), passes: (sum.passes / N).toFixed(1), crashes: (sum.crashes / N).toFixed(2), sc: (sum.sc / N).toFixed(2), overlapFrames: sum.overlap, vmin: sum.vmin.toFixed(1), vmax: sum.vmax.toFixed(1) });
