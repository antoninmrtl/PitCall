// Simulation avant le rendu : des saisons entières, stratégies paresseuses contre stratégies réfléchies.
// Lancer : node tools/simulate.js [nombre de saisons]
import { CONFIG, UPGRADES } from '../src/core/config.js';
import { createRace, step, order, standings, PLAYER } from '../src/core/race.js';
import { createSeason, endRace, buyUpgrade, upgradeCost, championshipRank } from '../src/core/season.js';

function makeRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const DT = 1 / 30, REACT = 0.3;
const mine = (r) => r.cars.filter((c) => c.team === PLAYER && !c.finished);

const strategies = {
  'Ne rien faire': () => {},
  'Attaque A dès que possible': (r) => order(r, mine(r)[0]?.id, 'attack'),
  'Alterner A et B': (r) => { const m = mine(r); if (m.length) order(r, m[Math.floor(r.t / 4) % m.length].id, 'attack'); },
  'Attaque au contact': (r) => attackAtContact(r),
  'Stratège (attaque + défense)': (r) => {
    const ranked = standings(r);
    // lit l'énergie des rivales : attaque surtout celle qui ne peut plus se défendre
    const weak = (a) => r.energy[a.team] < CONFIG.DEFEND_COST;
    for (const c of mine(r)) { const a = ranked[ranked.indexOf(c) - 1]; if (a && a.team !== PLAYER && weak(a) && a.s - c.s < CONFIG.MIN_GAP + 6) { order(r, c.id, 'attack'); return; } }
    // défense : un rival collé derrière moi vient d'attaquer → je bloque
    for (const c of mine(r)) {
      const i = ranked.indexOf(c), behind = ranked[i + 1], mate = ranked.find((m) => m.team === PLAYER && m.id !== c.id);
      if (behind && behind.team !== PLAYER && c.s - behind.s < CONFIG.MIN_GAP + 4 && r.t < behind.attackUntil) { order(r, c.id, 'defend'); return; } // on m'attaque : je bloque
    }
    attackAtContact(r);
    // énergie presque pleine : ne pas la gaspiller, rapprocher la voiture la plus proche d'un rival
    if (r.energy[PLAYER] > r.energyMax[PLAYER] - 15) {
      const m = mine(r).map((c) => ({ c, a: ranked[ranked.indexOf(c) - 1] })).filter((x) => x.a && x.a.team !== PLAYER).sort((x, y) => (x.a.s - x.c.s) - (y.a.s - y.c.s))[0];
      if (m) order(r, m.c.id, 'attack');
    }
  },
};

function attackAtContact(r) {
  const ranked = standings(r);
  // la voiture la mieux placée pour doubler un rival tout de suite
  const cands = mine(r).filter((c) => { const a = ranked[ranked.indexOf(c) - 1]; return a && a.team !== PLAYER && a.s - c.s < CONFIG.MIN_GAP + 6 && r.t >= a.defendUntil; });
  cands.sort((a, b) => a.rank - b.rank);
  if (cands[0]) order(r, cands[0].id, 'attack');
}

function playSeason(name, seed) {
  const rng = makeRng(seed), season = createSeason(CONFIG);
  let racePts = 0;
  for (let k = 0; k < CONFIG.RACES; k++) {
    const r = createRace(rng, CONFIG, { raceIndex: season.raceIndex, levels: season.levels });
    let next = 0;
    while (!r.over && r.t < 300) { if (r.t >= next) { strategies[name](r); next = r.t + REACT; } step(r, DT); }
    racePts += endRace(season, r).pts[PLAYER];
    // garage : achète le moins cher d'abord (même règle pour toutes les stratégies)
    for (;;) { const key = Object.keys(UPGRADES).sort((a, b) => upgradeCost(season, a) - upgradeCost(season, b))[0]; if (!buyUpgrade(season, key)) break; }
  }
  return { pts: racePts, rank: championshipRank(season), time: 0 };
}

const N = Number(process.argv[2]) || 200;
console.log(`${N} saisons de ${CONFIG.RACES} courses par stratégie\n`);
console.log('Stratégie                        | Points/saison | Titres | Place moy.');
for (const name of Object.keys(strategies)) {
  const res = Array.from({ length: N }, (_, i) => playSeason(name, 7000 + i));
  const avg = (f) => res.reduce((s, x) => s + f(x), 0) / N;
  console.log(`${name.padEnd(32)} | ${avg((x) => x.pts).toFixed(1).padStart(13)} | ${(avg((x) => (x.rank === 1 ? 1 : 0)) * 100).toFixed(0).padStart(5)} % | ${avg((x) => x.rank).toFixed(2)}`);
}
// durée d'une course
const r = createRace(makeRng(1), CONFIG, { raceIndex: 0, levels: { engine: 0, aero: 0, battery: 0, tank: 0 } });
while (!r.over) step(r, DT);
console.log(`\nDurée d'une course : ${r.t.toFixed(0)} s`);
