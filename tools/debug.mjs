// Outil de réglage : abandons, arrêts et temps perdu au stand, par écurie (rivales seules, joueur passif).
import { CONFIG } from '../src/core/config.js';
import { createRace, step } from '../src/core/race.js';
import { makeRng } from '../src/core/rng.js';
const tires = process.argv[2] || 'medium';
let outs = [0, 0, 0], pits = [0, 0, 0], pts = [0, 0, 0], N = 200, t = 0;
const byPlan = {};
for (let s = 0; s < N; s++) {
  const r = createRace(makeRng(s), CONFIG, { raceIndex: 2, levels: { engine: 0, aero: 0, battery: 0, tank: 0 }, tires: [tires, tires] });
  while (!r.over && r.t < 400) step(r, 1 / 30);
  t += r.t;
  for (const c of r.cars) { outs[c.team] += c.out; pits[c.team] += c.pits; }
  r.finishOrder.forEach((id, i) => { const c = r.cars[id]; pts[c.team] += CONFIG.POINTS[i]; if (c.plan) { const k = c.plan.start; byPlan[k] = byPlan[k] || [0, 0]; byPlan[k][0] += CONFIG.POINTS[i]; byPlan[k][1]++; } });
}
console.log({ tires, outsPerRace: outs.map((x) => (x / N).toFixed(2)), pitsPerRace: pits.map((x) => (x / N).toFixed(2)), ptsPerRace: pts.map((x) => (x / N).toFixed(1)), dur: (t / N).toFixed(0) });
console.log('points moyens par voiture rivale selon son plan :', Object.fromEntries(Object.entries(byPlan).map(([k, [p, n]]) => [k, (p / n).toFixed(2)])));
