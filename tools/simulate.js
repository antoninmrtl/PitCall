// Simulation avant le rendu : des saisons entières, stratégies paresseuses contre stratégies réfléchies.
// Lancer : node tools/simulate.js [nombre de saisons]
import { CONFIG, UPGRADES, TIRES } from '../src/core/config.js';
import { createRace, step, order, standings, PLAYER, requestPit, running } from '../src/core/race.js';
import { createSeason, endRace, buyUpgrade, upgradeCost, championshipRank, raceSetup, nextCareer } from '../src/core/season.js';

function makeRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Essais rapides sans toucher config.js : CFG="ENERGY_REGEN=3,BASE_SPEED=33.2"  UPG="aero=0.5"  TIRE="soft.life=24"
for (const kv of (process.env.CFG || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); CONFIG[k] = Number(v); }
for (const kv of (process.env.UPG || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); UPGRADES[k].per = Number(v); }
for (const kv of (process.env.TIRE || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); const [t, f] = k.split('.'); TIRES[t][f] = Number(v); }
const DT = 1 / 30, REACT = 0.3;
const mine = (r) => r.cars.filter((c) => c.team === PLAYER && running(c) && !c.pit);
const cool = (r) => mine(r).filter((c) => c.heat < 0.62);
// arrêt quand la gomme est presque finie, s'il reste au moins un tour
const pitWhenWorn = (r, tire, at = 0.1) => { for (const c of mine(r)) if (!c.pits && !c.pitReq && c.tread < at && r.total - c.s > r.cfg.LAP) requestPit(r, c.id, tire); };

const strategies = {
  'Ne rien faire (médium)': { tires: ['medium', 'medium'], play: () => {} },
  'Ne rien faire (dure)': { tires: ['hard', 'hard'], play: () => {} },
  'Rien sauf 1 arrêt (tendre)': { tires: ['soft', 'soft'], play: (r) => pitWhenWorn(r, 'medium', 0.2) },
  'Contact + 1 arrêt (tendre)': { tires: ['soft', 'soft'], play: (r) => { pitWhenWorn(r, 'medium', 0.2); attackAtContact(r, cool(r)); } },
  'Attaque A en boucle': { tires: ['medium', 'medium'], play: (r) => order(r, mine(r)[0]?.id, 'attack') },
  'Attaque au contact': { tires: ['medium', 'medium'], play: (r) => attackAtContact(r, mine(r)) },
  'Contact + moteur surveillé': { tires: ['medium', 'medium'], play: (r) => { attackAtContact(r, cool(r)); ecoIfHot(r); } },
  'Stratège (tendre + 1 arrêt)': { tires: ['soft', 'soft'], play: (r) => { pitWhenWorn(r, 'medium', 0.2); smart(r); } },
  'Stratège (médium + 1 arrêt)': { tires: ['medium', 'medium'], play: (r) => { pitWhenWorn(r, 'soft', 0.2); smart(r); } },
  'Stratège (tendre tôt > médium)': { tires: ['soft', 'soft'], play: (r) => { pitWhenWorn(r, 'medium', 0.55); smart(r); } },
  'Stratège (tendre tôt > tendre)': { tires: ['soft', 'soft'], play: (r) => { pitWhenWorn(r, 'soft', 0.55); smart(r); } },
  'Stratège (tendre tôt > dure)': { tires: ['soft', 'soft'], play: (r) => { pitWhenWorn(r, 'hard', 0.55); smart(r); } },
  'Stratège (médium tôt > tendre)': { tires: ['medium', 'medium'], play: (r) => { pitWhenWorn(r, 'soft', 0.6); smart(r); } },
  'Stratège (médium tôt > médium)': { tires: ['medium', 'medium'], play: (r) => { pitWhenWorn(r, 'medium', 0.6); smart(r); } },
  'Stratège (dure, sans arrêt)': { tires: ['hard', 'hard'], play: (r) => smart(r) },
};

function ecoIfHot(r) { for (const c of mine(r)) if (c.heat > 0.62 && r.t >= c.readyAt) { order(r, c.id, 'eco'); return; } }

function smart(r) {
  const ranked = standings(r), weak = (a) => r.energy[a.team] < CONFIG.DEFEND_COST;
  for (const c of cool(r)) { const a = ranked[ranked.indexOf(c) - 1]; if (a && a.team !== PLAYER && !a.pit && weak(a) && a.s - c.s < CONFIG.MIN_GAP + 6) { order(r, c.id, 'attack'); return; } }
  for (const c of mine(r)) {
    const behind = ranked[ranked.indexOf(c) + 1];
    if (behind && behind.team !== PLAYER && c.s - behind.s < CONFIG.MIN_GAP + 4 && r.t < behind.attackUntil) { order(r, c.id, 'defend'); return; }
  }
  attackAtContact(r, cool(r));
  ecoIfHot(r);
}

