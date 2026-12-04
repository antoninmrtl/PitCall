// Une course, sans Phaser. Les voitures roulent seules sur une ligne de LAPS × LAP mètres.
// Le joueur ne pilote pas : il dépense l'énergie partagée de son écurie en ordres (Attaque, Défense,
// Économie) et décide des arrêts au stand. Pneus qui s'usent, moteur qui chauffe (casse possible).
// Tout le hasard passe par `rng`.
import { rivalOrders, rivalPlan } from './ai.js';
import { TIRES, UPGRADES } from './config.js';

export const PLAYER = 0; // l'écurie du joueur

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mod = (a, n) => ((a % n) + n) % n;
/** Drapeaux jaunes : le secteur (0..2) de la position s est-il neutralisé ? */
export const yellowAt = (r, s) => !!r.yellow && Math.floor(mod(s, r.cfg.LAP) / (r.cfg.LAP / 3)) === r.yellow.sec;

/** Vitesse de base de chaque écurie (m/s) pour ces réglages. */
export const teamSpeeds = (cfg, setup) => [
  cfg.BASE_SPEED * (1 + UPGRADES.engine.per * setup.levels.engine),
  ...cfg.RIVAL_SPEED.map((v) => v + cfg.RIVAL_GROWTH * setup.raceIndex + cfg.YEAR_GROWTH * ((setup.year || 1) - 1)),
];

/**
 * @param rng   hasard reproductible
 * @param cfg   CONFIG
 * @param setup { raceIndex, year?, levels: {engine, aero, battery, tank}, tires?: ['medium', 'medium'], talent?: [6 nombres], grid?: [ids, pole d'abord] }
 */
