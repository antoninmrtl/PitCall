// Tous les réglages d'ÉQUIPIER. Une valeur gêne → une ligne ici, puis `node tools/simulate.js`.
export const CONFIG = {
  // course
  LAP: 600, LAPS: 4,           // mètres par tour, nombre de tours (~75 s)
  TEAMS: 3, PER_TEAM: 2,
  BASE_SPEED: 33,              // m/s de ton écurie au départ de la saison
  RIVAL_SPEED: [32.94, 33.12],   // m/s des deux écuries rivales à la 1re course
  RIVAL_GROWTH: 0.18,         // les rivales gagnent ça à chaque course de la saison
  DRIVER_SPREAD: 0.36,         // écart de talent entre pilotes (m/s)
  NOISE: 0.018,                // forme du moment : ±1,8 % qui varie doucement
  GRID_GAP: 9,                 // mètres entre deux places sur la grille

  // dépassements
  MIN_GAP: 7,                  // une voiture ne peut pas être plus près que ça derrière une autre
  PASS_NEED: 4.2,               // « effort » à accumuler pour doubler (m/s × s d'avance de vitesse)
  SLIP_RANGE: 18, SLIP_BONUS: 0.025, // aspiration : +2,5 % à moins de 18 m derrière une voiture
  REPASS_DELAY: 3,             // une voiture qui vient d'être doublée ne peut pas redoubler avant 3 s

  // énergie partagée de l'écurie (RELAIS) et ordres (ÉQUIPIER)
  ENERGY_MAX: 100, ENERGY_START: 60, ENERGY_REGEN: 9, // par seconde
  // Attaque : +6 % de vitesse pendant 3 s, mais surtout double 3 fois plus vite ; chaque attaque use les pneus
  // de cette voiture (-1 % de vitesse, qui revient de 0,15 %/s) : tout miser sur une seule voiture l'épuise.
  ATTACK_COST: 30, ATTACK_TIME: 3, ATTACK_BONUS: 0.01, ATTACK_PASS: 6, WEAR: 0, WEAR_RECOVER: 0.0015,
  DEFEND_COST: 15, DEFEND_TIME: 3, DEFEND_SLOW: 0.03,    // Défense : la voiture ralentit de 3 % mais personne ne la double pendant 3 s
  ORDER_COOLDOWN: 1,          // s entre deux ordres pour la même voiture

  // saison et garage
  RACES: 5,
  POINTS: [10, 7, 5, 3, 2, 1], // points par place
  MONEY_PER_POINT: 10, MONEY_PER_PASS: 4,
  UPGRADE_MAX: 5,
  UPGRADE_COST: [40, 70, 110, 160, 220],
};

// Améliorations du garage : par niveau.
export const UPGRADES = {
  engine: { name: 'Moteur', desc: '+1,3 % de vitesse', per: 0.013 },
  aero: { name: 'Aéro', desc: 'Double 20 % plus vite', per: 0.2 },
  battery: { name: 'Batterie', desc: 'Énergie +15 % plus vite', per: 0.15 },
  tank: { name: 'Réservoir', desc: '+15 d\'énergie max', per: 15 },
};
