// Abords du circuit : dégagements (graviers ou asphalte peint selon le virage), murs de pneus et grillages,
// panneaux publicitaires, mâts d'éclairage, tour de contrôle, parkings, forêt aux ombres longues.
import { castShadow, orect, seeded, pick, SUN } from './geometry.js';

const GRAVEL = [0x9c8a66, 0x8f7e5c, 0xa99673, 0x806f50];
const RUNOFF = 0x44464c, TURF = 0x3e6b33;
const SPONSORS = [['Kestrel', 0x1d2230, '#ffd23f'], ['Vélia', 0xc72a24, '#ffffff'], ['Pit Call', 0xffd23f, '#1d2230'], ['Azur', 0x2e6bff, '#ffffff'], ['Prune', 0x8c4fe0, '#ffffff'], ['Norda', 0xf2f2f2, '#c72a24']];
const CARS = [0xf2f2f2, 0x1c1c1e, 0x9aa0a8, 0xc72a24, 0x2e6bff, 0x3a5f8a, 0x6b6f76, 0xe0c46c];
const TREE = [0x1d3517, 0x26421d, 0x325426, 0x4a6a30];

/** Tronçons de virage : [début, fin, côté extérieur, courbure max]. */
function corners(G) {
  const { n, frame } = G, segs = [];
  let i0 = -1;
  for (let i = 0; i <= n; i++) {
    const c = i < n && G.corner(i);
    if (c && i0 < 0) i0 = i;
    if (!c && i0 >= 0) {
      let s = 0, mx = 0; for (let k = i0; k < i; k++) { s += frame[k].curv; mx = Math.max(mx, Math.abs(frame[k].curv)); }
      segs.push({ a: i0, b: i - 1, side: -Math.sign(s), max: mx });
      i0 = -1;
    }
  }
  return segs;
}

/** Dégagements extérieurs : bac à graviers (virages serrés) ou asphalte peint + gazon synthétique (rapides). */
export function drawRunoffs(g, G) {
  const { n, W, u, M } = G, rng = seeded(31), kw = Math.max(2.4 * u, W * 0.085);
  for (const sg of corners(G)) {
    if (sg.b - sg.a < 3) continue;
    const gravel = sg.max > 0.22, s = sg.side, len = sg.b - sg.a + 16, R = gravel ? 1.12 : 1.0;
    const inner = [], outer = [];
    for (let k = 0; k <= len; k++) {
      const i = (sg.a - 8 + k + n) % n, env = Math.sin((Math.PI * k) / len) ** 0.6;
      const hw = G.Wi(i) / 2, oIn = s * (hw + kw), oOut = s * (hw + kw + Math.max(W * 0.3, W * R - hw - kw) * env); // part du bord réel (piste plus ou moins large)
      const p = G.at(i, oOut);
      if (G.pitZone(i) || !G.clearOf(p.x, p.y, W * 0.62, i)) { if (outer.length > 2) break; inner.length = 0; outer.length = 0; continue; }
      inner.push(G.at(i, oIn)); outer.push(p);
    }
    if (outer.length < 4) continue;
    const poly = inner.concat([...outer].reverse());
    if (gravel) {
      g.fillStyle(GRAVEL[0], 1).fillPoints(poly, true);
      for (let k = 0; k < outer.length * 10; k++) { // grain du gravier
        const j = Math.floor(rng() * outer.length), t = rng(), a = inner[j], b = outer[j];
        g.fillStyle(pick(rng, GRAVEL), 0.9).fillCircle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, (0.25 + rng() * 0.25) * M);
      }
      for (let k = 0; k < outer.length; k++) { // mur de pneus + grillage au fond du bac
        const p = outer[k], q = outer[Math.min(outer.length - 1, k + 1)], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1;
        for (let t = 0; t < l; t += 0.75 * M) {
          const x = p.x + (dx / l) * t, y = p.y + (dy / l) * t;
          g.fillStyle(0x000000, 0.3).fillCircle(x + 0.25 * M, y + 0.3 * M, 0.42 * M);
          g.fillStyle(0x15161a, 1).fillCircle(x, y, 0.38 * M);
          g.fillStyle(Math.floor(t / (3 * M)) % 2 ? 0xc72a24 : 0xe8e8e8, 1).fillCircle(x, y, 0.16 * M);
        }
      }
    } else {
      g.fillStyle(TURF, 1).fillPoints(poly, true);
      const mid = outer.map((p, j) => ({ x: inner[j].x + (p.x - inner[j].x) * 0.55, y: inner[j].y + (p.y - inner[j].y) * 0.55 }));
      g.fillStyle(RUNOFF, 1).fillPoints(inner.concat([...mid].reverse()), true);
      for (let j = 0; j < inner.length - 1; j++) { // bande peinte rouge et blanche le long du vibreur
        const a = inner[j], b = inner[j + 1], c = mid[j + 1], d = mid[j];
        const lerp = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
        g.fillStyle(j % 2 ? 0xc72a24 : 0xe8e8e8, 0.85).fillPoints([a, b, lerp(b, c, 0.25), lerp(a, d, 0.25)], true);
      }
    }
    for (let j = 0; j < outer.length; j += 3) G.reserve(outer[j].x, outer[j].y, W * 0.3);
  }
}