export function createRace(rng, cfg, setup) {
  const lv = setup.levels, teamSpeed = teamSpeeds(cfg, setup);
  const cars = [];
  for (let team = 0; team < cfg.TEAMS; team++) {
    for (let k = 0; k < cfg.PER_TEAM; k++) {
      const plan = team === PLAYER ? null : rivalPlan(rng);
      cars.push({
        id: cars.length, team, slot: k, // slot 0 = voiture A, 1 = voiture B
        base: teamSpeed[team] + (setup.talent ? setup.talent[cars.length] : (rng() * 2 - 1) * cfg.DRIVER_SPREAD),
        s: 0, v: 0, form: 0, pass: 0, finished: 0, rank: 0, out: false,
        attackUntil: 0, defendUntil: 0, ecoUntil: 0, readyAt: 0, passes: 0, lane: 0, duel: null,
        tire: team === PLAYER ? (setup.tires?.[k] || 'medium') : plan.start, tread: 1, heat: 0, temp: 0.45,
        react: team === PLAYER ? (setup.react ?? 0.45) : 0.15 + rng() * 0.35, launch: 1, // départ : temps de réaction (s) et qualité de l'envol
        pitReq: null, pit: null, pits: 0, plan,
      });
    }
  }
  // grille au hasard ; le joueur part plutôt derrière (places 3 à 6) pour avoir à remonter
  const order = [...cars].sort(() => rng() - 0.5);
  order.sort((a, b) => (a.team === PLAYER) - (b.team === PLAYER) || 0);
  const grid = setup.grid ? setup.grid.map((id) => cars[id]) : [order[0], order[1], ...shuffle(order.slice(2), rng)]; // grid : ordre des qualifs
  grid.forEach((c, i) => { c.s = -i * cfg.GRID_GAP; });
  return {
    cfg, rng, t: 0, cars, over: false, finishOrder: [], scCar: { m: SC_PARK, v: 0, state: 'park' },
    energy: [cfg.ENERGY_START, cfg.ENERGY_START, cfg.ENERGY_START],
    energyMax: [cfg.ENERGY_MAX + UPGRADES.tank.per * lv.tank, cfg.ENERGY_MAX, cfg.ENERGY_MAX],
    regen: [cfg.ENERGY_REGEN * (1 + UPGRADES.battery.per * lv.battery) + cfg.TANK_REGEN * lv.tank, cfg.ENERGY_REGEN, cfg.ENERGY_REGEN], // le réservoir aide aussi un peu à recharger
    passMul: [1 + UPGRADES.aero.per * lv.aero, 1, 1],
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
  if (r.sc && kind !== 'eco') return false; // voiture de sécurité : ni attaque ni défense
  if (kind === 'attack' && yellowAt(r, c.s)) return false; // drapeaux jaunes : on ne double pas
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
  if (compound && !pitPossible(r, c)) return false;
  c.pitReq = compound && TIRES[compound] ? compound : null;
  return true;
}

/** Distance (m) avant l'entrée des stands. */
export const toPitEntry = (r, c) => mod(r.cfg.LAP - r.cfg.PIT_IN - c.s, r.cfg.LAP);
/** Reste-t-il un passage aux stands avant l'arrivée ? */
export const pitPossible = (r, c) => c.s + toPitEntry(r, c) + r.cfg.PIT_IN < r.total;

/** Voiture de sécurité : garée dans la voie des stands (m = position sur le tour). Elle attend que le premier
 *  approche de la sortie des stands, sort devant lui, mène le peloton, puis rentre se garer. */
const SC_PARK = 20;
const pmod = (r, m) => mod(m + r.cfg.LAP / 2, r.cfg.LAP) - r.cfg.LAP / 2; // autour de la ligne (négatif = avant)
const scAhead = (r, c) => pmod(r, r.scCar.m - mod(c.s, r.cfg.LAP)); // > 0 : la voiture de sécurité est devant c
function stepSafetyCar(r, dt) {
  const cfg = r.cfg, LAP = cfg.LAP, S = r.scCar;
  if (!S) return;
  const lead = standings(r).find((c) => running(c) && !c.pit);
  let tv = 0;
  if (r.sc && lead) {
    if (S.state !== 'lead') {
      if (S.state === 'park') { S.inPit = true; S.lane = true; S.m = Math.min(S.m, cfg.PIT_OUT - 6); }
      else if (pmod(r, S.m) < -cfg.PIT_IN || pmod(r, S.m) >= cfg.PIT_OUT) { S.inPit = false; S.lane = false; } // rappelée en piste : elle y reste
      S.state = 'lead';
    }
    if (S.inPit) { // attend au bout de la voie des stands que le premier arrive
      const toExit = pmod(r, cfg.PIT_OUT - mod(lead.s, LAP));
      tv = toExit > 30 && toExit < 260 ? 26 : 0; // sort dès que le premier n'est pas trop loin
      if (tv === 0 && S.v < 0.5) S.v = 0;
      if (pmod(r, S.m) >= cfg.PIT_OUT - 6 && tv === 0) { S.m = cfg.PIT_OUT - 6; }
      if (pmod(r, S.m) >= cfg.PIT_OUT) { S.inPit = false; S.lane = false; }
    } else {
      const d = scAhead(r, lead);
      if (d > 0 && d < 30 && !r.sc.caught) r.sc.caught = r.t;
      tv = d < 0 ? 60 : d > 18 ? lead.base * 0.45 : lead.base * 0.62;
    }
  } else if (S.state === 'lead' || S.state === 'home') { // s'en va devant puis rentre aux stands
    S.state = 'home';
    const p = pmod(r, S.m);
    if (S.inPit || (p >= -cfg.PIT_IN && p < SC_PARK)) { S.lane = true; S.inPit = true; }
    const toPark = mod(SC_PARK - S.m, LAP);
    tv = S.inPit ? Math.min(22, Math.sqrt(2 * 10 * toPark) + 0.5) : 42;
    if (S.inPit && (toPark < 0.6 || toPark > LAP - 5)) { S.state = 'park'; S.m = SC_PARK; S.v = 0; tv = 0; }
  }
  if (S.state === 'park') { S.lane = true; S.inPit = true; }
  S.v = Math.max(0, S.v + Math.max(-20 * dt, Math.min(12 * dt, tv - S.v)));
  S.m = mod(S.m + S.v * dt, LAP);
}

const TIRE_WARM = { soft: 0.11, medium: 0.07, hard: 0.045 }; // vitesse de chauffe (par s)

/** Règle le départ des voitures d'une écurie : réaction (s depuis l'extinction des feux) et envol (1 = normal). */
export function setLaunch(r, team, react, launch = 1) { for (const c of r.cars) if (c.team === team) { c.react = react; c.launch = launch; } }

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
  // fin de neutralisation : une fois le peloton regroupé derrière la voiture de sécurité (ou trop longtemps)
  if (r.sc) {
    const lead = standings(r).find((c) => running(c) && !c.pit);
    const nearEnd = lead && r.total - lead.s < cfg.LAP * 0.6;
    if (nearEnd || (r.t >= r.sc.until && ((r.sc.caught && r.t >= r.sc.caught + 4) || r.t >= r.sc.until + 18))) { r.sc = null; ev.push({ type: 'scEnd' }); }
  }
  stepSafetyCar(r, dt);
  stepRain(r, ev, dt);
  if (r.yellow && (r.t >= r.yellow.until || r.sc)) { r.yellow = null; ev.push({ type: 'yellowEnd' }); }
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
    // température des pneus : la tendre chauffe vite, la dure lentement ; froids = peu d'adhérence, trop chauds = usure
    const wetT = !!tire.wet, rainK = r.wet || 0;
    const tT = (r.sc ? 0.4 : atk ? 1.1 : eco ? 0.55 : 0.72) - (wetT ? 0 : 0.2 * rainK);
    c.temp += (tT - c.temp) * Math.min(1, (TIRE_WARM[c.tire] ?? 0.07) * dt * (tT > c.temp ? 1 : 0.6));
    const hot = Math.max(0, c.temp - 0.85), cold = Math.max(0, 0.5 - c.temp);
    c.tread = Math.max(0, c.tread - (0.7 / tire.life) * dt * (atk ? cfg.ATTACK_WEAR : 1) * (eco ? cfg.ECO_WEAR : 1) * (TRAITS[c.id] === 'smooth' ? 0.85 : 1) * (1 + hot * 4) * (wetT ? 1 + (1 - rainK) * 1.5 : 1)); // pneus pluie sur le sec : ils fondent
    c.heat = Math.max(0, c.heat - cfg.HEAT_DECAY * dt * (eco ? cfg.ECO_COOL : 1));
    if (eco) r.energy[c.team] = Math.min(r.energyMax[c.team], r.energy[c.team] + cfg.ECO_REGEN * dt);
    let k = 1 + c.form * cfg.NOISE + tire.grip + (wetT ? 0.09 : -0.1) * rainK; // pluie : les pneus Pluie gagnent, les autres glissent
    if (c.tread < cfg.WORN) k -= ((cfg.WORN - c.tread) / cfg.WORN) * cfg.WORN_MALUS;
    // crevaison : sous 12 % de gomme, le risque grimpe vite. La voiture boite jusqu'au stand (arrêt forcé).
    const PA = cfg.PUNCTURE_AT ?? 0.12;
    if (!c.puncture && c.tread < PA && rng() < ((PA - c.tread) / PA) * (cfg.PUNCTURE_RATE ?? 0.35) * dt) {
      c.puncture = true; c.attackUntil = 0;
      if (!c.pitReq && pitPossible(r, c)) c.pitReq = (r.wet || 0) > 0.3 ? 'wet' : c.tire === 'hard' ? 'hard' : 'medium';
      ev.push({ type: 'puncture', car: c.id });
      incident(r, ev, false, 0.5); // une crevaison seule ne fait pas sortir la voiture de sécurité
      yellow(r, ev, c.s);
    }
    if (c.puncture) k -= cfg.PUNCTURE_SLOW ?? 0.4;
    if (c.wing) k -= 0.045; // aileron cassé : moins d'appui
    const tempLoss = Math.max(0, 0.5 - c.temp) * 0.1 + Math.max(0, c.temp - 0.85) * 0.25;
    k -= tempLoss;
    // adhérence : compte surtout en virage (gomme, usure, crevaison)
    c.grip = tire.grip - (c.tread < cfg.WORN ? ((cfg.WORN - c.tread) / cfg.WORN) * cfg.WORN_MALUS : 0) - (c.puncture ? 0.15 : 0) - tempLoss - (wetT ? 0 : 0.12 * rainK) - (c.wing ? 0.09 : 0);
    const ahead = onTrack[i - 1];
    c.ahead = ahead || null;
    if (ahead && ahead.s - c.s < cfg.SLIP_RANGE) k += cfg.SLIP_BONUS;
    if (atk) k += cfg.ATTACK_BONUS;
    if (r.t < c.defendUntil) k -= cfg.DEFEND_SLOW;
    if (eco) k -= cfg.ECO_SLOW;
    c.want = c.base * k;
    if (r.t < (c.hitUntil || 0)) c.want *= 0.8;
    if (yellowAt(r, c.s)) c.want *= 0.88; // drapeaux jaunes : on lève le pied dans ce secteur
    if (r.t < (c.spin || 0)) c.want = c.base * 0.3; // tête-à-queue : on repart doucement
    if (r.sc) { const a = onTrack[i - 1]; c.want = Math.min(c.want, c.base * (!a || a.s - c.s > cfg.MIN_GAP + 5 ? 0.97 : 0.72)); } // on se regroupe derrière ; le premier rejoint la voiture de sécurité
    // casse moteur : seulement après le voyant (HEAT_WARN < HEAT_RISK)
    if (c.heat > cfg.HEAT_RISK && rng() < (c.heat - cfg.HEAT_RISK) * cfg.FAIL_RATE * dt) {
      c.out = true; c.attackUntil = c.defendUntil = c.ecoUntil = 0; c.pitReq = null;
      ev.push({ type: 'broken', car: c.id });
      incident(r, ev, true);
      yellow(r, ev, c.s);
    }
  }
  for (const c of r.cars) {
    if (c.out) { c.v = Math.max(0, c.v - 14 * dt); c.s += c.v * dt; continue; }
    if (c.finished) { c.v += (c.base * 0.5 - c.v) * Math.min(1, dt * 0.8); c.s += c.v * dt; continue; } // tour de décélération
    if (c.pit) { stepPit(r, c, dt, ev); continue; }
    if (!c.want) continue;
    // profil du circuit (freinage avant les virages, accélération en sortie) ; on freine plus fort qu'on accélère
    const start = Math.min(1, Math.max(0, ((r.t - (c.react ?? 0)) / 2) * (c.launch ?? 1))); // départ : on accélère en ~2 s après sa réaction
    const pf = pfAt(r, c.s);
    let target = c.want * start * (pf < 1 ? pf * (1 + (c.grip || 0) * (1 - pf) * 2) : pf);
    // on suit la voiture de devant en douceur (on lève le pied avant d'être collé)
    const a = c.ahead;
    if (c.duel != null) { // côte à côte : il pousse pour passer ; une défense lui ferme la porte
      const o = r.cars[c.duel];
      target *= (r.t < c.attackUntil ? 1.09 : 1.06) * (o && r.t < o.defendUntil && !o.puncture ? 0.94 : 1);
    }
    else if (a && pf < 0.92 && a.s - c.s < 14) target *= 0.985; // air sale : collé derrière, on perd de l'appui en virage
    if (r.t < c.defendUntil && !c.puncture && r.cars.some((o) => o.duel === c.id)) target *= 1.05; // en défense : il tient l'intérieur et freine tard
    // personne ne double la voiture de sécurité : on reste derrière elle
    const S = r.scCar;
    if (S && S.state !== 'park' && !S.inPit) { const d = scAhead(r, c); if (d > 0 && d < 45) target = Math.min(target, S.v + (d - cfg.MIN_GAP * 1.6) * 1.2); }
    if (a && !a.pit && running(a) && start >= 1 && c.duel !== a.id && a.duel !== c.id) { const gap = a.s - c.s; if (gap < cfg.MIN_GAP + 8) target = Math.min(target, a.v + (gap - cfg.MIN_GAP + 0.6) * 1.3); }
    c.v = start < 1 ? target : Math.max(0, c.v + Math.max(-20 * dt, Math.min(12 * dt * (1.3 - c.v / (c.base * 1.6)), target - c.v)));
    c.s += c.v * dt;
    // chrono par secteur (3 par tour) : violet = meilleur de tous, vert = meilleur perso, jaune = plus lent
    const secN = Math.floor(c.s / (cfg.LAP / 3));
    if (secN !== c.secN) {
      if (c.secN >= 0 && c.secStart != null) {
        const i = mod(c.secN, 3), st = r.t - c.secStart;
        if (i === 0) c.secCol = [null, null, null];
        if (!c.pitSec && !r.sc) {
          r.bestSec = r.bestSec || [Infinity, Infinity, Infinity]; c.bestSec = c.bestSec || [Infinity, Infinity, Infinity];
          const col = st < r.bestSec[i] ? 'purple' : st < c.bestSec[i] ? 'green' : 'yellow';
          r.bestSec[i] = Math.min(r.bestSec[i], st); c.bestSec[i] = Math.min(c.bestSec[i], st);
          (c.secCol = c.secCol || [null, null, null])[i] = col; c.secTime = st;
          if (col === 'purple' && r.t > 30) ev.push({ type: 'sector', car: c.id, i, time: st });
        } else (c.secCol = c.secCol || [null, null, null])[i] = 'gray';
      }
      c.secN = secN; c.secStart = r.t; c.pitSec = false;
    }
    // chrono : meilleur tour (tours complets, hors arrêt au stand)
    const lapN = Math.floor(c.s / cfg.LAP);
    if (lapN !== c.lapN) {
      if (c.lapN >= 1 && c.lapStart != null && !c.pitLap && !r.sc) {
        const lt = r.t - c.lapStart;
        if (!r.best || lt < r.best.time) { r.best = { car: c.id, time: lt }; if (r.t > 0) ev.push({ type: 'bestLap', car: c.id, time: lt }); }
      }
      c.lapN = lapN; c.lapStart = r.t; c.pitLap = false;
      if (!r.lastLapSaid && lapN === Math.round(r.total / cfg.LAP) - 1) { r.lastLapSaid = true; ev.push({ type: 'lastLap' }); }
    }
    // entrée des stands
    if (c.pitReq && r.t > 4 && c.s + cfg.PIT_IN < r.total) {
      const lp = mod(c.s, cfg.LAP);
      if (lp >= cfg.LAP - cfg.PIT_IN && lp < cfg.LAP - cfg.PIT_IN + c.v * dt + 1) {
        const stopAt = c.s + (cfg.LAP - lp) + (c.team - 1) * cfg.BOX_GAP - c.slot * 4; // les deux voitures d'une écurie ne s'empilent pas
        c.pit = { phase: 'in', compound: c.pitReq, stopAt, exitAt: c.s + (cfg.LAP - lp) + cfg.PIT_OUT, until: 0 };
        // un ordre encore actif est remboursé au prorata (sinon l'énergie part pour rien)
        const left = (until, kind) => Math.max(0, until - r.t) / (kind === 'attack' ? cfg.ATTACK_TIME : cfg.DEFEND_TIME) * ORDER_COST(cfg, kind, c);
        const refund = Math.round(left(c.attackUntil, 'attack') + left(c.defendUntil, 'defend'));
        r.energy[c.team] = Math.min(r.energyMax[c.team], r.energy[c.team] + refund);
        c.pitReq = null; c.pass = 0; c.attackUntil = c.defendUntil = c.ecoUntil = 0;
        c.pitLap = true; c.pitSec = true;
        ev.push({ type: 'pitIn', car: c.id, refund });
      }
      if (c.pitReq && !c.pit && !pitPossible(r, c)) { c.pitReq = null; ev.push({ type: 'pitLate', car: c.id }); }
    }
  }
  // duels côte à côte : l'attaquant passe devant pour de bon, ou renonce
  for (const c of r.cars) {
    if (c.duel == null) continue;
    const o = r.cars[c.duel];
    if (!running(c) || !running(o) || c.pit || o.pit || r.sc || yellowAt(r, c.s)) { c.duel = null; continue; }
    if (c.s > o.s + 1.5) {
      c.duel = null; c.laneUntil = r.t + 1.2; c.pass = 0; o.pass = 0; o.noPassUntil = r.t + cfg.REPASS_DELAY;
      if (c.team !== o.team) c.passes++; // un coéquipier ne compte pas
      ev.push({ type: 'pass', car: c.id, over: o.id, place: standings(r).indexOf(c) + 1 });
    } else if (passZone(r, c.s) < 0.8 && r.rng() < 0.012 * dt) { breakWing(r, r.rng() < 0.6 ? c : o, ev); // roue contre roue en virage : petite touchette
    } else if (r.t > c.duelUntil) {
      if (r.t < o.defendUntil) ev.push({ type: 'duelFail', car: c.id, over: o.id }); // la défense a tenu
      c.duel = null; c.pass = 0; c.noPassUntil = r.t + 1.5;
    }
  }
  // dépassements entre voitures en piste (de l'avant vers l'arrière)
  const live = standings(r).filter((c) => running(c) && !c.pit);
  for (let i = 1; i < live.length; i++) {
    const f = live[i - 1], b = live[i];
    const gap = f.s - b.s;
    if (b.duel === f.id || f.duel === b.id) continue; // déjà côte à côte
    const atkB = r.t < b.attackUntil, defF = r.t < f.defendUntil;
    // voiture handicapée devant (crevaison, ou nettement plus lente) : elle ne peut pas fermer la porte, on la passe dès qu'on la rattrape
    const crippled = f.puncture || f.want < b.want * 0.85;
    const blocked = !!r.sc || yellowAt(r, b.s) || yellowAt(r, f.s) || (!crippled && ((defF && !atkB) || r.t < (b.noPassUntil || 0))); // la défense arrête tout… sauf une attaque
    if (defF && !atkB && b.duel == null) b.pass = 0; // attaque finie face à une défense : tout est à refaire
    if (gap < cfg.MIN_GAP + 3 && b.want > f.want && !blocked) b.pass += (b.want - f.want) * dt * r.passMul[b.team] * (atkB ? cfg.ATTACK_PASS : 1) * (defF ? (cfg.DEFEND_STOP ?? 0.4) : 1) * passZone(r, b.s);
    // roue contre roue : petit risque d'accrochage, plus fort en attaque et en plein virage
    if (crippled && !blocked && gap < cfg.MIN_GAP + 4 && b.duel == null && r.t > (b.spin || 0)) { b.duel = f.id; b.duelUntil = r.t + 3.5; ev.push({ type: 'duel', car: b.id, over: f.id }); continue; }
    if (gap < cfg.MIN_GAP + 3 && b.want > f.want && !blocked && r.t > (b.spin || 0) && r.t > 5) {
      const risk = (cfg.CRASH_RATE ?? 0.011) * (r.t < b.attackUntil ? 2.2 : 1) * (passZone(r, b.s) < 0.8 ? 2 : 0.6) * (TIRES[b.tire]?.wet ? 1 : 1 + 1.5 * (r.wet || 0));
      if (rng() < risk * dt) crash(r, b, f, ev);
    }
    if (gap > cfg.MIN_GAP + 8 || blocked || b.want <= f.want) b.pass = Math.max(0, b.pass - dt * (b.want <= f.want ? 1.5 : 4));
    if (b.s > f.s - cfg.MIN_GAP && (b.pass >= cfg.PASS_NEED || (atkB && !defF && gap < cfg.MIN_GAP + 1 && !blocked)) && b.duel == null) { b.duel = f.id; b.duelUntil = r.t + 3.5; ev.push({ type: 'duel', car: b.id, over: f.id }); } // il déboîte (en attaque et collé : tout de suite)
    else if (gap < 3) { b.s -= Math.min(3 - gap, 25 * dt); b.v = Math.min(b.v, f.v); } // jamais l'un dans l'autre (recalage doux)
  }
  // décalage visuel : la voiture qui attaque se met à côté
  for (const c of r.cars) c.lane += ((c.duel != null || c.pass > 0.5 || r.t < (c.laneUntil || 0) ? 1 : 0) - c.lane) * Math.min(1, dt * 4);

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
    c.v = Math.max(2, Math.min(Math.max(slow, c.v - 18 * dt), Math.sqrt(2 * 14 * Math.max(0, p.stopAt - c.s)) + 1)); c.s += c.v * dt; // freine jusqu'à la boîte
    if (c.s >= p.stopAt) { c.s = p.stopAt; c.v = 0; p.phase = 'stop'; p.until = r.t + cfg.STOP_TIME + (c.wing ? cfg.WING_FIX : 0); p.wing = !!c.wing; ev.push({ type: 'pitStop', car: c.id }); }
  } else if (p.phase === 'stop') {
    c.v = 0;
    if (r.t >= p.until) {
      c.tire = p.compound; c.tread = 1; c.temp = 0.2; c.heat = Math.max(0, c.heat - cfg.PIT_COOL); c.pits++;
      p.phase = 'out'; c.puncture = false; c.wing = false; ev.push({ type: 'pitDone', car: c.id, wing: p.wing });
    }
  } else {
    c.v = Math.min(c.base, c.v + 9 * dt, slow * 1.2); c.s += c.v * dt;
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
  const b = r.best && r.cars[r.best.car]; // +1 point pour le meilleur tour, si la voiture voit l'arrivée
  if (b && b.finished) pts[b.team] += 1;
  return pts;
}

