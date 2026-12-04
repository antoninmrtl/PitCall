// Sauvegarde locale : saison en cours, record, réglages. try/catch partout : en navigation privée
// Clés de sauvegarde « equipier.* » gardées depuis le renommage en Pit Call (records conservés).
// ou dans l'iframe d'un portail, localStorage peut être refusé ; on garde alors tout en mémoire.
const mem = {};
function get(key) { try { const v = localStorage.getItem(key); return v === null ? mem[key] ?? null : v; } catch { return mem[key] ?? null; } }
function set(key, v) { mem[key] = v; try { localStorage.setItem(key, v); } catch { /* ignoré */ } }
function del(key) { delete mem[key]; try { localStorage.removeItem(key); } catch { /* ignoré */ } }

export function loadSeason() { try { return JSON.parse(get('equipier.saison')); } catch { return null; } }
export function saveSeason(s) { const { cfg, ...data } = s; set('equipier.saison', JSON.stringify(data)); }
export function clearSeason() { del('equipier.saison'); }

export const loadBest = () => Number(get('equipier.record')) || 0;
/** Enregistre les points de saison s'ils battent le record ; renvoie true si nouveau record. */
export function saveBest(pts) { if (pts > loadBest()) { set('equipier.record', String(pts)); return true; } return false; }
export const loadTitles = () => Number(get('equipier.titres')) || 0;
export const addTitle = () => set('equipier.titres', String(loadTitles() + 1));

export const tutoSeen = () => get('equipier.tuto') === '1';
export const setTutoSeen = () => set('equipier.tuto', '1');
export const loadMuted = () => get('equipier.muet') === '1';
export const saveMuted = (on) => set('equipier.muet', on ? '1' : '0');
export const loadCamera = () => get('equipier.camera') || 'tv';
export const saveCamera = (id) => set('equipier.camera', id);
// médailles : liste d'identifiants gagnés (toutes saisons confondues)
export function loadMedals() { try { return JSON.parse(get('equipier.medailles')) || []; } catch { return []; } }
/** Ajoute des médailles ; renvoie celles qui sont nouvelles. */
export function addMedals(ids) {
  const have = loadMedals(), fresh = ids.filter((id) => !have.includes(id));
  if (fresh.length) set('equipier.medailles', JSON.stringify([...have, ...fresh]));
  return fresh;
}
// défi du jour : meilleur score du jour { day, best }
export function loadDaily(day) { try { const d = JSON.parse(get('equipier.defi')); return d && d.day === day ? d.best : null; } catch { return null; } }
export function saveDaily(day, pts) { const b = loadDaily(day); if (b === null || pts > b) { set('equipier.defi', JSON.stringify({ day, best: pts })); return true; } return false; }
