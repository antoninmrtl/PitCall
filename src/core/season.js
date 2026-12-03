// Saison : 5 courses, points d'écurie cumulés, argent pour le garage. Sans Phaser.
import { UPGRADES } from './config.js';
import { teamPoints, PLAYER } from './race.js';

export function createSeason(cfg) {
  return { cfg, raceIndex: 0, points: new Array(cfg.TEAMS).fill(0), money: 0, levels: { engine: 0, aero: 0, battery: 0, tank: 0 }, tires: ['medium', 'medium'], history: [] };
}

/** Enregistre la fin d'une course ; renvoie { pts, money, places } du joueur. */
export function endRace(season, race) {
  const pts = teamPoints(race);
  pts.forEach((p, i) => { season.points[i] += p; });
  const mine = race.cars.filter((c) => c.team === PLAYER);
  const passes = mine.reduce((s, c) => s + c.passes, 0);
  const money = pts[PLAYER] * season.cfg.MONEY_PER_POINT + passes * season.cfg.MONEY_PER_PASS;
  season.money += money;
  const places = mine.map((c) => c.finished);
  season.history.push({ pts: pts[PLAYER], places });
  season.raceIndex++;
  return { pts, money, places, passes };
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