function attackAtContact(r, cars) {
  const ranked = standings(r);
  // la voiture la mieux placée pour doubler un rival tout de suite
  const cands = cars.filter((c) => { const a = ranked[ranked.indexOf(c) - 1]; return a && a.team !== PLAYER && a.s - c.s < CONFIG.MIN_GAP + 6 && r.t >= a.defendUntil; });
  cands.sort((a, b) => a.rank - b.rank);
  if (cands[0]) order(r, cands[0].id, 'attack');
}

function playSeason(name, seed) {
  const rng = makeRng(seed), season = createSeason(CONFIG, rng);
  let racePts = 0, broken = 0, pits = 0;
  for (let k = 0; k < CONFIG.RACES; k++) {
    const r = createRace(rng, CONFIG, { ...raceSetup(season), tires: strategies[name].tires });
    let next = 0;
    while (!r.over && r.t < 300) { if (r.t >= next) { strategies[name].play(r); next = r.t + REACT; } step(r, DT); }
    racePts += endRace(season, r).pts[PLAYER];
    broken += r.cars.filter((c) => c.team === PLAYER && c.out).length; pits += r.cars.filter((c) => c.team === PLAYER).reduce((a, c) => a + c.pits, 0);
    // garage : achète le moins cher d'abord (même règle pour toutes les stratégies)
    for (;;) { const key = process.env.UP === 'none' ? null : process.env.UP || Object.keys(UPGRADES).sort((a, b) => upgradeCost(season, a) - upgradeCost(season, b))[0]; if (!key || !buyUpgrade(season, key)) break; }
  }
  return { pts: racePts, rank: championshipRank(season), broken, pits };
}

const N = Number(process.argv[2]) || 200;
console.log(`${N} saisons de ${CONFIG.RACES} courses par stratégie\n`);
console.log('Stratégie                        | Points/saison | Titres | Place moy. | Casses/saison | Arrêts/saison');
for (const name of Object.keys(strategies).filter((n) => !process.env.S || process.env.S.split(',').some((k) => n.includes(k)))) {
  const res = Array.from({ length: N }, (_, i) => playSeason(name, 7000 + i));
  const avg = (f) => res.reduce((s, x) => s + f(x), 0) / N;
  console.log(`${name.padEnd(32)} | ${avg((x) => x.pts).toFixed(1).padStart(13)} | ${(avg((x) => (x.rank === 1 ? 1 : 0)) * 100).toFixed(0).padStart(5)} % | ${avg((x) => x.rank).toFixed(2).padStart(10)} | ${avg((x) => x.broken).toFixed(2).padStart(13)} | ${avg((x) => x.pits).toFixed(1)}`);
}
// durée moyenne d'une course (10 graines, stratégie « ne rien faire »)
let dur = 0;
for (let i = 1; i <= 10; i++) { const r = createRace(makeRng(i), CONFIG, { raceIndex: 2, levels: { engine: 0, aero: 0, battery: 0, tank: 0 } }); while (!r.over && r.t < 300) step(r, DT); dur += r.t / 10; }
console.log(`\nDurée moyenne d'une course : ${dur.toFixed(0)} s`);

// Intersaison : CAREER=1 node tools/simulate.js 40  → 4 saisons à la suite avec Stratège, pour chaque choix de l'intersaison
if (process.env.CAREER) {
  const strat = strategies['Stratège (tendre + 1 arrêt)'];
  console.log('\nCarrière (Stratège, 4 saisons) : titres % par saison selon le choix d\'intersaison');
  for (const choice of ['driver', 'sponsor', 'rnd']) {
    const titles = [0, 0, 0, 0], pts = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const rng = makeRng(9000 + i);
      let career = null;
      for (let y = 0; y < 4; y++) {
        const season = createSeason(CONFIG, rng, career);
        for (let k = 0; k < CONFIG.RACES; k++) {
          const r = createRace(rng, CONFIG, { ...raceSetup(season), tires: strat.tires });
          let next = 0;
          while (!r.over && r.t < 300) { if (r.t >= next) { strat.play(r); next = r.t + REACT; } step(r, DT); }
          pts[y] += endRace(season, r).pts[PLAYER];
          for (;;) { const key = Object.keys(UPGRADES).sort((a, b) => upgradeCost(season, a) - upgradeCost(season, b))[0]; if (!buyUpgrade(season, key)) break; }
        }
        if (championshipRank(season) === 1) titles[y]++;
        career = nextCareer(season, choice);
      }
    }
    console.log(`${choice.padEnd(8)} | ${titles.map((t, y) => `S${y + 1}: ${(t / N * 100).toFixed(0).padStart(3)} % (${(pts[y] / N).toFixed(0)} pts)`).join(' | ')}`);
  }
}
