// Commentateur : transforme les événements de course en une phrase courte. Sans Phaser.
import { PLAYER } from './race.js';
import { DRIVERS } from './season.js';

const first = (id) => DRIVERS[id].split(' ')[0];
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const fmt = (t) => t.toFixed(1).replace('.', ',');

/** Renvoie { text, mine } ou null. mine = l'une de tes voitures est concernée. */
export function comment(e, r, rng = Math.random) {
  const car = r.cars[e.car], other = e.over != null ? r.cars[e.over] : e.other != null ? r.cars[e.other] : null;
  const mine = (car && car.team === PLAYER) || (other && other.team === PLAYER);
  const A = car ? first(car.id) : '', B = other ? first(other.id) : '';
  let text = null;
  if (e.type === 'pass') text = e.place === 1 ? `${A} prend la tête !` : pick(rng, [`${A} passe ${B}`, `${A} déborde ${B}`, `${A} prend la place de ${B}`, `Dépassement de ${A} sur ${B}`]);
  else if (e.type === 'duel') text = pick(rng, [`${A} se porte à la hauteur de ${B}`, `${A} et ${B} roue dans roue`, `${A} tente l'extérieur sur ${B}`]);
  else if (e.type === 'duelFail') text = pick(rng, [`${B} ferme la porte à ${A}`, `${B} résiste à ${A}`, `${A} doit renoncer face à ${B}`]);
  else if (e.type === 'crash') text = e.out ? `${A} finit dans le décor` : `Tête-à-queue pour ${A}`;
  else if (e.type === 'puncture') text = `Crevaison pour ${A} !`;
  else if (e.type === 'broken') text = `Moteur cassé pour ${A}`;
  else if (e.type === 'scStart') text = 'Voiture de sécurité en piste';
  else if (e.type === 'scEnd') text = 'Neutralisation terminée, ça repart !';
  else if (e.type === 'bestLap') text = `Meilleur tour pour ${A} : ${fmt(e.time)} s`;
  else if (e.type === 'sector' && mine) text = `${A} : secteur ${e.i + 1} en violet, ${fmt(e.time)} s`;
  else if (e.type === 'wing') text = pick(rng, [`Aileron avant cassé pour ${A}`, `${A} perd un morceau d'aileron`]);
  else if (e.type === 'rainSoon') text = 'La pluie arrive dans 15 s : pneus Pluie au stand ?';
  else if (e.type === 'rainStart') text = 'Il pleut ! La piste devient glissante';
  else if (e.type === 'yellow') text = `Drapeaux jaunes secteur ${e.sec + 1} : interdit de doubler`;
  else if (e.type === 'yellowEnd') text = 'Fin des drapeaux jaunes';
  else if (e.type === 'lastLap') text = 'Dernier tour !';
  else if (e.type === 'pitIn' && !mine) text = `${A} rentre au stand`;
  else if (e.type === 'finish' && e.place === 1) text = `${A} remporte la course !`;
  return text ? { text, mine: mine || e.type.startsWith('rain') } : null;
}
