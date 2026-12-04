// Cartes d'événements : une règle spéciale tirée avant chaque course (sauf la toute première).
// Sans Phaser. `apply` modifie une course fraîchement créée par createRace.
export const EVENTS = [
  { id: 'fragile', name: 'Moteurs fragiles', desc: 'Tous les moteurs chauffent 35 % plus vite.', apply: (r) => { r.heatMul = r.heatMul.map((h) => h * 1.35); } },
  { id: 'surge', name: 'Énergie en abondance', desc: 'L’énergie revient 60 % plus vite pour tout le monde.', apply: (r) => { r.regen = r.regen.map((v) => v * 1.6); } },
  { id: 'drought', name: 'Énergie rare', desc: 'Réserve pleine au départ, mais elle revient 40 % moins vite.', apply: (r) => { r.regen = r.regen.map((v) => v * 0.6); r.energy = r.energyMax.slice(); } },
  { id: 'wide', name: 'Piste large', desc: 'On double 50 % plus facilement.', apply: (r) => { r.passMul = r.passMul.map((v) => v * 1.5); } },
  { id: 'sprint', name: 'Sprint', desc: '3 tours seulement : pas le temps de traîner.', apply: (r) => { r.total = r.cfg.LAP * 3; } },
  { id: 'endurance', name: 'Endurance', desc: '7 tours : pneus et moteurs vont souffrir.', apply: (r) => { r.total = r.cfg.LAP * 7; } },
  { id: 'rain', name: 'Pluie annoncée', desc: 'Une averse en pleine course : passe en pneus Pluie.', apply: (r) => { r.rain = { at: r.total * (0.3 + r.rng() * 0.25) }; } },
  { id: 'reverse', name: 'Grille inversée', desc: 'L’ordre de départ est retourné.', apply: (r) => {
    const byPos = [...r.cars].sort((a, b) => b.s - a.s), places = byPos.map((c) => c.s);
    byPos.reverse().forEach((c, i) => { c.s = places[i]; });
  } },
];
export const eventById = (id) => EVENTS.find((e) => e.id === id) || null;

/** Tire l'événement de la prochaine course (null pour la toute première, qui sert d'apprentissage). */
export function pickEvent(season, rng) {
  if (season.year === 1 && season.raceIndex === 0) return null;
  if (rng() < 0.2) return null; // parfois une course normale
  const pool = EVENTS.filter((e) => e.id !== season.event);
  return pool[Math.floor(rng() * pool.length)].id;
}

/** Applique l'événement à une course (ne fait rien si id est null). */
export function applyEvent(race, id) { eventById(id)?.apply(race); race.event = id || null; }
