// Visuel « fin de journée » : vue aérienne de circuit GT, sombre et chaude (l'ancien visuel TV reste dans art.js).
// Herbe texturée, asphalte granuleux, gomme et traces de freinage, vibreurs en blocs, bacs à graviers,
// murs de pneus, rails, arbres en relief, tribune, paddock ; voitures GT (vitrages, phares, aileron).
import { TEAMS } from './art.js';
import { trackWidths } from '../core/track.js';

export const REAL = { asphalt: 0x34363b, edge: 0x24262a, roof: 0x4a4e57, roofEdge: 0x3c4048, lane: 0x2e3035, grass: 0x34502a };
const GRASS = [0x34502a, 0x304a26, 0x3a582f, 0x2b4422, 0x415f33];
const GRAVEL = [0x9c8a66, 0x8f7e5c, 0xa99673, 0x806f50];
const TREE = [0x1d3517, 0x26421d, 0x325426, 0x4a6a30];
const CROWD = [0x2b2d33, 0x3a3d44, 0x50545c, 0x6b6f76, 0x8a7d6b, 0xd9d4c7, 0x9a3b2f, 0x34558a, 0xc96a2a]; // vêtements : surtout sombres, quelques couleurs
const KERB = [0xc72a24, 0xdedede];

function seeded(a) { return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (rng, a) => a[Math.floor(rng() * a.length)];

/** Décor fixe du circuit, dessiné une fois dans une texture (voir RaceView). */
/** `hooks` (facultatif, voir world/) : ground, runoff, trackside, buildings(stand), forest(stand) remplacent ou complètent les étapes. */
export function drawTrackReal(g, box, fit, track, u, hooks = {}) {
  g.clear();
  const rng = seeded(11), rad = 16 * u;
  const pts = track.pts.map(([x, y]) => fit.map(x, y)), n = pts.length, W = fit.width;
  const wm = trackWidths(track), Wi = (i) => W * wm[((i % n) + n) % n]; // largeur locale (épingles larges, courbes rapides étroites)
  const K = 6, frame = pts.map((p, i) => {
    const a = pts[(i - K + n) % n], b = pts[(i + K) % n], c = pts[(i + 1) % n];
    const dx = c.x - p.x, dy = c.y - p.y, l = Math.hypot(dx, dy) || 1;
    let d = Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return { tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l, curv: d };
  });
  const corner = (i) => Math.abs(frame[i].curv) > 0.12;
  const pitZone = (i) => i < 50 || i > n - 50;
  const at = (i, o) => ({ x: pts[i].x + frame[i].nx * o, y: pts[i].y + frame[i].ny * o });
  // distance au tracé (en sautant les voisins de i) : évite de poser un rail sur une autre portion de piste
  const clearOf = (x, y, r, skip = -1) => pts.every((p, j) => j % 2 || (skip >= 0 && Math.abs(((j - skip + n + n / 2) % n) - n / 2) < 14) || (p.x - x) ** 2 + (p.y - y) ** 2 > r * r);
  const inBox = (x, y, m = 4 * u) => x > box.x + m && x < box.x + box.w - m && y > box.y + m && y < box.y + box.h - m;
  const cx = pts.reduce((s, p) => s + p.x, 0) / n, cy = pts.reduce((s, p) => s + p.y, 0) / n;
  const outSide = (i) => ((cx - pts[i].x) * frame[i].nx + (cy - pts[i].y) * frame[i].ny > 0 ? -1 : 1);

  // 1. herbe : fond, bandes de tonte discrètes en biais, grain
  g.fillStyle(GRASS[0], 1).fillRoundedRect(box.x, box.y, box.w, box.h, rad);
  const band = 26 * u;
  for (let y = box.y + band, k = 1; y < box.y + box.h; y += band, k++) {
    if (k % 2) continue;
    const hh = Math.min(band, box.y + box.h - y), inset = y + hh > box.y + box.h - rad ? rad : 0;
    g.fillStyle(0xffffff, 0.04).fillRect(box.x + inset, y, box.w - 2 * inset, hh);
  }
  const dots = Math.min(32000, Math.floor((box.w * box.h) / (3.4 * u) ** 2));
  for (let k = 0; k < dots; k++) {
    const x = box.x + 3 * u + rng() * (box.w - 6 * u), y = box.y + 3 * u + rng() * (box.h - 6 * u);
    g.fillStyle(pick(rng, GRASS), 0.55).fillRect(x, y, (0.6 + rng()) * u, (0.6 + rng()) * u);
  }
  for (let k = 0; k < 10; k++) { // zones d'herbe plus sèche
    const x = box.x + rng() * box.w, y = box.y + rng() * box.h;
    if (inBox(x, y, 30 * u)) g.fillStyle(0x8a7a40, 0.08).fillEllipse(x, y, (40 + rng() * 60) * u, (24 + rng() * 40) * u);
  }

  for (let k = 0; k < 900; k++) { // touffes d'herbe plus foncées et petites fleurs (détail visible caméra proche)
    const x = box.x + 6 * u + rng() * (box.w - 12 * u), y = box.y + 6 * u + rng() * (box.h - 12 * u);
    if (rng() < 0.85) { g.fillStyle(0x1f3317, 0.45).fillEllipse(x, y, (1.6 + rng() * 2) * u, (1 + rng()) * u); }
    else g.fillStyle(rng() < 0.6 ? 0xe9e4c8 : 0xe7c94a, 0.75).fillCircle(x, y, 0.32 * u);
  }
  hooks.ground?.();
  if (hooks.runoff) hooks.runoff(); else {
  // 2. dégagements : bacs à graviers à l'extérieur des virages (grain + bord)
  const gravel = [];
  for (let i = 0; i < n; i += 2) {
    if (Math.abs(frame[i].curv) < 0.28 || pitZone(i)) continue;
    const o = -Math.sign(frame[i].curv) * W * 0.8, p = at(i, o);
    if (!clearOf(p.x, p.y, W * 0.82, i)) continue;
    gravel.push({ i, p, s: -Math.sign(frame[i].curv) });
  }
  for (const q of gravel) g.fillStyle(0x000000, 0.1).fillCircle(q.p.x, q.p.y, W * 0.32);
  for (const q of gravel) g.fillStyle(GRAVEL[0], 1).fillCircle(q.p.x, q.p.y, W * 0.29);
  for (const q of gravel) for (let k = 0; k < 14; k++) {
    const a = rng() * 6.283, r = Math.sqrt(rng()) * W * 0.27;
    g.fillStyle(pick(rng, GRAVEL), 0.9).fillCircle(q.p.x + Math.cos(a) * r, q.p.y + Math.sin(a) * r, (0.4 + rng() * 0.5) * u);
  }
  // murs de pneus au fond des bacs (rangée noire, ceinture rouge et blanche)
  for (let k = 0; k < gravel.length; k++) {
    const q = gravel[k], p = at(q.i, q.s * W * 1.12);
    if (!clearOf(p.x, p.y, W * 0.75, q.i) || !inBox(p.x, p.y)) continue;
    g.fillStyle(0x000000, 0.25).fillCircle(p.x + 0.8 * u, p.y + 1.1 * u, 1.9 * u);
    g.fillStyle(0x17181b, 1).fillCircle(p.x, p.y, 1.8 * u);
    g.fillStyle(k % 4 < 2 ? 0xe0342c : 0xf2f2f2, 1).fillCircle(p.x, p.y, 0.9 * u);
  }

  }
  // 3. rails et murets le long des lignes droites (côté extérieur), avec ombre
  for (let i = 0; i < n; i++) {
    if (corner(i) || pitZone(i)) continue;
    const s = outSide(i), a = at(i, s * W * 1.3), b = at((i + 1) % n, s * W * 1.3);
    if (!clearOf(a.x, a.y, W * 1.05, i) || !inBox(a.x, a.y)) continue;
    g.lineStyle(2.6 * u, 0x000000, 0.18).lineBetween(a.x + 1 * u, a.y + 1.4 * u, b.x + 1 * u, b.y + 1.4 * u);
    g.lineStyle(2 * u, 0xa9adb4, 1).lineBetween(a.x, a.y, b.x, b.y);
    if (i % 5 === 0) g.fillStyle(0x8e939b, 1).fillCircle(a.x, a.y, 0.9 * u); // poteaux
  }

  // 4. piste : ombre douce, bord, asphalte, grain
  pts.forEach((p, i) => g.fillStyle(0x000000, 0.05).fillCircle(p.x + 2 * u, p.y + 3 * u, Wi(i) / 2 + 5 * u));
  pts.forEach((p, i) => g.fillStyle(REAL.edge, 1).fillCircle(p.x, p.y, Wi(i) / 2 + 1.4 * u));
  pts.forEach((p, i) => g.fillStyle(REAL.asphalt, 1).fillCircle(p.x, p.y, Wi(i) / 2));
  for (let i = 0; i < n; i++) for (let k = 0; k < 18; k++) {
    const o = (rng() - 0.5) * Wi(i) * 0.94, f = frame[i], t = (rng() - 0.5) * 4 * u;
    const x = pts[i].x + f.nx * o + f.tx * t, y = pts[i].y + f.ny * o + f.ty * t, z = (0.35 + rng() * 0.45) * u;
    const r = rng(); g.fillStyle(r < 0.45 ? 0x4a4c52 : r < 0.9 ? 0x27292d : 0x6d7078, r < 0.9 ? 0.5 : 0.7).fillRect(x, y, z, z);
  }
  // fissures colmatées au goudron (fins traits sinueux brillants)
  for (let k = 0; k < 40; k++) {
    const i = Math.floor(rng() * n), f = frame[i]; let o = (rng() - 0.5) * W * 0.8, a = at(i, o);
    for (let m = 1; m < 6 + rng() * 8; m++) {
      const j = (i + m) % n; o += (rng() - 0.5) * W * 0.12; o = Math.max(-Wi(j) * 0.45, Math.min(Wi(j) * 0.45, o)); const b = at(j, o);
      g.lineStyle(0.5 * u, 0x111214, 0.55).lineBetween(a.x, a.y, b.x, b.y); a = b;
    }
  }
  // grilles d'évacuation le long du bord, sur les lignes droites
  for (let i = 0; i < n; i += 9) {
    if (corner(i)) continue;
    const f = frame[i], p = at(i, outSide(i) * (Wi(i) / 2 - 3.6 * u)), L = 2.6 * u, w = 1.1 * u;
    g.fillStyle(0x0d0e10, 0.8).fillPoints([{ x: p.x - f.tx * L - f.nx * w, y: p.y - f.ty * L - f.ny * w }, { x: p.x + f.tx * L - f.nx * w, y: p.y + f.ty * L - f.ny * w }, { x: p.x + f.tx * L + f.nx * w, y: p.y + f.ty * L + f.ny * w }, { x: p.x - f.tx * L + f.nx * w, y: p.y - f.ty * L + f.ny * w }], true);
    for (let m = -2; m <= 2; m++) g.lineStyle(0.25 * u, 0x6d7078, 0.8).lineBetween(p.x + f.tx * m * 1.1 * u - f.nx * w, p.y + f.ty * m * 1.1 * u - f.ny * w, p.x + f.tx * m * 1.1 * u + f.nx * w, p.y + f.ty * m * 1.1 * u + f.ny * w);
  }
  // rapiéçages d'asphalte plus récent (quelques plaques)
  for (let k = 0; k < 5; k++) {
    const i = Math.floor(rng() * n), f = frame[i], o = (rng() - 0.5) * W * 0.4, p = at(i, o), L = (8 + rng() * 10) * u;
    g.fillStyle(0x2f3237, 0.6).fillPoints([
      { x: p.x - f.tx * L, y: p.y - f.ty * L }, { x: p.x + f.tx * L + f.nx * 3 * u, y: p.y + f.ty * L + f.ny * 3 * u },
      { x: p.x + f.tx * L + f.nx * W * 0.25, y: p.y + f.ty * L + f.ny * W * 0.25 }, { x: p.x - f.tx * L + f.nx * W * 0.22, y: p.y - f.ty * L + f.ny * W * 0.22 },
    ], true);
  }
  // trajectoire gommée : bande sombre qui suit la trajectoire idéale (corde des virages)
  const line = racing(frame, n);
  for (let i = 0; i < n; i++) {
    const p = at(i, line[i] * Wi(i));
    g.fillStyle(0x15161a, 0.07).fillCircle(p.x, p.y, W * 0.2);
    g.fillStyle(0x15161a, 0.05).fillCircle(p.x, p.y, W * 0.11);
  }
  // « billes » de gomme : petits débris sombres hors de la trajectoire, à l'extérieur des virages
  for (let i = 0; i < n; i++) {
    if (!corner(i)) continue;
    const side = -Math.sign(frame[i].curv);
    for (let k = 0; k < 6; k++) { const o = side * Wi(i) * (0.22 + rng() * 0.24), p = at(i, o); g.fillStyle(0x0c0d10, 0.5).fillCircle(p.x + (rng() - 0.5) * 3 * u, p.y + (rng() - 0.5) * 3 * u, (0.25 + rng() * 0.35) * u); }
  }
  // traces de freinage avant les virages (paires de traits noirs)
  for (let i = 0; i < n; i++) {
    const j = (i + 14) % n;
    if (corner(i) || !corner(j) || rng() < 0.4) continue;
    for (let s = 0; s < 3; s++) {
      const o = line[i] * Wi(i) + (rng() - 0.5) * Wi(i) * 0.3, len = 8 + Math.floor(rng() * 8);
      for (const side of [-1, 1]) for (let k = 0; k < len; k++) {
        const a = (i + k) % n, b = (i + k + 1) % n, oo = o + side * W * 0.09;
        const A = at(a, oo), B = at(b, oo);
        g.lineStyle(0.9 * u, 0x0c0d10, 0.16 * (1 - k / len)).lineBetween(A.x, A.y, B.x, B.y);
      }
    }
  }
  // lignes blanches de bord
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const A = at(i, s * (Wi(i) / 2 - 1.8 * u)), B = at((i + 1) % n, s * (Wi(i + 1) / 2 - 1.8 * u));
    g.lineStyle(1.1 * u, 0xe8e8e8, 0.75).lineBetween(A.x, A.y, B.x, B.y);
  }
  // vibreurs en blocs rouges et blancs (extérieur et corde), dans les virages
  const kw = Math.max(2.4 * u, W * 0.085);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    if (!corner(i)) continue;
    const b = (i + 1) % n, o0 = s * (Wi(i) / 2 - 0.4 * u), o1 = s * (Wi(i) / 2 + kw), p0 = s * (Wi(b) / 2 - 0.4 * u), p1 = s * (Wi(b) / 2 + kw);
    const q = [at(i, o0), at(b, p0), at(b, p1), at(i, o1)];
    g.fillStyle(KERB[Math.floor(i / 3) % 2], 1).fillPoints(q, true);
    const e = [at(i, o1), at(b, p1), at(b, p1 + s * 0.8 * u), at(i, o1 + s * 0.8 * u)];
    g.fillStyle(0x000000, 0.2).fillPoints(e, true);
    const h = [at(i, o0 + s * kw * 0.15), at(b, p0 + s * kw * 0.15), at(b, p0 + s * kw * 0.3), at(i, o0 + s * kw * 0.3)];
    g.fillStyle(0xffffff, 0.18).fillPoints(h, true);
    if (rng() < 0.45) { const m = at(i, o0 + s * kw * 0.5); g.fillStyle(0x0c0d10, 0.22).fillEllipse(m.x, m.y, kw * 1.6, kw * 0.7); }
  }
  for (let i = 0; i < n; i += 3) { // terre arrachée là où les voitures sortent large
    const j = (i + n - 8) % n; if (!corner(j) || corner(i) || rng() < 0.5) continue;
    const s = -Math.sign(frame[j].curv), p = at(i, s * (Wi(i) / 2 + kw + 3 * u));
    if (!clearOf(p.x, p.y, W * 0.7, i)) continue;
    g.fillStyle(0x6b5536, 0.45).fillEllipse(p.x, p.y, (6 + rng() * 6) * u, (2.5 + rng() * 2) * u);
    for (let k = 0; k < 6; k++) g.fillStyle(0x4a3b26, 0.6).fillCircle(p.x + (rng() - 0.5) * 8 * u, p.y + (rng() - 0.5) * 4 * u, 0.4 * u);
  }
  // grille de départ : emplacements en équerre, numéros peints en traits
  for (let k = 0; k < 6; k++) {
    const i = (n - Math.round(((k + 1) * 9 * n) / 600)) % n, f = frame[i], o = (k % 2 ? 1 : -1) * W * 0.22, p = at(i, o), hw = W * 0.17, d = 3 * u;
    g.lineStyle(1.3 * u, 0xffffff, 0.9).lineBetween(p.x - f.nx * hw, p.y - f.ny * hw, p.x + f.nx * hw, p.y + f.ny * hw);
    for (const sd of [-1, 1]) g.lineBetween(p.x + f.nx * hw * sd, p.y + f.ny * hw * sd, p.x + f.nx * hw * sd - f.tx * d, p.y + f.ny * hw * sd - f.ty * d);
  }
  // ligne de départ en damier
  { const a = pts[0], f = frame[0], sq = W / 10;
    for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
      const x = a.x + f.nx * (-W / 2 + sq * (i + 0.5)) + f.tx * sq * (j - 0.5), y = a.y + f.ny * (-W / 2 + sq * (i + 0.5)) + f.ty * sq * (j - 0.5);
      g.fillStyle((i + j) % 2 ? 0x17181b : 0xf4f4f4, 1).fillRect(x - sq / 2, y - sq / 2, sq, sq);
    } }

  hooks.trackside?.();
  // 5. tribune sur la ligne droite la plus dégagée : gradins, public, toit en verrière, ombre
  const standAt = (gi, side) => { const out = []; for (let k = -24; k <= 24; k += 2) { const i = (gi + k + n) % n, f = frame[i], o = side * W * 1.75; out.push({ x: pts[i].x + f.nx * o, y: pts[i].y + f.ny * o, f }); } return out; };
  let stand = [], side = 1, bestC = -1;
  for (let gi = 70; gi < n - 70; gi += 6) {
    let straight = true; for (let k = -24; k <= 24; k += 4) if (corner((gi + k + n) % n)) { straight = false; break; }
    if (!straight) continue;
    for (const sd of [-1, 1]) {
      const st = standAt(gi, sd);
      if (st.some((q) => !inBox(q.x, q.y, 12 * u) || q.y < box.y + 50 * u)) continue;
      const c = Math.min(...st.map((q) => Math.min(...pts.map((p) => Math.hypot(p.x - q.x, p.y - q.y)))));
      if (c > bestC) { bestC = c; stand = st; side = sd; }
    }
  }
  if (bestC < W * 1.2) stand = [];
  const sw = W * 0.7, q = (p, o, dx = 0, dy = 0) => ({ x: p.x + p.f.nx * o + dx, y: p.y + p.f.ny * o + dy });
  if (stand.length) {
    g.fillStyle(0x000000, 0.22).fillPoints([...stand.map((p) => q(p, -sw / 2, 3 * u, 5 * u)), ...[...stand].reverse().map((p) => q(p, sw / 2, 3 * u, 5 * u))], true);
    for (let k = 0; k < stand.length - 1; k++) {
      const a = stand[k], b = stand[k + 1];
      g.fillStyle(0x4f545d, 1).fillPoints([q(a, -sw / 2), q(b, -sw / 2), q(b, sw / 2), q(a, sw / 2)], true);
      for (let row = 0; row < 5; row++) { // gradins : marches + spectateurs
        const o = side * (-sw / 2 + sw * (0.12 + row * 0.16));
        const A = q(a, o), B = q(b, o);
        g.lineStyle(0.6 * u, 0x3a3e46, 1).lineBetween(A.x, A.y, B.x, B.y);
        for (let m = 0; m < 6; m++) {
          const t = rng(), x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t;
          if (rng() < 0.8) { g.fillStyle(pick(rng, CROWD), 1).fillCircle(x, y, 0.75 * u); g.fillStyle(0xd9b38c, 0.8).fillCircle(x - 0.15 * u, y - 0.15 * u, 0.3 * u); }
        }
      }
    }
    // toit : verrière partielle côté piste
    const s0 = stand[0], s1 = stand[stand.length - 1], ro = side * sw * 0.5;
    g.lineStyle(2.2 * u, 0x5b616b, 1).lineBetween(s0.x + s0.f.nx * ro, s0.y + s0.f.ny * ro, s1.x + s1.f.nx * ro, s1.y + s1.f.ny * ro);
  }

  hooks.buildings?.(stand);
  if (hooks.forest) { hooks.forest(stand); return; }
  // 6. arbres en relief : bosquets de houppiers qui se chevauchent, ombre portée
  const trees = [], want = Math.min(70, Math.floor((box.w * box.h) / (40 * u) ** 2));
  for (let t = 0; t < want * 8 && trees.length < want; t++) {
    const r = (4 + rng() * 6) * u, x = box.x + r + 6 * u + rng() * (box.w - 2 * r - 12 * u), y = box.y + 44 * u + r + rng() * (box.h - 50 * u - 2 * r);
    if (!clearOf(x, y, W * 2 + r) || stand.some((s) => Math.hypot(s.x - x, s.y - y) < W * 1.1 + r) || trees.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.75)) continue;
    trees.push({ x, y, r });
  }
  for (const t of trees) g.fillStyle(0x000000, 0.24).fillCircle(t.x + t.r * 0.5, t.y + t.r * 0.65, t.r * 1.02);
  for (const t of trees) {
    g.fillStyle(TREE[0], 1).fillCircle(t.x, t.y, t.r);
    for (let k = 0; k < 5; k++) { const a = rng() * 6.283, d = t.r * 0.45 * rng(); g.fillStyle(TREE[1], 1).fillCircle(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, t.r * (0.45 + rng() * 0.2)); }
    g.fillStyle(TREE[2], 1).fillCircle(t.x - t.r * 0.25, t.y - t.r * 0.28, t.r * 0.45);
    g.fillStyle(TREE[3], 0.9).fillCircle(t.x - t.r * 0.38, t.y - t.r * 0.4, t.r * 0.2);
  }
}