/** Panneaux publicitaires (avec nom) et mâts d'éclairage le long des lignes droites, côté extérieur. */
export function drawTrackside(g, G) {
  const { n, W, M, u } = G;
  for (let i = 8; i < n; i += 22) {
    if (G.corner(i) || G.pitZone(i)) continue;
    const s = G.outSide(i), f = G.frame[i], p = G.at(i, s * W * 1.42);
    if (!G.clearOf(p.x, p.y, W * 1.15, i) || !G.inBox(p.x, p.y, 8 * u) || !G.free(p.x, p.y, 2 * M)) continue;
    const [name, bg, fg] = SPONSORS[(i / 22 | 0) % SPONSORS.length], hl = 4.2 * M, hw = 0.45 * M;
    const poly = orect(p.x, p.y, f.tx, f.ty, hl, hw);
    castShadow(g, poly, 1.6 * M, 0.3);
    g.fillStyle(bg, 1).fillPoints(poly, true);
    g.lineStyle(0.15 * M, 0x000000, 0.5).strokePoints(poly, true, true);
    let rot = Math.atan2(f.ty, f.tx); if (Math.cos(rot) < 0) rot += Math.PI; // texte jamais à l'envers
    G.label(name, p.x, p.y, rot, 0.95 * M, fg, 1);
    G.reserve(p.x, p.y, hl);
  }
  for (let i = 30; i < n; i += 75) { // mâts d'éclairage : base carrée, ombre très longue et fine
    if (G.pitZone(i)) continue;
    const s = G.outSide(i), p = G.at(i, s * W * 1.75);
    if (!G.clearOf(p.x, p.y, W * 1.4, i) || !G.inBox(p.x, p.y, 10 * u) || !G.free(p.x, p.y, 2 * M)) continue;
    const base = orect(p.x, p.y, 1, 0, 0.5 * M, 0.5 * M);
    castShadow(g, base, 16 * M, 0.22);
    const top = { x: p.x + SUN.dx * 16 * M, y: p.y + SUN.dy * 16 * M }; // ombre de la rampe de projecteurs au bout
    g.fillStyle(0x000000, 0.3).fillRect(top.x - 1.4 * M, top.y - 0.5 * M, 2.8 * M, 1 * M);
    // vu d'en haut : la rampe de projecteurs au-dessus du mât (cadre sombre, lampes chaudes)
    g.fillStyle(0x2a2c31, 1).fillRect(p.x - 1.5 * M, p.y - 0.6 * M, 3 * M, 1.2 * M);
    for (let k = -1; k <= 1; k++) g.fillStyle(0xfff1c8, 1).fillCircle(p.x + k * 0.95 * M, p.y, 0.35 * M);
    G.reserve(p.x, p.y, 2 * M);
  }
}

