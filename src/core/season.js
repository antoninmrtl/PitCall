// Saison : 5 courses, points d'écurie et de pilotes, argent pour le garage, sponsors, puis intersaison.
// Sans Phaser. Le hasard passe par `rng` (fourni par l'appelant).
import { UPGRADES, CONFIG } from './config.js';
import { teamPoints, PLAYER } from './race.js';

// Pilotes inventés (index = id de voiture : écurie × 2 + voiture)
export const DRIVERS = ['Inès Varga', 'Tom Lacroix', 'Kai Moreno', 'Elio Sand', 'Mila Okafor', 'Rune Holt'];

export function createSeason(cfg, rng = Math.random, career = null) {
  return {
    cfg, year: career ? career.year + 1 : 1, raceIndex: 0,
    points: new Array(cfg.TEAMS).fill(0), driverPts: new Array(cfg.TEAMS * cfg.PER_TEAM).fill(0),
    money: career ? career.money : 80,
    levels: career ? { ...career.levels } : { engine: 0, aero: 0, battery: 0, tank: 0 },
    talent: Array.from({ length: cfg.TEAMS * cfg.PER_TEAM }, (_, i) => (rng() * 2 - 1) * cfg.DRIVER_SPREAD + (career?.talentBonus?.[i] || 0)),
    tires: ['medium', 'medium'], history: [], sponsor: null, past: career ? career.past : [],
    talentBonus: career?.talentBonus ? [...career.talentBonus] : new Array(cfg.TEAMS * cfg.PER_TEAM).fill(0), // stages de pilotage cumulés
  };
}

/** Réglages de la prochaine course pour createRace. */
export const raceSetup = (s) => ({ raceIndex: s.raceIndex, year: s.year, levels: s.levels, tires: s.tires, talent: s.talent });

// ---- sponsors : un objectif par course, choisi au garage ----
const SPONSORS = [
  { id: 'top4', name: 'Vélia Énergie', goal: 'Tes 2 voitures dans les 4 premières', pay: 70, ok: (r, m) => m.every((c) => c.finished && c.finished <= 4) },
  { id: 'passes', name: 'Orbis Pneus', goal: '4 dépassements ou plus', pay: 50, ok: (r, m) => m.reduce((a, c) => a + c.passes, 0) >= 4 },
  { id: 'podium', name: 'Nordwind', goal: 'Une voiture sur le podium', pay: 60, ok: (r, m) => m.some((c) => c.finished && c.finished <= 3) },
  { id: 'nostop', name: 'Kestrel Mobile', goal: 'Aucun arrêt au stand', pay: 80, ok: (r, m) => m.every((c) => c.finished && c.pits === 0) },
  { id: 'win', name: 'Halcyon', goal: 'Gagner la course', pay: 110, ok: (r, m) => m.some((c) => c.finished === 1) },
  { id: 'clean', name: 'Brume Café', goal: 'Aucune casse, 2 voitures à l’arrivée', pay: 35, ok: (r, m) => m.every((c) => c.finished) },
];
export function sponsorOffers(rng) {
  const a = [...SPONSORS].sort(() => rng() - 0.5);
  return a.slice(0, 2).map((s) => s.id);
}
export const sponsorById = (id) => SPONSORS.find((s) => s.id === id);

/** Enregistre la fin d'une course ; renvoie le bilan du joueur. */
export function endRace(season, race) {
  const pts = teamPoints(race), cfg = season.cfg;
  pts.forEach((p, i) => { season.points[i] += p; });
  race.finishOrder.forEach((id, i) => { season.driverPts[id] += cfg.POINTS[i] || 0; });
  if (race.best && race.cars[race.best.car].finished) season.driverPts[race.best.car] += 1; // meilleur tour : +1 aussi au pilote
  const mine = race.cars.filter((c) => c.team === PLAYER);
  const passes = mine.reduce((s, c) => s + c.passes, 0);
  const sp = season.sponsor ? sponsorById(season.sponsor) : null;
  const sponsorOk = sp ? sp.ok(race, mine) : false;
  const prize = pts[PLAYER] * cfg.MONEY_PER_POINT, passMoney = passes * cfg.MONEY_PER_PASS, sponsorMoney = sponsorOk ? sp.pay : 0;
  const money = prize + passMoney + sponsorMoney;
  season.money += money;
  const places = mine.map((c) => c.finished || 0);
  season.history.push({ pts: pts[PLAYER], places, order: race.finishOrder.slice(), out: race.cars.filter((c) => c.out).map((c) => c.id) });
  season.raceIndex++;
  season.sponsor = null;
  return { pts, money, prize, passMoney, sponsorMoney, sponsor: sp, sponsorOk, places, passes };
}

export const upgradeCost = (season, key) => season.cfg.UPGRADE_COST[season.levels[key]] ?? Infinity;

export function buyUpgrade(season, key) {
  const cost = upgradeCost(season, key);
  if (!UPGRADES[key] || season.levels[key] >= season.cfg.UPGRADE_MAX || season.money < cost) return false;
  season.money -= cost;
  season.levels[key]++;
  return true;
}

export const seasonOver = (season) => season.raceIndex >= season.cfg.RACES;
/** Place de l'écurie du joueur au championnat (1 = champion). */
export const championshipRank = (season) => 1 + season.points.filter((p, i) => i !== PLAYER && p > season.points[PLAYER]).length;

/** Classement des pilotes : [{ id, pts }] du premier au dernier. */
export const driverStandings = (season) => season.driverPts.map((pts, id) => ({ id, pts })).sort((a, b) => b.pts - a.pts);

// ---- intersaison : on garde une partie du garage et on choisit un renfort ----
export const OFFSEASON = [
  { id: 'driver', name: 'Stage de pilotage', desc: `Tes deux pilotes gagnent +${String(CONFIG.STAGE).replace('.', ',')} m/s de talent, cumulable d'une saison à l'autre` },
  { id: 'sponsor', name: 'Gros sponsor', desc: `+${CONFIG.BIG_SPONSOR} € pour démarrer la saison` },
  { id: 'rnd', name: "Bureau d'études", desc: `Tu gardes tout ton garage (sinon ${Math.round(CONFIG.CARRY * 100)} % des niveaux)` },
];

/** Prépare la carrière pour la saison suivante (choice = id d'OFFSEASON). */
export function nextCareer(season, choice) {
  const rank = championshipRank(season);
  const keep = choice === 'rnd' ? season.cfg.RND_KEEP : season.cfg.CARRY;
  const levels = Object.fromEntries(Object.entries(season.levels).map(([k, v]) => [k, Math.floor(v * keep)]));
  const talentBonus = season.talent.map((_, i) => (season.talentBonus?.[i] || 0) + (choice === 'driver' && i < 2 ? season.cfg.STAGE : 0));
  return {
    year: season.year, levels, talentBonus,
    money: Math.floor(season.money * 0.5) + (choice === 'sponsor' ? season.cfg.BIG_SPONSOR : 0) + [120, 70, 40][rank - 1],
    past: [...season.past, { year: season.year, rank, pts: season.points[PLAYER] }],
  };
}