/** Incident (casse, crevaison) : trop d'incidents d'un coup, ou une voiture arrêtée → voiture de sécurité 8 s. */
function incident(r, ev, stopped, weight = 1) {
  r.incidents = (r.incidents || []).filter((x) => r.t - x.t < 25);
  r.incidents.push({ t: r.t, w: weight });
  const lead = Math.max(...r.cars.filter(running).map((c) => c.s));
  if (r.sc || r.t < 8 || r.t < (r.scCool || 0) || r.total - lead < r.cfg.LAP * 1.2) return;
  if (r.incidents.reduce((a, x) => a + x.w, 0) >= 2 || (stopped && r.rng() < 0.5)) {
    r.sc = { until: r.t + 8 }; r.scCool = r.t + 30;
    for (const c of r.cars) { c.attackUntil = 0; c.defendUntil = 0; }
    ev.push({ type: 'scStart' });
  }
}

/** Profil de vitesse du circuit à la distance s (1 sans profil). */
function pfAt(r, s) { const p = r.profile; return p ? p[Math.floor((mod(s, r.cfg.LAP) / r.cfg.LAP) * p.length) % p.length] : 1; }
/** On double surtout dans les lignes droites et au freinage, peu en plein virage. */
function passZone(r, s) { return r.profile ? Math.max(0.45, Math.min(1.6, 1 + (pfAt(r, s) - 1) * 9)) : 1; }

