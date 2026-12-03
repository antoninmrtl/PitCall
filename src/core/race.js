// Une course, sans Phaser. Les voitures roulent seules sur une ligne de LAPS × LAP mètres.
// Le joueur ne pilote pas : il dépense l'énergie partagée de son écurie en ordres (Attaque, Défense,
// Économie) et décide des arrêts au stand. Pneus qui s'usent, moteur qui chauffe (casse possible).
// Tout le hasard passe par `rng`.
import { rivalOrders, rivalPlan } from './ai.js';
import { TIRES } from './config.js';

export const PLAYER = 0; // l'écurie du joueur

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mod = (a, n) => ((a % n) + n) % n;

/**
 * @param rng   hasard reproductible
 * @param cfg   CONFIG
 * @param setup { raceIndex, year?, levels: {engine, aero, battery, tank}, tires?: ['medium', 'medium'], talent?: [6 nombres] }
 */
export function createRace(rng, cfg, setup) {
  const lv = setup.levels;
  const teamSpeed = [
    cfg.BASE_SPEED * (1 + 0.013 * lv.engine),
    ...cfg.RIVAL_SPEED.map((v) => v + cfg.RIVAL_GROWTH * setup.raceIndex + cfg.YEAR_GROWTH * ((setup.year || 1) - 1)),
  ];
  const cars = [];
  for (let team = 0; team < cfg.TEAMS; team++) {
    for (let k = 0; k < cfg.PER_TEAM; k++) {
      const plan = team === PLAYER ? null : rivalPlan(rng);
      cars.push({
        id: cars.length, team, slot: k, // slot 0 = voiture A, 1 = voiture B
        base: teamSpeed[team] + (setup.talent ? setup.talent[cars.length] : (rng() * 2 - 1) * cfg.DRIVER_SPREAD),
        s: 0, v: 0, form: 0, pass: 0, finished: 0, rank: 0, out: false,
        attackUntil: 0, defendUntil: 0, ecoUntil: 0, readyAt: 0, passes: 0, lane: 0,
        tire: team === PLAYER ? (setup.tires?.[k] || 'medium') : plan.start, tread: 1, heat: 0,
        pitReq: null, pit: null, pits: 0, plan,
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
    heatMul: [1 - 0.07 * lv.engine, 1 - 0.04 * setup.raceIndex, 1 - 0.04 * setup.raceIndex],
    total: cfg.LAP * cfg.LAPS,
  };
}

function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export const running = (c) => !c.finished && !c.out;
// Traits des pilotes (index = id de voiture) : combatif = Attaque moins chère, régulier = pneus moins usés.
export const TRAITS = ['fighter', 'smooth', 'fighter', 'smooth', 'smooth', 'fighter'];
export const ORDER_COST = (cfg, kind, car) => (kind === 'attack' ? cfg.ATTACK_COST - (car && TRAITS[car.id] === 'fighter' ? 5 : 0) : kind === 'defend' ? cfg.DEFEND_COST : 0);

/** Ordre du joueur (ou d'une IA) : 'attack', 'defend' ou 'eco'. Renvoie true s'il a été donné. */
export function order(r, carId, kind) {
  const c = r.cars[carId], cfg = r.cfg;
  if (!c || !running(c) || c.pit || r.over || r.t < c.readyAt) return false;
  const cost = ORDER_COST(cfg, kind, c);
  if (r.energy[c.team] < cost) return false;
  r.energy[c.team] -= cost;
  c.readyAt = r.t + cfg.ORDER_COOLDOWN;
  c.attackUntil = c.defendUntil = c.ecoUntil = 0;
  if (kind === 'attack') { c.attackUntil = r.t + cfg.ATTACK_TIME; c.heat += cfg.HEAT_ATTACK * r.heatMul[c.team]; }
  else if (kind === 'defend') { c.defendUntil = r.t + cfg.DEFEND_TIME; c.heat += cfg.HEAT_DEFEND * r.heatMul[c.team]; }
  else c.ecoUntil = r.t + cfg.ECO_TIME;
  c.heat = Math.min(1, c.heat);
  return true;
}

/** Demande d'arrêt au stand au prochain passage (compound = gomme à monter), ou null pour annuler. */
export function requestPit(r, carId, compound) {
  const c = r.cars[carId];
  if (!c || !running(c) || c.pit) return false;
  c.pitReq = compound && TIRES[compound] ? compound : null;
  return true;
}

/** Distance (m) avant l'entrée des stands. */
export const toPitEntry = (r, c) => mod(r.cfg.LAP - r.cfg.PIT_IN - c.s, r.cfg.LAP);

/** Classement actuel (en tête d'abord ; abandons à la fin). */
export const standings = (r) => [...r.cars].sort((a, b) => {
  if (a.out !== b.out) return a.out ? 1 : -1;
  if (a.out) return b.s - a.s;
  if (a.finished && b.finished) return a.finished - b.finished;
  if (a.finished || b.finished) return a.finished ? -1 : 1;
  return b.s - a.s;
});

export function step(r, dt) {
  if (r.over) return [];
  const { cfg, rng } = r, ev = [];
  r.t += dt;
  for (let i = 0; i < cfg.TEAMS; i++) r.energy[i] = Math.min(r.energyMax[i], r.energy[i] + r.regen[i] * dt);
  for (const o of rivalOrders(r)) {
    if (o.kind === 'pit') { if (requestPit(r, o.car, o.tire)) ev.push({ type: 'pitReq', car: o.car, ai: true }); }
    else if (order(r, o.car, o.kind)) ev.push({ type: 'order', car: o.car, kind: o.kind, ai: true });
  }

  const ranked = standings(r);
  const onTrack = ranked.filter((c) => running(c) && !c.pit);
  // vitesse voulue de chaque voiture en piste
  for (let i = 0; i < onTrack.length; i++) {
    const c = onTrack[i], tire = TIRES[c.tire];
    const eco = r.t < c.ecoUntil, atk = r.t < c.attackUntil;
    c.form = clamp(c.form + (rng() * 2 - 1) * 0.6 * dt, -1, 1); // forme qui varie doucement
    c.tread = Math.max(0, c.tread - (0.7 / tire.life) * dt * (atk ? cfg.ATTACK_WEAR : 1) * (eco ? cfg.ECO_WEAR : 1) * (TRAITS[c.id] === 'smooth' ? 0.85 : 1));
    c.heat = Math.max(0, c.heat - cfg.HEAT_DECAY * dt * (eco ? cfg.ECO_COOL : 1));
    if (eco) r.energy[c.team] = Math.min(r.energyMax[c.team], r.energy[c.team] + cfg.ECO_REGEN * dt);
    let k = 1 + c.form * cfg.NOISE + tire.grip;
    if (c.tread < cfg.WORN) k -= ((cfg.WORN - c.tread) / cfg.WORN) * cfg.WORN_MALUS;
    const ahead = onTrack[i - 1];
    if (ahead && ahead.s - c.s < cfg.SLIP_RANGE) k += cfg.SLIP_BONUS;
    if (atk) k += cfg.ATTACK_BONUS;
    if (r.t < c.defendUntil) k -= cfg.DEFEND_SLOW;
    if (eco) k -= cfg.ECO_SLOW;
    c.want = c.base * k;
    // casse moteur : seulement après le voyant (HEAT_WARN < HEAT_RISK)
    if (c.heat > cfg.HEAT_RISK && rng() < (c.heat - cfg.HEAT_RISK) * cfg.FAIL_RATE * dt) {
      c.out = true; c.attackUntil = c.defendUntil = c.ecoUntil = 0; c.pitReq = null;
      ev.push({ type: 'broken', car: c.id });
    }
  }
  const start = Math.min(1, Math.max(0, r.t / 2)); // départ : on accélère en 2 s
  for (const c of r.cars) {
    if (c.out) { c.v = Math.max(0, c.v - 14 * dt); c.s += c.v * dt; continue; }
    if (c.finished) { c.v *= 0.97; c.s += c.v * dt; continue; }
    if (c.pit) { stepPit(r, c, dt, ev); continue; }
    if (!c.want) continue;
    c.v = c.want * start;
    c.s += c.v * dt;
    // entrée des stands
    if (c.pitReq && r.t > 4 && c.s + cfg.PIT_IN < r.total) {
      const lp = mod(c.s, cfg.LAP);
      if (lp >= cfg.LAP - cfg.PIT_IN && lp < cfg.LAP - cfg.PIT_IN + c.v * dt + 1) {
        const stopAt = c.s + (cfg.LAP - lp) + (c.team - 1) * cfg.BOX_GAP;
        c.pit = { phase: 'in', compound: c.pitReq, stopAt, exitAt: c.s + (cfg.LAP - lp) + cfg.PIT_OUT, until: 0 };
        c.pitReq = null; c.pass = 0; c.attackUntil = c.defendUntil = c.ecoUntil = 0;
        ev.push({ type: 'pitIn', car: c.id });
      }
    }
  }
  // dépassements entre voitures en piste (de l'avant vers l'arrière)
  const live = standings(r).filter((c) => running(c) && !c.pit);
  for (let i = 1; i < live.length; i++) {
    const f = live[i - 1], b = live[i];
    const gap = f.s - b.s;
    const blocked = r.t < f.defendUntil || r.t < (b.noPassUntil || 0);
    if (gap < cfg.MIN_GAP + 3 && b.want > f.want && !blocked) b.pass += (b.want - f.want) * dt * r.passMul[b.team] * (r.t < b.attackUntil ? cfg.ATTACK_PASS : 1);
    else if (gap > cfg.MIN_GAP + 8 || blocked) b.pass = Math.max(0, b.pass - dt * 4);
    if (b.s > f.s - cfg.MIN_GAP) {
      if (b.pass >= cfg.PASS_NEED) { // dépassement
        b.s = f.s + 1; b.pass = 0; b.passes++;
        f.pass = 0; f.noPassUntil = r.t + cfg.REPASS_DELAY;
        live[i - 1] = b; live[i] = f;
        ev.push({ type: 'pass', car: b.id, over: f.id });
      } else { b.s = f.s - cfg.MIN_GAP; b.v = Math.min(b.v, f.v); }
    }
  }
  // décalage visuel : la voiture qui attaque se met à côté
  for (const c of r.cars) c.lane += ((c.pass > 0.5 ? 1 : 0) - c.lane) * Math.min(1, dt * 4);

  // arrivée
  for (const c of standings(r)) {
    if (running(c) && c.s >= r.total) {
      r.finishOrder.push(c.id);
      c.finished = r.finishOrder.length;
      if (c.pit) c.pit = null;
      ev.push({ type: 'finish', car: c.id, place: c.finished });
    }
  }
  standings(r).forEach((c, i) => { c.rank = i + 1; });
  if (r.cars.every((c) => c.finished || c.out)) { r.over = true; ev.push({ type: 'over' }); }
  return ev;
}

/** Voie des stands : on roule lentement jusqu'au garage, arrêt (changement de pneus), puis sortie. */
function stepPit(r, c, dt, ev) {
  const cfg = r.cfg, p = c.pit, slow = c.base * cfg.PIT_SPEED;
  if (p.phase === 'in') {
    c.v = slow; c.s += c.v * dt;
    if (c.s >= p.stopAt) { c.s = p.stopAt; c.v = 0; p.phase = 'stop'; p.until = r.t + cfg.STOP_TIME; ev.push({ type: 'pitStop', car: c.id }); }
  } else if (p.phase === 'stop') {
    c.v = 0;
    if (r.t >= p.until) {
      c.tire = p.compound; c.tread = 1; c.heat = Math.max(0, c.heat - cfg.PIT_COOL); c.pits++;
      p.phase = 'out'; ev.push({ type: 'pitDone', car: c.id });
    }
  } else {
    c.v = Math.min(c.base, c.v + 20 * dt, slow * 1.2); c.s += c.v * dt;
    if (c.s >= p.exitAt) { c.pit = null; c.noPassUntil = 0; ev.push({ type: 'pitOut', car: c.id }); }
  }
}

/** Changer la gomme pendant l'arrêt (interface du stand). */
export function setPitCompound(r, carId, compound) {
  const c = r.cars[carId];
  if (!c?.pit || c.pit.phase === 'out' || !TIRES[compound]) return false;
  c.pit.compound = compound;
  return true;
}

/** Points de chaque écurie à l'arrivée. */
export function teamPoints(r) {
  const pts = new Array(r.cfg.TEAMS).fill(0);
  r.finishOrder.forEach((id, i) => { pts[r.cars[id].team] += r.cfg.POINTS[i] || 0; });
  return pts;
}