/** Trajectoire idéale (décalage en largeurs de piste) : extérieur, corde, extérieur. */
function racing(frame, n) {
  const sm = (arr, w) => arr.map((_, i) => { let s = 0; for (let k = -w; k <= w; k++) s += arr[(i + k + n) % n]; return s / (2 * w + 1); });
  const c = sm(frame.map((f) => f.curv), 10), raw = c.map((v, i) => v - 0.5 * (c[(i - 22 + n) % n] + c[(i + 22) % n]));
  return sm(raw, 8).map((v) => Math.max(-0.27, Math.min(0.27, v * 2.2)));
}

/** Paddock derrière les garages : camions des écuries et barnums (appelé par drawPitLane en mode réaliste). */
export function drawPaddock(g, band, gb, o, u) {
  TEAMS.forEach((t, i) => {
    const m = (i - 1) * gb;
    band(m - gb * 0.34, m - gb * 0.02, o + 0.07, o + 0.5, 0x000000, 0.2);  // ombre du camion
    band(m - gb * 0.36, m - gb * 0.04, o, o + 0.42, 0xeef0f3, 1);          // remorque blanche
    band(m - gb * 0.36, m - gb * 0.04, o + 0.14, o + 0.26, t.color, 1);    // bande aux couleurs
    band(m - gb * 0.04, m + gb * 0.06, o + 0.06, o + 0.36, t.dark, 1);      // cabine
    band(m + gb * 0.1, m + gb * 0.34, o + 0.02, o + 0.4, t.color, 0.85);   // barnum
    band(m + gb * 0.1, m + gb * 0.34, o + 0.2, o + 0.22, 0xffffff, 0.5);
  });
}

