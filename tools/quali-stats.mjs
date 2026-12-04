// Qualifs : place moyenne de départ de tes voitures selon le pneu et le mode, sur toute une saison.
// node tools/quali-stats.mjs
import { CONFIG } from '../src/core/config.js';
import { runQuali } from '../src/core/quali.js';
import { createSeason } from '../src/core/season.js';
import { makeRng } from '../src/core/rng.js';
const N = 400;
for (const tire of ['soft', 'medium', 'hard']) for (const mode of ['safe', 'push']) {
  const out = [];
  for (const ri of [0, 2, 4]) {
    let sum = 0, pole = 0;
    for (let k = 0; k < N; k++) {
      const rng = makeRng(k * 7 + ri), s = createSeason(CONFIG, rng);
      const q = runQuali(CONFIG, { raceIndex: ri, year: 1, levels: { engine: Math.floor(ri / 2), aero: 0, battery: 0, tank: 0 }, tires: [tire, tire], talent: s.talent }, [mode, mode], rng);
      q.forEach((r, i) => { if (r.id < 2) { sum += i + 1; if (!i) pole++; } });
    }
    out.push(`course ${ri + 1}: ${(sum / N / 2).toFixed(2)} (pole ${Math.round(pole / N * 100)}%)`);
  }
  console.log(tire.padEnd(6), mode.padEnd(4), out.join('  '));
}
