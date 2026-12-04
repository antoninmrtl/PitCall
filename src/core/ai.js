// Les écuries rivales donnent aussi des ordres, de façon simple et un peu hasardeuse :
// attaque quand elles sont collées derrière quelqu'un, défense quand un rival les menace,
// économie quand le moteur chauffe, et un plan de pneus choisi au départ (avec ou sans arrêt).
import { standings, running } from './race.js';

const PLANS = [
  { start: 'hard', stopTread: 0, next: null },          // sans arrêt
  { start: 'medium', stopTread: 0.22, next: 'soft' },   // un arrêt au milieu
  { start: 'soft', stopTread: 0.18, next: 'medium' },   // tendre, puis médium
];

export function rivalPlan(rng) { return { ...PLANS[Math.floor(rng() * PLANS.length)] }; }

export function rivalOrders(r) {
  const out = [], cfg = r.cfg, ranked = standings(r);
  if (r.t < 3) return out;
  for (const c of r.cars) { // aileron cassé : on rentre le réparer (pas tout de suite, le temps que le stand se prépare)
    if (!c.plan || !c.wing || !running(c) || c.pit || c.pitReq || r.total - c.s < cfg.LAP * 0.8 || r.rng() > 0.02) continue;
    out.push({ car: c.id, kind: 'pit', tire: c.tire === 'wet' ? 'wet' : !c.pits && c.plan.next ? c.plan.next : c.tread < 0.6 ? 'medium' : c.tire });
  }
  for (const c of r.cars) { // arrêts au stand prévus
    if (!c.plan || !running(c) || c.pit || c.pitReq || c.pits) continue;
    if (c.plan.stopTread && c.tire !== 'wet' && c.tread < c.plan.stopTread && r.total - c.s > cfg.LAP * 0.9) out.push({ car: c.id, kind: 'pit', tire: c.plan.next });
  }
  if (r.rain?.said) for (const c of r.cars) { // pluie : les rivaux passent en pneus Pluie, chacun à son moment
    if (!c.plan || !running(c) || c.pit || c.pitReq || c.tire === 'wet' || r.total - c.s < cfg.LAP * 0.8) continue;
    if ((r.wet || 0) > 0.15 + (c.id % 3) * 0.25 && r.rng() < 0.03) out.push({ car: c.id, kind: 'pit', tire: 'wet' });
  }
  for (let team = 1; team < cfg.TEAMS; team++) {
    // réflexe : une voiture attaquée par une autre écurie se défend (si l'écurie a l'énergie)
    for (let i = 0; i < ranked.length - 1; i++) {
      const c = ranked[i], b = ranked[i + 1];
      if (c.team === team && running(c) && !c.pit && b.team !== team && r.t < b.attackUntil && c.s - b.s < cfg.MIN_GAP + 4 && r.t >= c.readyAt && r.rng() < 0.005) out.push({ car: c.id, kind: 'defend' });
    }
    if (r.rng() > 0.04) continue; // en moyenne une décision toutes les ~0,4 s par écurie
    for (let i = 0; i < ranked.length; i++) {
      const c = ranked[i];
      if (c.team !== team || !running(c) || c.pit) continue;
      if (c.heat > 0.6) { out.push({ car: c.id, kind: 'eco' }); break; } // moteur chaud : on lève le pied
      const ahead = ranked[i - 1], behind = ranked[i + 1];
      if (ahead && running(ahead) && !ahead.pit && ahead.team !== team && ahead.s - c.s < cfg.MIN_GAP + 6 && c.heat < 0.5) { out.push({ car: c.id, kind: 'attack' }); break; }
      const mate = ranked.find((m) => m.team === team && m.id !== c.id);
      if (behind && behind.team !== team && c.s - behind.s < cfg.MIN_GAP + 4 && mate && mate.rank < c.rank) { out.push({ car: c.id, kind: 'defend' }); break; }
    }
  }
  return out;
}
