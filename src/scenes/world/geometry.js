import { trackWidths } from '../../core/track.js';
// Géométrie du circuit à l'écran, partagée par tout le décor : points, repère local (tangente, normale,
// courbure), largeur locale, mètres → pixels, tests de place libre, et ombres longues du soleil couchant.

export function seeded(a) { return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (rng, a) => a[Math.floor(rng() * a.length)];

/** Soleil bas en haut à gauche : les ombres partent vers le bas à droite, longues. */
export const SUN = { dx: 1.35, dy: 0.95 };

export function geometry(box, fit, track, cfg, u) {
  const pts = track.pts.map(([x, y]) => fit.map(x, y)), n = pts.length, W = fit.width;
  const K = 6, frame = pts.map((p, i) => {
    const a = pts[(i - K + n) % n], b = pts[(i + K) % n], c = pts[(i + 1) % n];
    const dx = c.x - p.x, dy = c.y - p.y, l = Math.hypot(dx, dy) || 1;
    let d = Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return { tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l, curv: d };
  });
  let per = 0; for (let i = 0; i < n; i++) per += Math.hypot(pts[(i + 1) % n].x - pts[i].x, pts[(i + 1) % n].y - pts[i].y);
  const M = per / cfg.LAP; // pixels par mètre
  const cx = pts.reduce((s, p) => s + p.x, 0) / n, cy = pts.reduce((s, p) => s + p.y, 0) / n;
  const G = {
    box, fit, track, cfg, u, pts, n, W, frame, M, cx, cy,
    occupied: [], // zones déjà prises (cercles) : les arbres et objets les évitent
    labels: [],   // textes peints (dessinés dans la texture à la cuisson)
    wm: trackWidths(track), Wi: (i) => W * G.wm[((i % n) + n) % n], // largeur locale de la piste en px
    corner: (i) => Math.abs(frame[i].curv) > 0.12,
    pitZone: (i) => i < 50 || i > n - 50,
    at: (i, o) => ({ x: pts[i].x + frame[i].nx * o, y: pts[i].y + frame[i].ny * o }),
    outSide: (i) => ((cx - pts[i].x) * frame[i].nx + (cy - pts[i].y) * frame[i].ny > 0 ? -1 : 1),
    inBox: (x, y, m = 4 * u) => x > box.x + m && x < box.x + box.w - m && y > box.y + m && y < box.y + box.h - m,
    /** Distance au tracé > r (en sautant les voisins de `skip`). */
    clearOf: (x, y, r, skip = -1) => pts.every((p, j) => j % 2 || (skip >= 0 && Math.abs(((j - skip + n + n / 2) % n) - n / 2) < 14) || (p.x - x) ** 2 + (p.y - y) ** 2 > r * r),
    trackDist: (x, y) => { let d = Infinity; for (let j = 0; j < n; j += 2) d = Math.min(d, (pts[j].x - x) ** 2 + (pts[j].y - y) ** 2); return Math.sqrt(d); },
    free: (x, y, r) => G.occupied.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r),
    reserve: (x, y, r) => G.occupied.push({ x, y, r }),
    label: (t, x, y, rot, size, color = '#ffffff', alpha = 1) => G.labels.push({ t, x, y, rot, size, color, alpha }),
  };
  return G;
}

/** Rectangle orienté (centre, demi-longueur le long de (tx,ty), demi-largeur le long de la normale). */
export function orect(cx, cy, tx, ty, hl, hw) {
  const nx = -ty, ny = tx;
  return [
    { x: cx - tx * hl - nx * hw, y: cy - ty * hl - ny * hw }, { x: cx + tx * hl - nx * hw, y: cy + ty * hl - ny * hw },
    { x: cx + tx * hl + nx * hw, y: cy + ty * hl + ny * hw }, { x: cx - tx * hl + nx * hw, y: cy - ty * hl + ny * hw },
  ];
}

/** Ombre portée d'un volume de base `poly` et de hauteur h (px) : enveloppe de la base et de la base décalée. */
export function castShadow(g, poly, h, alpha = 0.32) {
  const sh = poly.map((p) => ({ x: p.x + SUN.dx * h, y: p.y + SUN.dy * h }));
  g.fillStyle(0x000000, alpha).fillPoints(hull([...poly, ...sh]), true);
}

function hull(P) {
  const p = [...P].sort((a, b) => a.x - b.x || a.y - b.y), cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