/** Accrochage entre b (derrière) et f : tête-à-queue, parfois abandon (accident). */
function crash(r, b, f, ev) {
  const out = r.rng() < 0.22;
  b.spin = r.t + 2.4; b.pass = 0; b.attackUntil = 0;
  if (r.rng() < 0.4) f.spin = r.t + 1.5; else f.hitUntil = r.t + 1.5; // touché : il perd du temps aussi
  if (!out && r.rng() < 0.5) breakWing(r, b, ev); // le nez a tapé
  if (r.rng() < 0.25) breakWing(r, f, ev);
  if (out) { b.out = true; b.crashed = true; b.pitReq = null; b.ecoUntil = b.defendUntil = 0; }
  ev.push({ type: 'crash', car: b.id, other: f.id, out });
  incident(r, ev, out);
  yellow(r, ev, b.s);
}

/** Drapeaux jaunes 8 s dans le secteur de l'incident (si la voiture de sécurité ne sort pas) : on ralentit, on ne double plus. */
function yellow(r, ev, s) {
  if (r.sc || r.t < 3 || (r.yellow && r.t < r.yellow.until)) return;
  const sec = Math.floor(mod(s, r.cfg.LAP) / (r.cfg.LAP / 3));
  r.yellow = { sec, until: r.t + 8 };
  for (const c of r.cars) if (yellowAt(r, c.s)) { c.attackUntil = 0; c.duel = null; }
  ev.push({ type: 'yellow', sec });
}

/** Pluie annoncée (carte d'événement) : annonce ~15 s avant, puis l'averse s'installe en 12 s jusqu'à l'arrivée. */
function stepRain(r, ev, dt) {
  const R = r.rain; if (!R) return;
  const lead = Math.max(...r.cars.filter(running).map((c) => c.s), 0);
  if (!R.said && lead >= R.at - 15 * 38) { R.said = true; ev.push({ type: 'rainSoon' }); }
  if (lead >= R.at) { if (!R.started) { R.started = true; ev.push({ type: 'rainStart' }); } r.wet = Math.min(1, (r.wet || 0) + dt / 12); }
}

/** Aileron avant cassé : moins de vitesse et surtout moins d'adhérence en virage, jusqu'au stand (arrêt plus long). */
function breakWing(r, c, ev) {
  if (c.wing || c.out || c.finished || c.pit) return;
  c.wing = true;
  ev.push({ type: 'wing', car: c.id });
}
