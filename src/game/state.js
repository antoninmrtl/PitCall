// État partagé entre les écrans : la saison en cours (sauvegardée), la dernière course et son bilan.
import { CONFIG } from '../core/config.js';
import * as store from '../platform/storage.js';

export const G = { cfg: CONFIG, season: null, race: null, res: null, mode: 'season' };

export function loadGame() {
  const saved = store.loadSeason();
  G.season = saved && saved.levels && saved.talent && saved.driverPts ? { ...saved, cfg: CONFIG } : null;
}
// course rapide / défi du jour : rien n'est sauvegardé (la vraie saison reste intacte)
export const saveGame = () => { if (G.season && G.mode === 'season') store.saveSeason(G.season); };