/** Voitures GT vues de dessus (nez vers le haut), mêmes clés et tailles que le visuel TV (car0..2). */
export function makeCarTexturesReal(scene, u) {
  const W = Math.round(12 * u), H = Math.round(22 * u);
  TEAMS.forEach((t, i) => {
    const key = `car${i}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const g = scene.make.graphics({ x: 0, y: 0, add: false }), cx = W / 2;
    const P = (pts) => pts.map(([x, y]) => ({ x: cx + x * u, y: y * u }));
    const sym = (half) => P([...half, ...[...half].reverse().map(([x, y]) => [-x, y])]);
    // pneus qui dépassent à peine des ailes
    for (const [x, y] of [[-5.7, 3.4], [4.3, 3.4], [-5.7, 14.6], [4.3, 14.6]]) g.fillStyle(0x121316, 1).fillRoundedRect(cx + x * u, y * u, 1.4 * u, 4 * u, 0.5 * u);
    // carrosserie : nez arrondi, ailes larges, taille plus fine, arrière carré
    const body = [[0, 0.5], [2.6, 0.6], [4.2, 1.6], [4.9, 3.2], [5.3, 5.4], [5.1, 7.8], [4.7, 10.5], [5.0, 13.4], [5.4, 15.6], [5.3, 18.6], [4.9, 20.8], [3.6, 21.5], [0, 21.6]];
    g.fillStyle(t.color, 1).fillPoints(sym(body), true);
    // volume : flanc droit dans l'ombre, flanc gauche éclairé
    g.fillStyle(t.dark, 0.45).fillPoints(P([[3.6, 1.2], [4.2, 1.6], [4.9, 3.2], [5.3, 5.4], [5.1, 7.8], [4.7, 10.5], [5.0, 13.4], [5.4, 15.6], [5.3, 18.6], [4.9, 20.8], [4.1, 20.9], [4.3, 15.6], [4.0, 10.5], [4.4, 5.4]]), true);
    g.fillStyle(0xffffff, 0.22).fillPoints(P([[-3.6, 1.2], [-4.2, 1.6], [-4.9, 3.2], [-5.3, 5.4], [-5.1, 7.8], [-4.7, 10.5], [-4.3, 10.5], [-4.6, 5.4], [-4.1, 2.4]]), true);
    LIVERY[i](g, P, sym, u, t);
    // lame avant (splitter) et prises d'air
    g.fillStyle(0x121316, 1).fillPoints(sym([[0, 0.2], [2.6, 0.3], [3.9, 1.0], [3.4, 1.0], [0, 0.8]]), true);
    g.fillStyle(0x121316, 0.8).fillRect(cx - 1.6 * u, 3.2 * u, 0.5 * u, 1.6 * u).fillRect(cx + 1.1 * u, 3.2 * u, 0.5 * u, 1.6 * u);
    // phares et feux arrière
    for (const sd of [-1, 1]) {
      g.fillStyle(0xfff4c2, 1).fillEllipse(cx + sd * 3.4 * u, 1.7 * u, 1.6 * u, 0.9 * u);
      g.fillStyle(0xd8261e, 1).fillRect(cx + (sd > 0 ? 2.6 : -4.4) * u, 21 * u, 1.8 * u, 0.5 * u);
    }
    // pare-brise, toit, vitres latérales, lunette arrière
    g.fillStyle(0x16202c, 1).fillPoints(sym([[0, 6.2], [3.2, 6.4], [3.9, 9.4], [0, 9.2]]), true);
    g.fillStyle(0xffffff, 0.28).fillPoints(P([[-2.6, 6.7], [-1.2, 6.6], [-2.2, 8.9], [-3.3, 9.0]]), true);
    g.fillStyle(0x16202c, 1).fillPoints(sym([[3.9, 9.6], [4.2, 9.8], [4.0, 13.6], [3.7, 13.6]]), true);
    g.fillStyle(0x16202c, 1).fillPoints(sym([[0, 14.4], [3.5, 14.2], [3.1, 16.4], [0, 16.6]]), true);
    // rétroviseurs
    for (const sd of [-1, 1]) g.fillStyle(t.dark, 1).fillEllipse(cx + sd * 5.2 * u, 8.6 * u, 1.2 * u, 0.8 * u);
    // aileron arrière : plan noir, dérives, supports
    g.fillStyle(0x000000, 0.25).fillRect(cx - 5.4 * u, 19.6 * u, 10.8 * u, 1.8 * u);
    g.fillStyle(0x121316, 1).fillRect(cx - 5.6 * u, 18.9 * u, 11.2 * u, 1.5 * u);
    g.fillStyle(0x2c2f36, 1).fillRect(cx - 5.6 * u, 18.9 * u, 11.2 * u, 0.4 * u);
    g.fillStyle(0x121316, 1).fillRect(cx - 5.9 * u, 18.4 * u, 0.6 * u, 2.6 * u).fillRect(cx + 5.3 * u, 18.4 * u, 0.6 * u, 2.6 * u);
    g.generateTexture(key, W, H);
    g.destroy();
  });
}
// Livrées GT : Toi = orange, capot et toit noirs, filet blanc ; Azur = bleu, double bande blanche, nez rouge ;
// Prune = violet, vague jaune sur les flancs.
const LIVERY = [
  (g, P, sym) => {
    g.fillStyle(0x17181b, 1).fillPoints(sym([[0, 1.0], [2.2, 1.1], [2.8, 5.8], [0, 5.9]]), true);
    g.fillStyle(0x17181b, 1).fillPoints(sym([[0, 9.2], [3.6, 9.5], [3.5, 14.2], [0, 14.3]]), true);
    g.fillStyle(0xffffff, 1).fillPoints(sym([[2.2, 1.1], [2.5, 1.1], [3.1, 5.8], [2.8, 5.8]]), true);
    g.fillStyle(0xffd23f, 1).fillCircle(P([[0, 11.8]])[0].x, P([[0, 11.8]])[0].y, 1.4 * (P([[1, 0]])[0].x - P([[0, 0]])[0].x));
  },
  (g, P, sym) => {
    g.fillStyle(0xff3b30, 1).fillPoints(sym([[0, 0.5], [2.6, 0.6], [3.6, 1.3], [3.0, 2.4], [0, 2.4]]), true);
    for (const x of [-1.6, 0.6]) g.fillStyle(0xffffff, 1).fillPoints(P([[x, 2.4], [x + 1, 2.4], [x + 1, 21.5], [x, 21.5]]), true);
  },
  (g, P) => {
    for (const s of [-1, 1]) g.fillStyle(0xffd23f, 1).fillPoints(P([[s * 5.0, 6.0], [s * 4.6, 9.5], [s * 4.8, 13.0], [s * 5.3, 16.0], [s * 4.2, 15.5], [s * 3.8, 12.0], [s * 4.0, 8.5], [s * 4.4, 6.0]]), true);
    g.fillStyle(0xffffff, 1).fillPoints(P([[-0.4, 1.2], [0.4, 1.2], [0.6, 5.8], [-0.6, 5.8]]), true);
  },
];
