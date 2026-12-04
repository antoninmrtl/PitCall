// Tous les réglages de PIT CALL. Une valeur gêne → une ligne ici, puis `node tools/simulate.js`.
export const CONFIG = {
  // course
  LAP: 560, LAPS: 5,           // mètres par tour, nombre de tours (~95 s)
  TEAMS: 3, PER_TEAM: 2,
  BASE_SPEED: 33.8,             // m/s de ton écurie au départ de la saison
  RIVAL_SPEED: [33.36, 33.52],   // m/s des deux écuries rivales à la 1re course
  RIVAL_GROWTH: 0.18,         // les rivales gagnent ça à chaque course de la saison
  YEAR_GROWTH: 0.3,           // … et ça à chaque nouvelle saison (tu gardes une partie de ton garage)
  DRIVER_SPREAD: 0.36,         // écart de talent entre pilotes (m/s)
  NOISE: 0.018,                // forme du moment : ±1,8 % qui varie doucement
  GRID_GAP: 14,                // mètres entre deux places sur la grille (peloton moins serré au départ)

  // dépassements
  MIN_GAP: 7,                  // une voiture ne peut pas être plus près que ça derrière une autre
  PASS_NEED: 4.2,               // « effort » à accumuler pour doubler (m/s × s d'avance de vitesse)
  SLIP_RANGE: 18, SLIP_BONUS: 0.025, // aspiration : +2,5 % à moins de 18 m derrière une voiture
  REPASS_DELAY: 3,             // une voiture qui vient d'être doublée ne peut pas redoubler avant 3 s

  // énergie partagée de l'écurie (RELAIS) et ordres (PIT CALL)
  ENERGY_MAX: 100, ENERGY_START: 60, ENERGY_REGEN: 3, TANK_REGEN: 1.2, // par seconde ; TANK_REGEN = bonus de recharge par niveau de Réservoir
  // Attaque : +1 % de vitesse pendant 3 s, mais surtout double 6 fois plus vite ; elle chauffe le moteur et use les pneus.
  ATTACK_COST: 40, ATTACK_TIME: 4, ATTACK_BONUS: 0.06, ATTACK_PASS: 10, // Attaque : chère mais décisive (+6 % pendant 4 s, se porte à côté si proche)
  DEFEND_COST: 15, DEFEND_TIME: 5, DEFEND_SLOW: 0, DEFEND_STOP: 0.25, // Défense : ferme la trajectoire 4 s (dépassement ×0,4 contre une attaque, bloqué sinon)
  ORDER_COOLDOWN: 1,          // s entre deux ordres pour la même voiture
  // Économie (gratuit) : la voiture ralentit de 4 % pendant 4 s, mais l'écurie récupère de l'énergie,
  // le moteur refroidit 4 fois plus vite et les pneus s'usent 2 fois moins.
  ECO_TIME: 4, ECO_SLOW: 0.04, ECO_REGEN: 4, ECO_COOL: 4, ECO_WEAR: 0.5,

  // pneus : grip = bonus de vitesse neuf, life = secondes avant d'être « usés » (30 % de gomme)
  WORN: 0.3, WORN_MALUS: 0.12, ATTACK_WEAR: 1.1, PUNCTURE_AT: 0.12, PUNCTURE_RATE: 0.25, PUNCTURE_SLOW: 0.4, // sous 30 % de gomme : jusqu'à -12 % de vitesse
  // stand : la voie des stands longe la ligne droite de départ (40 m avant, 40 m après)
  PIT_IN: 40, PIT_OUT: 40, PIT_SPEED: 0.7, STOP_TIME: 1, WING_FIX: 2, BOX_GAP: 10, PIT_COOL: 0.3,
  // moteur : chaleur 0..1. Attaque +0,15, Défense +0,06, refroidit de 0,035/s. Voyant à 0,7 ;
  // au-delà de 0,8, risque de casse (abandon) qui grimpe vite. Jamais de casse sans voyant allumé avant.
  HEAT_ATTACK: 0.2, HEAT_DEFEND: 0.06, HEAT_DECAY: 0.035, HEAT_WARN: 0.7, HEAT_RISK: 0.8, FAIL_RATE: 1.2,

  // saison et garage
  RACES: 5,
  POINTS: [10, 7, 5, 3, 2, 1], // points par place
  MONEY_PER_POINT: 10, MONEY_PER_PASS: 4,
  UPGRADE_MAX: 5,
  // intersaison : part du garage gardée de base / avec le Bureau d'études, talent par Stage de pilotage (cumulatif), argent du Gros sponsor
  CARRY: 0.6, RND_KEEP: 1, STAGE: 0.1, BIG_SPONSOR: 600,
  UPGRADE_COST: [40, 70, 110, 160, 220],
};

export const TIRES = {
  soft: { name: 'Tendre', short: 'T', grip: 0.045, life: 34, color: 0xff3b30 },
  medium: { name: 'Médium', short: 'M', grip: 0.02, life: 58, color: 0xffcc00 },
  hard: { name: 'Dure', short: 'D', grip: -0.025, life: 88, color: 0xf2f2f2 },
  wet: { name: 'Pluie', short: 'P', grip: -0.06, life: 64, color: 0x2e9bff, wet: true }, // seulement si la pluie est annoncée
};

// Améliorations du garage : par niveau.
export const UPGRADES = {
  engine: { name: 'Moteur', desc: '+0,3 % de vitesse, chauffe moins', per: 0.003 },
  aero: { name: 'Aéro', desc: 'Double bien plus vite', per: 1 },
  battery: { name: 'Batterie', desc: 'Énergie +60 % plus vite', per: 0.6 },
  tank: { name: 'Réservoir', desc: "+20 d'énergie max, recharge +1,2/s", per: 20 },
};
