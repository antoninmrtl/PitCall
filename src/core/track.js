// Tracé du circuit (géométrie pure, sans Phaser). Quelques points de contrôle (0..1) lissés en
// spline de Catmull-Rom fermée, puis échantillonnés à pas réguliers : posAt(f) donne la position et
// l'angle à la fraction f du tour (0 = ligne de départ, sur la ligne droite de gauche, vers le haut).
// Circuits : points de contrôle (0..1). Le 1er segment est la ligne droite des stands (à gauche, vers le haut).
// Chaque tracé est lissé jusqu'à ce qu'aucun virage ne soit plus serré que MIN_RADIUS (pas de « pointe » où
// la piste et les voitures se tordent). Vérifier un nouveau tracé : rayon, écart entre portions, place des stands.
export const TRACKS = {
  val: { name: 'Val d’Ombre', desc: 'Équilibré, une chicane au milieu', pts: [[0.14, 0.58], [0.14, 0.3], [0.26, 0.1], [0.46, 0.1], [0.56, 0.3], [0.62, 0.48], [0.8, 0.42], [0.9, 0.62], [0.8, 0.88], [0.5, 0.92], [0.24, 0.9], [0.14, 0.8]],
    style: { grass: [0x86c463, 0x7cba59], curb: [0xe2483b, 0xffffff], sand: 0xe6d3a3 } },
  port: { name: 'Port-Azur', desc: 'Rapide, vibreurs bleus et jaunes', pts: [[0.14, 0.58], [0.14, 0.28], [0.24, 0.1], [0.42, 0.12], [0.56, 0.26], [0.72, 0.1], [0.88, 0.2], [0.86, 0.44], [0.9, 0.7], [0.76, 0.9], [0.5, 0.86], [0.3, 0.92], [0.14, 0.8]],
    style: { grass: [0x7fc77a, 0x74bd70], curb: [0x2e6bff, 0xffd23f], sand: 0xf0dfb0 } },
  cretes: { name: 'Les Crêtes', desc: 'Sinueux : les pneus souffrent', pts: [[0.14, 0.58], [0.14, 0.26], [0.28, 0.1], [0.46, 0.18], [0.52, 0.4], [0.7, 0.44], [0.74, 0.16], [0.9, 0.24], [0.9, 0.56], [0.82, 0.86], [0.58, 0.9], [0.46, 0.72], [0.32, 0.92], [0.14, 0.8]],
    style: { grass: [0xa3b85a, 0x98ae50], curb: [0xe2483b, 0xffffff], sand: 0xd9c08a } },
  anneau: { name: 'Anneau Nord', desc: 'Très rapide, vibreurs bleus et jaunes', pts: [[0.14, 0.58], [0.14, 0.3], [0.26, 0.1], [0.52, 0.08], [0.78, 0.12], [0.9, 0.34], [0.8, 0.56], [0.9, 0.78], [0.72, 0.94], [0.4, 0.94], [0.2, 0.9], [0.14, 0.78]],
    style: { grass: [0x6fbf86, 0x64b47b], curb: [0x2e6bff, 0xffd23f], sand: 0xe6d3a3 } },
  baie: { name: 'Baie des Pins', desc: 'Longue ligne droite, épingle au bout', pts: [[0.14, 0.58], [0.14, 0.2], [0.26, 0.09], [0.6, 0.09], [0.84, 0.1], [0.92, 0.2], [0.84, 0.31], [0.6, 0.33], [0.46, 0.42], [0.52, 0.56], [0.8, 0.6], [0.9, 0.74], [0.8, 0.9], [0.5, 0.9], [0.24, 0.9], [0.14, 0.8]],
    style: { grass: [0x78c26a, 0x6db85f], curb: [0xe2483b, 0xffffff], sand: 0xeedcae } },
  rivelle: { name: 'Rivelle', desc: 'S rapides enchaînés', pts: [[0.14, 0.58], [0.14, 0.26], [0.24, 0.1], [0.36, 0.26], [0.48, 0.08], [0.6, 0.26], [0.72, 0.08], [0.88, 0.16], [0.9, 0.4], [0.74, 0.52], [0.88, 0.7], [0.8, 0.9], [0.56, 0.8], [0.36, 0.92], [0.14, 0.8]],
    style: { grass: [0x8cc35e, 0x82b955], curb: [0x1f9e6b, 0xffffff], sand: 0xe3cf9a } },
  quais: { name: 'Quais de Lune', desc: 'En ville : virages à angle droit', pts: [[0.14, 0.58], [0.14, 0.14], [0.4, 0.12], [0.42, 0.36], [0.64, 0.36], [0.66, 0.1], [0.9, 0.12], [0.9, 0.6], [0.7, 0.62], [0.7, 0.9], [0.32, 0.9], [0.2, 0.9], [0.14, 0.8]],
    style: { grass: [0x6fa86b, 0x669f62], curb: [0xf2f2f2, 0x30343c], sand: 0xd8cfbd } },
  lac: { name: 'Lac Vert', desc: 'Courbes rapides le long du lac', pts: [[0.14, 0.58], [0.14, 0.3], [0.2, 0.12], [0.42, 0.08], [0.6, 0.2], [0.74, 0.08], [0.9, 0.18], [0.9, 0.44], [0.72, 0.5], [0.56, 0.62], [0.7, 0.74], [0.9, 0.78], [0.84, 0.94], [0.5, 0.94], [0.26, 0.9], [0.14, 0.8]],
    style: { grass: [0x74c48a, 0x69ba7f], curb: [0xff8a1f, 0xffffff], sand: 0xe8d8a6, lake: true } },
};
export const TRACK_IDS = Object.keys(TRACKS);
/** Circuit de la course n° raceIndex (0..) : 5 courses par saison, la saison suivante reprend le calendrier où il s'est arrêté. */
export const trackForRace = (raceIndex, year = 1) => TRACK_IDS[(raceIndex + (year - 1) * 5) % TRACK_IDS.length];
const MIN_RADIUS = 0.095;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
}
/** n points également espacés le long d'un contour fermé. */
function resample(raw, n) {
  const len = [0];
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const total = len[raw.length], pts = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total;
    while (len[j + 1] < d) j++;
    const a = raw[j], b = raw[(j + 1) % raw.length], k = (d - len[j]) / (len[j + 1] - len[j] || 1);
    pts.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  }
  return pts;
}
/** Rayon du cercle qui passe par 3 points espacés autour de i. */
function radius(pts, i) {
  const n = pts.length, a = pts[(i - 10 + n) % n], b = pts[i], c = pts[(i + 10) % n];
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  return area < 1e-12 ? Infinity : (ab * bc * ca) / (4 * area);
}

