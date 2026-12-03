// État partagé entre les écrans : la saison en cours (sauvegardée), la dernière course et son bilan.
import { CONFIG } from '../core/config.js';
import * as store from '../platform/storage.js';

export const G = { cfg: CONFIG, season: null, race: null, res: null };

export function loadGame() {
  const saved = store.loadSeason();
  G.season = saved && saved.levels && saved.talent && saved.driverPts ? { ...saved, cfg: CONFIG } : null;
}
export const saveGame = () => { if (G.season) store.saveSeason(G.season); };
