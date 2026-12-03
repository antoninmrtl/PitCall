// Les écuries rivales donnent aussi des ordres, de façon simple et un peu hasardeuse :
// attaque quand elles sont collées derrière quelqu'un, défense quand un rival les menace et que l'équipière est devant.
import { standings } from './race.js';

export function rivalOrders(r) {
  const out = [], cfg = r.cfg, ranked = standings(r);
  if (r.t < 3) return out;
  for (let team = 1; team < cfg.TEAMS; team++) {
    // réflexe : une voiture attaquée par une autre écurie se défend (si l'écurie a l'énergie)
    for (let i = 0; i < ranked.length - 1; i++) {
      const c = ranked[i], b = ranked[i + 1];
      if (c.team === team && !c.finished && b.team !== team && r.t < b.attackUntil && c.s - b.s < cfg.MIN_GAP + 4 && r.t >= c.readyAt && r.rng() < 0.08) out.push({ car: c.id, kind: 'defend' });
    }
    if (r.rng() > 0.04) continue; // en moyenne une décision toutes les ~0,4 s par écurie
    for (let i = 0; i < ranked.length; i++) {
      const c = ranked[i];
      if (c.team !== team || c.finished) continue;
      const ahead = ranked[i - 1], behind = ranked[i + 1];
      if (ahead && ahead.team !== team && ahead.s - c.s < cfg.MIN_GAP + 6) { out.push({ car: c.id, kind: 'attack' }); break; }
      const mate = ranked.find((m) => m.team === team && m.id !== c.id);
      if (behind && behind.team !== team && c.s - behind.s < cfg.MIN_GAP + 4 && mate && mate.rank < c.rank) { out.push({ car: c.id, kind: 'defend' }); break; }
    }
  }
  return out;
}
