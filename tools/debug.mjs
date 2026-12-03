// Outil de réglage : mesure l'effet des attaques au contact (dépassements gagnés/perdus).
import { CONFIG } from '../src/core/config.js';
import { createRace, step, order, standings, PLAYER } from '../src/core/race.js';
function makeRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
for (const strat of ['none', 'contact']) {
  let att = 0, ok = 0, defBlocked = 0, myPass = 0, lost = 0; const fin = [];
  for (let s = 0; s < 50; s++) {
    const r = createRace(makeRng(s), CONFIG, { raceIndex: 0, levels: { engine: 0, aero: 0, battery: 0, tank: 0 } });
    let next = 0;
    while (!r.over && r.t < 300) {
      if (strat === 'contact' && r.t >= next) {
        next = r.t + 0.3; const ranked = standings(r);
        for (const c of r.cars.filter((x) => x.team === PLAYER && !x.finished)) {
          const a = ranked[ranked.indexOf(c) - 1];
          if (a && a.team !== PLAYER && a.s - c.s < 13) { att++; if (order(r, c.id, 'attack')) { ok++; if (r.t < a.defendUntil) defBlocked++; } break; }
        }
      }
      for (const e of step(r, 1 / 30)) if (e.type === 'pass') {
        if (r.cars[e.car].team === PLAYER && r.cars[e.over].team !== PLAYER) myPass++;
        if (r.cars[e.over].team === PLAYER && r.cars[e.car].team !== PLAYER) lost++;
      }
    }
    fin.push(...r.cars.filter((c) => c.team === PLAYER).map((c) => c.finished));
  }
  console.log(strat, { att, ok, defBlocked, myPass, lost, avgPlace: (fin.reduce((a, b) => a + b) / fin.length).toFixed(2) });
}