const cache = {};
/** Échantillonne un circuit : n points également espacés (coordonnées 0..1). */
export function buildTrack(id = 'val', n = 600) {
  if (cache[id]) return cache[id];
  const P = (TRACKS[id] || TRACKS.val).pts, m = P.length, raw = [];
  for (let i = 0; i < m; i++) {
    const p0 = P[(i - 1 + m) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m];
    for (let k = 0; k < 40; k++) raw.push(catmull(p0, p1, p2, p3, k / 40));
  }
  let pts = resample(raw, n);
  for (let it = 0; it < 200; it++) { // on n'adoucit que les virages trop serrés
    const r = pts.map((_, i) => radius(pts, i));
    if (Math.min(...r) >= MIN_RADIUS) break;
    pts = resample(pts.map((p, i) => {
      if (r[i] >= MIN_RADIUS * 1.3) return p;
      let x = 0, y = 0;
      for (let k = -4; k <= 4; k++) { const q = pts[(i + k + n) % n]; x += q[0]; y += q[1]; }
      return [x / 9, y / 9];
    }), n);
  }
  const t = TRACKS[id] || TRACKS.val;
  return (cache[id] = { id, name: t.name, desc: t.desc, style: t.style, pts, n, bounds: bounds(pts) });
}

function bounds(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/** Position (0..1), angle (radians) et normale à la fraction f du tour. */
export function posAt(track, f) {
  const { pts, n } = track, x = (((f % 1) + 1) % 1) * n, i = Math.floor(x), k = x - i;
  const a = pts[i % n], b = pts[(i + 1) % n];
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return { x: a[0] + dx * k, y: a[1] + dy * k, angle: Math.atan2(dy, dx), nx: -dy / l, ny: dx / l };
}

/** Profil de vitesse le long du tour (n valeurs, moyenne 1) : on freine avant les virages serrés,
 *  on accélère dans les lignes droites. Identique pour toutes les voitures : l'équité ne change pas. */
const profiles = {};
export function speedProfile(track) {
  if (profiles[track.id]) return profiles[track.id];
  return (profiles[track.id] = makeProfile(track));
}
function makeProfile(track) {
  // Simulation de tour simplifiée : vitesse max en virage = racine(adhérence × rayon), puis on accélère
  // en sortie (moins fort quand on va vite : la traînée) et on freine plus fort avant le virage.
  const { pts, n } = track, K = 5, ds = 600 / n, ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  let P = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; P += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const R = pts.map((p, i) => { const d = ang(pts[(i - K + n) % n], p) - ang(p, pts[(i + K) % n]); const t = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); return t < 1e-4 ? 1e9 : (K * ds) / t; });
  const V = 42, ALAT = 22, ACC = 11, BRK = 16;
  const v = R.map((r) => Math.min(V, Math.sqrt(ALAT * r)));
  for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; v[j] = Math.min(v[j], Math.sqrt(v[i] ** 2 + 2 * (ACC * (1 - (v[i] / V) ** 2) + 0.4) * ds)); }
  for (let p = 0; p < 2; p++) for (let i = n - 1; i >= 0; i--) { const j = (i - 1 + n) % n; v[j] = Math.min(v[j], Math.sqrt(v[i] ** 2 + 2 * BRK * ds)); }
  const inv = v.reduce((a, b) => a + 1 / b, 0) / n; // normalisé pour garder le même temps au tour
  return v.map((x) => x * inv);
}