/** Tour de contrôle face à la ligne d'arrivée (côté opposé aux stands), toit vitré, ombre longue. */
export function drawBuildings(g, G) {
  const { W, M, u } = G, f = G.frame[0];
  for (const off of [-2.1, -2.6, -3.2]) {
    const p = G.at(0, off * W);
    if (!G.clearOf(p.x, p.y, W * 1.5) || !G.inBox(p.x, p.y, 14 * M) || !G.free(p.x, p.y, 8 * M)) continue;
    const foot = orect(p.x, p.y, f.tx, f.ty, 7 * M, 4.5 * M);
    castShadow(g, foot, 14 * M, 0.34);
    g.fillStyle(0x4a4e57, 1).fillPoints(foot, true);
    g.fillStyle(0x1c2a3a, 1).fillPoints(orect(p.x, p.y, f.tx, f.ty, 6.2 * M, 3.4 * M), true); // verrière
    for (let k = -2; k <= 2; k++) { const q = { x: p.x + f.tx * k * 2.4 * M, y: p.y + f.ty * k * 2.4 * M }; g.lineStyle(0.15 * M, 0x8fb8e0, 0.5).lineBetween(q.x - f.nx * 3.4 * M, q.y - f.ny * 3.4 * M, q.x + f.nx * 3.4 * M, q.y + f.ny * 3.4 * M); }
    g.fillStyle(0xffffff, 0.18).fillPoints(orect(p.x - f.tx * 2 * M, p.y - f.ty * 2 * M, f.tx, f.ty, 2 * M, 3.4 * M), true); // reflet du ciel
    G.label('Pit Call', p.x - f.nx * 4.9 * M, p.y - f.ny * 4.9 * M, Math.atan2(f.ty, f.tx), 1.2 * M, '#ffd23f', 1);
    G.reserve(p.x, p.y, 8 * M);
    void u;
    break;
  }
}

/** Parkings : jusqu'à deux, dans les plus grands espaces libres ; places peintes, voitures garées. */
/** Lac dans l'espace libre le plus grand (circuits avec style.lake) : rive sableuse, eau en dégradé, reflets, roseaux. */
export function drawLake(g, G) {
  if (!G.track.style?.lake) return;
  const { box, W, u, pts, n } = G, rng = seeded(71);
  const pitDist = (x, y) => { let d = Infinity; for (let j = 0; j < n; j += 3) if (G.pitZone(j)) d = Math.min(d, Math.hypot(pts[j].x - x, pts[j].y - y)); return d; };
  let best = null;
  for (let k = 0; k < 900; k++) {
    const x = box.x + rng() * box.w, y = box.y + 50 * u + rng() * (box.h - 50 * u), d = Math.min(G.trackDist(x, y) - W * 1.7, x - box.x, box.x + box.w - x, y - box.y - 40 * u, box.y + box.h - y, pitDist(x, y) - W * 6);
    if (!best || d > best.d) best = { x, y, d };
  }
  if (!best || best.d < 14 * u) return;
  const R = Math.min(best.d, 90 * u), N = 40, ph = [rng() * 6, rng() * 6, rng() * 6];
  const ring = (s) => Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.283, r = R * s * (0.82 + 0.1 * Math.sin(2 * a + ph[0]) + 0.06 * Math.sin(3 * a + ph[1]) + 0.04 * Math.sin(5 * a + ph[2])); return { x: best.x + Math.cos(a) * r * 1.25, y: best.y + Math.sin(a) * r * 0.85 }; });
  g.fillStyle(0xcdbb8a, 1).fillPoints(ring(1.06), true);
  const deep = [0x3f8fb0, 0x3784a6, 0x2f7899, 0x296d8d, 0x23627f];
  deep.forEach((c, i) => g.fillStyle(c, 1).fillPoints(ring(1 - i * 0.16), true));
  for (let k = 0; k < 26; k++) { // reflets du ciel
    const a = rng() * 6.283, d = Math.sqrt(rng()) * R * 0.7, x = best.x + Math.cos(a) * d * 1.2, y = best.y + Math.sin(a) * d * 0.8, l = (3 + rng() * 7) * u;
    g.lineStyle(0.5 * u, 0xd8f0ff, 0.25 + rng() * 0.25).lineBetween(x - l / 2, y, x + l / 2, y);
  }
  for (let k = 0; k < 60; k++) { // roseaux sur la rive
    const p = ring(1.0)[Math.floor(rng() * N)], h = (1.5 + rng() * 2.5) * u;
    g.lineStyle(0.35 * u, rng() < 0.5 ? 0x3d6b2a : 0x557d34, 1).lineBetween(p.x, p.y, p.x + (rng() - 0.5) * u, p.y - h);
  }
  G.reserve(best.x, best.y, R * 1.3);
}

