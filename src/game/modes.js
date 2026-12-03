// Modes hors saison : course rapide (une course au hasard) et défi du jour (même course pour tout le monde
// ce jour-là, graine = date). La saison sauvegardée n'est jamais touchée : on la relit en revenant au menu.
import { G, loadGame } from './state.js';
import { createSeason } from '../core/season.js';
import { pickEvent } from '../core/events.js';
import { pickRival } from '../core/rivalry.js';
import { makeRng } from '../core/rng.js';

export const dailySeed = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const TIRES = ['soft', 'medium', 'hard'];

/** Prépare une course isolée (G.mode = 'quick' ou 'daily'). */
export function startSingle(daily = false) {
  const seed = daily ? dailySeed() : (Math.random() * 1e9) | 0, rng = makeRng(seed);
  const s = createSeason(G.cfg, rng);
  s.year = 1 + Math.floor(rng() * 4); s.raceIndex = Math.floor(rng() * 5);
  const lv = () => Math.floor(rng() * 3);
  s.levels = { engine: lv(), aero: lv(), battery: lv(), tank: lv() };
  s.tires = [TIRES[Math.floor(rng() * 2)], TIRES[Math.floor(rng() * 3)]];
  s.event = pickEvent({ ...s, year: 2 }, rng); s.rival = pickRival(s);
  G.season = s; G.mode = daily ? 'daily' : 'quick'; G.seed = seed;
}

/** Retour au jeu normal : on relit la saison sauvegardée. */
export function endSingle() { G.mode = 'season'; loadGame(); }
export const isSingle = () => G.mode === 'quick' || G.mode === 'daily';
