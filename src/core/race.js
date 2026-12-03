// Une course, sans Phaser. Les voitures roulent seules sur une ligne de LAPS × LAP mètres.
// Le joueur ne pilote pas : il dépense l'énergie partagée de son écurie en ordres (Attaque, Défense)
// pour l'une ou l'autre de ses deux voitures. Tout le hasard passe par `rng`.
import { rivalOrders } from './ai.js';

export const PLAYER = 0; // l'écurie du joueur

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/**
 * @param rng   hasard reproductible
 * @param cfg   CONFIG
 * @param setup { raceIndex, levels: {engine, aero, battery, tank}, drivers?: [...] }
 */
export function createRace(rng, cfg, setup) {
  const lv = setup.levels;
  const teamSpeed = [
    cfg.BASE_SPEED * (1 + 0.013 * lv.engine),
    ...cfg.RIVAL_SPEED.map((v) => v + cfg.RIVAL_GROWTH * setup.raceIndex),
  ];
  const cars = [];
  for (let team = 0; team < cfg.TEAMS; team++) {
    for (let k = 0; k < cfg.PER_TEAM; k++) {
      cars.push({
        id: cars.length, team, slot: k, // slot 0 = voiture A, 1 = voiture B
        base: teamSpeed[team] + (rng() * 2 - 1) * cfg.DRIVER_SPREAD,
        s: 0, v: 0, form: 0, pass: 0, finished: 0, rank: 0,
        attackUntil: 0, defendUntil: 0, readyAt: 0, passes: 0, lane: 0, wear: 0,
      });
    }
  }
  // grille au hasard ; le joueur part plutôt derrière (places 3 à 6) pour avoir à remonter
  const order = [...cars].sort(() => rng() - 0.5);
  order.sort((a, b) => (a.team === PLAYER) - (b.team === PLAYER) || 0);
  const grid = [order[0], order[1], ...shuffle(order.slice(2), rng)];
  grid.forEach((c, i) => { c.s = -i * cfg.GRID_GAP; });
  return {
    cfg, rng, t: 0, cars, over: false, finishOrder: [],
    energy: [cfg.ENERGY_START, cfg.ENERGY_START, cfg.ENERGY_START],
    energyMax: [cfg.ENERGY_MAX + 15 * lv.tank, cfg.ENERGY_MAX, cfg.ENERGY_MAX],
    regen: [cfg.ENERGY_REGEN * (1 + 0.15 * lv.battery), cfg.ENERGY_REGEN, cfg.ENERGY_REGEN],
    passMul: [1 + 0.2 * lv.aero, 1, 1],
    total: cfg.LAP * cfg.LAPS,
  };
}

function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Ordre du joueur (ou d'une IA) : 'attack' ou 'defend' pour une voiture. Renvoie true s'il a été donné. */
export function order(r, carId, kind) {
  const c = r.cars[carId], cfg = r.cfg;
  if (!c || c.finished || r.over || r.t < c.readyAt || r.t < 0) return false;
  const cost = kind === 'attack' ? cfg.ATTACK_COST : cfg.DEFEND_COST;
  if (r.energy[c.team] < cost) return false;
  r.energy[c.team] -= cost;
  c.readyAt = r.t + cfg.ORDER_COOLDOWN;
  if (kind === 'attack') { c.attackUntil = r.t + cfg.ATTACK_TIME; c.defendUntil = 0; c.wear += cfg.WEAR; }
  else { c.defendUntil = r.t + cfg.DEFEND_TIME; c.attackUntil = 0; }
  return true;
}

/** Classement actuel (en tête d'abord). */
export const standings = (r) => [...r.cars].sort((a, b) => (a.finished && b.finished ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.s - a.s));

export function step(r, dt) {
  if (r.over) return [];
  const { cfg, rng } = r, ev = [];
  r.t += dt;
  for (let i = 0; i < cfg.TEAMS; i++) r.energy[i] = Math.min(r.energyMax[i], r.energy[i] + r.regen[i] * dt);
  for (const o of rivalOrders(r)) if (order(r, o.car, o.kind)) ev.push({ type: 'order', car: o.car, kind: o.kind, ai: true });

  const ranked = standings(r);
  // vitesse voulue de chaque voiture
  for (let i = 0; i < ranked.length; i++) {
    const c = ranked[i];
    if (c.finished) { c.v *= 0.97; c.s += c.v * dt; continue; }
    c.form = clamp(c.form + (rng() * 2 - 1) * 0.6 * dt, -1, 1); // forme qui varie doucement
    c.wear = Math.max(0, c.wear - cfg.WEAR_RECOVER * dt);   // les pneus récupèrent doucement
    let k = 1 + c.form * cfg.NOISE - c.wear;
    const ahead = ranked[i - 1];
    if (ahead && !ahead.finished && ahead.s - c.s < cfg.SLIP_RANGE) k += cfg.SLIP_BONUS;
    if (r.t < c.attackUntil) k += cfg.ATTACK_BONUS;
    if (r.t < c.defendUntil) k -= cfg.DEFEND_SLOW;
    c.want = c.base * k;
  }
  // déplacement, puis dépassements (de l'avant vers l'arrière)
  for (const c of ranked) if (!c.finished) {
    const start = Math.min(1, Math.max(0, r.t / 2)); // départ : on accélère en 2 s
    c.v = c.want * start;
    c.s += c.v * dt;
  }
  for (let i = 1; i < ranked.length; i++) {
    const f = ranked[i - 1], b = ranked[i];
    if (b.finished || f.finished) continue;
    const gap = f.s - b.s;
    const defended = r.t < f.defendUntil;
    const blocked = defended || r.t < (b.noPassUntil || 0);
    if (gap < cfg.MIN_GAP + 3 && b.want > f.want && !blocked) b.pass += (b.want - f.want) * dt * r.passMul[b.team] * (r.t < b.attackUntil ? cfg.ATTACK_PASS : 1);
    else if (gap > cfg.MIN_GAP + 8 || blocked) b.pass = Math.max(0, b.pass - dt * 4);
    if (b.s > f.s - cfg.MIN_GAP) {
      if (b.pass >= cfg.PASS_NEED) { // dépassement
        b.s = f.s + 1; b.pass = 0; b.passes++;
        f.pass = 0; f.noPassUntil = r.t + cfg.REPASS_DELAY;
        ranked[i - 1] = b; ranked[i] = f;
        ev.push({ type: 'pass', car: b.id, over: f.id });
      } else { b.s = f.s - cfg.MIN_GAP; b.v = Math.min(b.v, f.v); }
    }
  }
  // décalage visuel : la voiture qui attaque se met à côté
  for (const c of r.cars) c.lane += ((c.pass > 0.5 ? 1 : 0) - c.lane) * Math.min(1, dt * 4);

  // arrivée
  for (const c of standings(r)) {
    if (!c.finished && c.s >= r.total) {
      r.finishOrder.push(c.id);
      c.finished = r.finishOrder.length;
      ev.push({ type: 'finish', car: c.id, place: c.finished });
    }
  }
  standings(r).forEach((c, i) => { c.rank = i + 1; });
  if (r.finishOrder.length === r.cars.length) { r.over = true; ev.push({ type: 'over' }); }
  return ev;
}

/** Points de chaque écurie à l'arrivée. */
export function teamPoints(r) {
  const pts = new Array(r.cfg.TEAMS).fill(0);
  r.finishOrder.forEach((id, i) => { pts[r.cars[id].team] += r.cfg.POINTS[i] || 0; });
  return pts;
}
