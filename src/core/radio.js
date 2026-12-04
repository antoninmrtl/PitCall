// Radio d'équipe : de temps en temps, l'ingénieur pose une question sur une de tes voitures.
// Oui = un petit effet tout de suite (souvent un pari), Non (ou pas de réponse) = rien. Sans Phaser.
import { PLAYER, running } from './race.js';

const letter = (c) => (c.slot ? 'B' : 'A');
const near = (a, b, d) => a && b && Math.abs(a.s - b.s) < d;

/** Questions possibles : when = situation qui la rend logique, yes = effet du Oui, ok = phrase après le Oui. */
const QUESTIONS = [
  { id: 'cool', when: (r, c) => c.heat >= r.cfg.HEAT_WARN * 0.75,
    text: (c) => `${letter(c)} : le moteur chauffe. On le refroidit 5 s ?`,
    yes: (r, c) => { c.heat = Math.max(0, c.heat - 0.3); c.ecoUntil = r.t + 5; c.attackUntil = 0; },
    ok: (c) => `${letter(c)} lève le pied : moteur refroidi` },
  { id: 'tires', when: (r, c) => c.tread < 0.55 && c.tread > 0.2 && !c.puncture,
    text: (c) => `${letter(c)} : pneus à la peine. On les ménage 6 s ?`,
    yes: (r, c) => { c.tread = Math.min(1, c.tread + 0.05); c.temp = Math.min(c.temp, 0.7); c.ecoUntil = r.t + 6; c.attackUntil = 0; },
    ok: (c) => `${letter(c)} ménage ses pneus : +5 % de gomme` },
  { id: 'push', when: (r, c) => c.ahead && c.ahead.team !== PLAYER && c.ahead.s - c.s < 25 && c.heat < r.cfg.HEAT_WARN,
    text: (c) => `${letter(c)} est dans l'aspiration. On pousse 3 s, sans énergie ?`,
    yes: (r, c) => { c.attackUntil = Math.max(c.attackUntil, r.t + 3); c.heat = Math.min(1, c.heat + 0.15); },
    ok: (c) => `${letter(c)} pousse : le moteur chauffe un peu` },
  { id: 'swap', when: (r, c) => { const m = mate(r, c); return m && !r.yellow && m.s > c.s && near(c, m, 20) && c.want > m.want * 1.01 && !m.puncture; },
    text: (c) => `${letter(c)} va plus vite que ${letter(mate(null, c))}. On les échange ?`,
    yes: (r, c) => { const m = mate(r, c); c.duel = m.id; c.duelUntil = r.t + 4; m.hitUntil = r.t + 2; m.defendUntil = 0; },
    ok: (c) => `${letter(mate(null, c))} laisse passer ${letter(c)}` },
  { id: 'wing', when: (r) => r.t > 20,
    text: (c) => `${letter(c)} demande moins d'aileron. On tente ?`,
    yes: (r, c, rng) => { const good = rng() < 0.6; c.base *= good ? 1.012 : 0.992; return good; },
    ok: (c, good) => (good ? `Bon réglage : ${letter(c)} va un peu plus vite` : `Raté : ${letter(c)} perd un peu d'appui`) },
];

let lastRace = null; // pour mate(null, c) (texte) : la course en cours
function mate(r, c) { r = r || lastRace; return r?.cars.find((o) => o.team === c.team && o.id !== c.id && running(o) && !o.pit); }

/** Choisit une question logique pour une de tes voitures (ou null). `asked` = ids déjà posés cette course. */
export function pickRadio(r, rng, asked = []) {
  lastRace = r;
  if (r.sc || r.yellow || r.total - Math.max(...r.cars.map((c) => c.s)) < r.cfg.LAP * 0.5) return null;
  const mine = r.cars.filter((c) => c.team === PLAYER && running(c) && !c.pit && !c.pitReq && c.duel == null);
  const opts = [];
  for (const c of mine) for (const q of QUESTIONS) if (!asked.includes(q.id) && q.when(r, c)) opts.push({ q, c });
  if (!opts.length) return null;
  const { q, c } = opts[Math.floor(rng() * opts.length)];
  return { id: q.id, car: c.id, text: q.text(c) };
}

/** Réponse du joueur. Renvoie la phrase à afficher, ou null (Non, ou plus possible). */
export function answerRadio(r, radio, yes, rng) {
  lastRace = r;
  const c = r.cars[radio.car], q = QUESTIONS.find((x) => x.id === radio.id);
  if (!yes || !q || !running(c) || c.pit || r.sc || (q.id === 'swap' && !q.when(r, c))) return null;
  const res = q.yes(r, c, rng);
  return q.ok(c, res);
}