/** Largeur relative de la piste en chaque point (moyenne ~1), comme un vrai circuit : épingles et gros freinages
 *  élargis (place pour dépasser), courbes rapides un peu plus étroites, petites variations sur les droites,
 *  et largeur normale autour de la ligne des stands (la voie des stands ne bouge pas). Calculée une fois par circuit. */
export function trackWidths(track) {
  if (track._wid) return track._wid;
  const P = track.pts, n = P.length, K = 6, curv = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = P[(i - K + n) % n], p = P[i], b = P[(i + K) % n];
    let d = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
    curv[i] = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  }
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const avg = (arr, r) => arr.map((_, i) => { let s = 0; for (let k = -r; k <= r; k++) s += arr[(i + k + n) % n]; return s / (2 * r + 1); });
  const c = avg(curv, 8);
  const cmax = Math.max(...c) || 1; // courbure relative : 1 = le virage le plus serré du circuit
  let w = c.map((v, i) => { const a = v / cmax; return 1 + 0.34 * ss(0.55, 0.9, a) - 0.13 * ss(0.15, 0.3, a) * (1 - ss(0.45, 0.6, a)) + 0.05 * Math.sin((i / n) * Math.PI * 6 + 1.3); });
  w = avg(avg(w, 10), 10); // transitions progressives (pas de marche d'escalier)
  for (let i = 0; i < n; i++) { const d = Math.min(i, n - i); const k = ss(50, 75, d); w[i] = 1 + (w[i] - 1) * k; } // ligne des stands : largeur normale
  track._wid = w;
  return w;
}
/** Largeur relative à la fraction de tour f. */
export function widthAt(track, f) {
  const w = trackWidths(track), n = w.length, x = (((f % 1) + 1) % 1) * n, i = Math.floor(x) % n, k = x - Math.floor(x);
  return w[i] * (1 - k) + w[(i + 1) % n] * k;
}
