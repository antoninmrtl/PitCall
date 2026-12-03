// Tracé du circuit (géométrie pure, sans Phaser). Quelques points de contrôle (0..1) lissés en
// spline de Catmull-Rom fermée, puis échantillonnés à pas réguliers : posAt(f) donne la position et
// l'angle à la fraction f du tour (0 = ligne de départ, sur la ligne droite de gauche, vers le haut).
const POINTS = [
  [0.14, 0.78], [0.14, 0.32], [0.24, 0.1], [0.44, 0.08], [0.56, 0.24], [0.5, 0.44],
  [0.68, 0.52], [0.84, 0.3], [0.92, 0.58], [0.82, 0.88], [0.5, 0.93], [0.24, 0.92],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
}

/** Échantillonne le tracé : N points également espacés le long du circuit (coordonnées 0..1). */
export function buildTrack(n = 600) {
  const raw = [], m = POINTS.length;
  for (let i = 0; i < m; i++) {
    const p0 = POINTS[(i - 1 + m) % m], p1 = POINTS[i], p2 = POINTS[(i + 1) % m], p3 = POINTS[(i + 2) % m];
    for (let k = 0; k < 40; k++) raw.push(catmull(p0, p1, p2, p3, k / 40));
  }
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
  return { pts, n, bounds: bounds(pts) };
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