export function drawParkings(g, G) {
  const { box, M, W } = G, rng = seeded(41), lots = [];
  const lw = 34 * M, lh = 20 * M;
  for (let tries = 0; tries < 400 && lots.length < 2; tries++) {
    const x = box.x + lw / 2 + 10 + rng() * (box.w - lw - 20), y = box.y + 60 + lh / 2 + rng() * (box.h - lh - 70);
    if (G.trackDist(x, y) < W * 1.6 + lw / 2 || !G.free(x, y, lw * 0.6) || lots.some((l) => Math.hypot(l.x - x, l.y - y) < lw * 1.5)) continue;
    lots.push({ x, y });
    G.reserve(x, y, lw * 0.62);
  }
  for (const l of lots) {
    const poly = orect(l.x, l.y, 1, 0, lw / 2, lh / 2);
    g.fillStyle(0x3a3c41, 1).fillPoints(poly, true);
    g.lineStyle(0.3 * M, 0x2a2c31, 1).strokePoints(poly, true, true);
    for (const row of [-1, 1]) for (let k = 0; k < 12; k++) {
      const x = l.x - lw / 2 + 1.5 * M + k * 2.6 * M, y = l.y + row * 5 * M;
      g.lineStyle(0.15 * M, 0xffffff, 0.6).lineBetween(x, y - 2.5 * M, x, y + 2.5 * M);
      if (rng() < 0.72) { // voiture garée : carrosserie, pare-brise, ombre
        const cx = x + 1.3 * M, cy = y + row * 0.2 * M, col = pick(rng, CARS);
        g.fillStyle(0x000000, 0.3).fillRoundedRect(cx - 0.9 * M + 0.4 * M, cy - 2.1 * M + 0.3 * M, 1.8 * M, 4.2 * M, 0.5 * M);
        g.fillStyle(col, 1).fillRoundedRect(cx - 0.9 * M, cy - 2.1 * M, 1.8 * M, 4.2 * M, 0.5 * M);
        g.fillStyle(0x16202c, 1).fillRect(cx - 0.75 * M, cy + row * 0.4 * M - 0.5 * M, 1.5 * M, 1 * M);
      }
    }
    g.lineStyle(0.2 * M, 0xffffff, 0.5).lineBetween(l.x - lw / 2 + 1 * M, l.y, l.x + lw / 2 - 1 * M, l.y);
  }
}

/** Forêt : bosquets serrés loin de la piste, houppiers en relief, ombres longues du soir. */
export function drawForest(g, G, avoid = []) {
  const { box, W, u } = G, rng = seeded(53), trees = [];
  const clusters = Math.min(16, Math.floor((box.w * box.h) / (110 * u) ** 2));
  for (let c = 0, tries = 0; c < clusters && tries < 600; tries++) {
    const x = box.x + rng() * box.w, y = box.y + 50 * u + rng() * (box.h - 50 * u);
    if (G.trackDist(x, y) < W * 2.3 || !G.free(x, y, 6 * u)) continue;
    c++;
    const count = 6 + Math.floor(rng() * 14), spread = (14 + rng() * 22) * u;
    for (let k = 0; k < count * 3 && count > 0; k++) {
      const r = (3.5 + rng() * 5) * u, a = rng() * 6.283, d = Math.sqrt(rng()) * spread, tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d;
      if (!G.inBox(tx, ty, r + 4 * u) || ty < box.y + 44 * u || G.trackDist(tx, ty) < W * 1.9 + r || !G.free(tx, ty, r * 0.6) || avoid.some((s) => Math.hypot(s.x - tx, s.y - ty) < W + r)) continue;
      trees.push({ x: tx, y: ty, r });
    }
  }
  trees.sort((a, b) => a.y - b.y);
  for (const t of trees) { // ombre allongée dans la direction du soleil
    const L = t.r * 1.6;
    g.fillStyle(0x000000, 0.22).fillEllipse(t.x + SUN.dx * L * 0.55, t.y + SUN.dy * L * 0.55, t.r * 2 + Math.abs(SUN.dx) * L * 0.6, t.r * 2 + Math.abs(SUN.dy) * L * 0.5);
  }
  for (const t of trees) {
    g.fillStyle(TREE[0], 1).fillCircle(t.x, t.y, t.r);
    for (let k = 0; k < 6; k++) { const a = rng() * 6.283, d = t.r * 0.5 * rng(); g.fillStyle(TREE[1], 1).fillCircle(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, t.r * (0.4 + rng() * 0.2)); }
    g.fillStyle(TREE[2], 1).fillCircle(t.x - t.r * 0.25, t.y - t.r * 0.28, t.r * 0.42);
    g.fillStyle(0xd9a75a, 0.22).fillCircle(t.x - t.r * 0.4, t.y - t.r * 0.42, t.r * 0.25); // lumière dorée du couchant
  }
}
