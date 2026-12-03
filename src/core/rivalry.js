// Rivalité : avant chaque course, un pilote adverse est désigné. Finir devant lui avec au moins
// une de tes voitures rapporte une prime. Sans Phaser.
import { PLAYER } from './race.js';

export const RIVAL_PAY = 30;
const isMine = (id) => Math.floor(id / 2) === PLAYER;

/** { id, why } : celui qui a fini juste devant ta meilleure voiture la dernière fois, sinon le plus fort au championnat. */
export function pickRival(season) {
  const h = season.history[season.history.length - 1];
  if (h) {
    const best = h.order.findIndex(isMine);
    const prev = season.rival?.id, cands = h.order.slice(0, best < 0 ? h.order.length : best).reverse().filter((id) => !isMine(id));
    const ahead = cands.find((id) => id !== prev) ?? (prev === undefined ? cands[0] : undefined);
    if (ahead !== undefined) return { id: ahead, why: 'Il t’a devancé à la dernière course' };
  }
  const ids = season.driverPts.map((_, id) => id).filter((id) => !isMine(id));
  ids.sort((a, b) => season.driverPts[b] - season.driverPts[a] || season.talent[b] - season.talent[a]);
  const pick = ids.find((id) => id !== season.rival?.id) ?? ids[0];
  return { id: pick, why: season.history.length ? 'Le mieux classé des adversaires' : 'Le plus rapide des adversaires' };
}

/** Une de tes voitures a-t-elle fini devant le rival ? */
export function rivalBeaten(race, rivalId) {
  const rc = race.cars[rivalId], mine = race.cars.filter((c) => c.team === PLAYER && c.finished);
  return mine.some((c) => !rc.finished || c.finished < rc.finished);
}
