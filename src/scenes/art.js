// Dessin (voir DA.md) : circuit vu d'avion sur pelouse tondue, voitures en texture générée.
// Interface : habillage de retransmission de course (formes inclinées, coins coupés, bandeaux en biseau, titres en italique).
export const FONT = '"Barlow Semi Condensed", system-ui, sans-serif';
// Thème « paddock de nuit » : fond presque noir, cartes graphite, texte clair, accents jaunes (cf. DA.md).
// L'ancien thème clair : bg 0xe6ebf2, card 0xffffff, ink 0x1d2230, soft 0x737b8c, sep 0xdde2ea.
export const UI = {
  bg: 0x0e0f12, card: 0x1b1d22, ink: 0xf2f3f5, inkCss: '#f2f3f5', soft: 0x8e939c, softCss: '#8e939c', bodyCss: '#c9ccd2',
  shadow: 0x000000, dark: 0x101114, muted: 0x2c2f36, accentCss: '#ffd23f',
  sep: 0x2a2d33, yellow: 0xffd23f, track: 0x15161a, red: 0xff3b30, redCss: '#ff3b30', green: 0x34c759, greenCss: '#1f9e45', blue: 0x007aff,
};
// Écuries : 0 = toi (orange), 1 = Azur, 2 = Prune
export const TEAMS = [
  { name: 'Toi', color: 0xff7a1a, css: '#e8650a', dark: 0xb34f00 },
  { name: 'Azur', color: 0x2e6bff, css: '#2e6bff', dark: 0x1a3f9e },
  { name: 'Prune', color: 0x8c4fe0, css: '#7a3fd0', dark: 0x55289a },
];
const GRASS = [0x86c463, 0x7cba59], ASPHALT = 0x4b4f58, EDGE = 0x3a3d45, CURB = 0xe2483b;

/** Textures des voitures (vue de dessus, nez vers le haut) : car0, car1, car2. Monoplace détaillée,
 *  une livrée par écurie (couleur, motif, casque). `u` = pixels par unité (déjà multiplié par HI). */
export function makeCarTextures(scene, u) {
  const W = Math.round(12 * u), H = Math.round(22 * u);
  TEAMS.forEach((t, i) => {
    const key = `car${i}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    const L = LIVERY[i], cx = W / 2, P = (pts) => pts.map(([x, y]) => ({ x: cx + x * u, y: y * u }));
    // pneus (bande de roulement plus claire au centre)
    for (const [x, y, h] of [[-6, 3.2, 4.2], [3.4, 3.2, 4.2], [-6, 14.6, 5], [3.4, 14.6, 5]]) {
      g.fillStyle(0x15171c, 1).fillRoundedRect(cx + x * u, y * u, 2.6 * u, h * u, 0.9 * u);
      g.fillStyle(0x3a3e48, 1).fillRect(cx + (x + 1.05) * u, (y + 0.5) * u, 0.5 * u, (h - 1) * u);
    }
    // bras de suspension
    g.lineStyle(0.6 * u, 0x2a2d35, 1).lineBetween(cx - 4 * u, 5.3 * u, cx + 4 * u, 5.3 * u).lineBetween(cx - 4 * u, 17 * u, cx + 4 * u, 17 * u);
    // fond plat (sombre, plus large aux pontons)
    g.fillStyle(0x23262e, 1).fillPoints(P([[-1.6, 2.5], [1.6, 2.5], [3.6, 9], [3.8, 15.5], [2.4, 20], [-2.4, 20], [-3.8, 15.5], [-3.6, 9]]), true);
    // carrosserie : nez fin, pontons larges, arrière resserré
    g.fillStyle(t.color, 1).fillPoints(P([[-1, 1.2], [1, 1.2], [1.5, 7], [3.2, 9.4], [3.3, 14.5], [1.8, 19.4], [-1.8, 19.4], [-3.3, 14.5], [-3.2, 9.4], [-1.5, 7]]), true);
    // ombrage : côté droit plus sombre, reflet à gauche (volume)
    g.fillStyle(t.dark, 0.55).fillPoints(P([[0.4, 1.4], [1, 1.2], [1.5, 7], [3.2, 9.4], [3.3, 14.5], [1.8, 19.4], [0.6, 19.4], [1.2, 14], [1.4, 9.6], [0.8, 7]]), true);
    g.fillStyle(0xffffff, 0.35).fillPoints(P([[-0.8, 2], [-0.5, 2], [-1.1, 7.2], [-2.6, 9.6], [-2.8, 13], [-3, 13], [-2.9, 9.4], [-1.3, 7]]), true);
    // motif de livrée
    L.pattern(g, P, u, t);
    // aileron avant (plaques latérales) et arrière
    g.fillStyle(L.wing, 1).fillRoundedRect(cx - 5.2 * u, 0.2 * u, 10.4 * u, 1.6 * u, 0.6 * u);
    g.fillStyle(0x15171c, 1).fillRect(cx - 5.6 * u, 0, 0.8 * u, 2.2 * u).fillRect(cx + 4.8 * u, 0, 0.8 * u, 2.2 * u);
    g.fillStyle(0x15171c, 1).fillRoundedRect(cx - 4.6 * u, 19.6 * u, 9.2 * u, 2.2 * u, 0.6 * u);
    g.fillStyle(L.wing, 1).fillRect(cx - 4.2 * u, 20.1 * u, 8.4 * u, 0.9 * u);
    // cockpit, halo et casque
    g.fillStyle(0x15171c, 1).fillEllipse(cx, 10.4 * u, 2.6 * u, 4.6 * u);
    g.fillStyle(L.helmet, 1).fillCircle(cx, 10.6 * u, 1.05 * u);
    g.fillStyle(0xffffff, 0.6).fillCircle(cx - 0.35 * u, 10.2 * u, 0.35 * u);
    g.lineStyle(0.5 * u, 0x3a3e48, 1).strokeEllipse(cx, 10.1 * u, 2.4 * u, 3.6 * u);
    // prise d'air derrière le pilote
    g.fillStyle(0x15171c, 0.85).fillRoundedRect(cx - 0.7 * u, 12.9 * u, 1.4 * u, 1.6 * u, 0.4 * u);
    g.generateTexture(key, W, H);
    g.destroy();
  });
  // voiture de sécurité : berline blanche à bandes, rampe lumineuse sur le toit
  if (scene.textures.exists('carSC')) scene.textures.remove('carSC');
  const g = scene.make.graphics({ x: 0, y: 0, add: false }), cx = W / 2;
  g.fillStyle(0x15171c, 1);
  for (const [x, y] of [[-5.6, 3.5], [3.4, 3.5], [-5.6, 15], [3.4, 15]]) g.fillRoundedRect(cx + x * u, y * u, 2.2 * u, 3.6 * u, 0.8 * u);
  g.fillStyle(0xf4f6f9, 1).fillRoundedRect(cx - 5 * u, 1 * u, 10 * u, 20 * u, 3 * u);
  g.fillStyle(0xffd23f, 1).fillRect(cx - 5 * u, 7 * u, 10 * u, 1.4 * u).fillRect(cx - 5 * u, 15.2 * u, 10 * u, 1.4 * u);
  g.fillStyle(0x2a2f3c, 1).fillRoundedRect(cx - 3.8 * u, 5 * u, 7.6 * u, 3 * u, 1 * u).fillRoundedRect(cx - 3.6 * u, 13.4 * u, 7.2 * u, 2 * u, 1 * u);
  g.fillStyle(0xd9dee6, 1).fillRect(cx - 3.8 * u, 8.6 * u, 7.6 * u, 4.6 * u);
  g.generateTexture('carSC', W, H);
  g.destroy();
}
// Livrées : Toi = orange à flèche noire et blanche, Azur = bleu à bande blanche et nez rouge, Prune = violet à chevrons jaunes.
const LIVERY = [
  { wing: 0x15171c, helmet: 0xffd23f, pattern(g, P, u) {
    g.fillStyle(0x15171c, 1).fillPoints(P([[-1.5, 7], [1.5, 7], [3.2, 9.4], [3.3, 11.2], [0, 8.6], [-3.3, 11.2], [-3.2, 9.4]]), true);
    g.fillStyle(0xffffff, 1).fillPoints(P([[-0.9, 2.4], [0.9, 2.4], [0.5, 5.6], [-0.5, 5.6]]), true);
  } },
  { wing: 0xffffff, helmet: 0xff3b30, pattern(g, P, u) {
    g.fillStyle(0xffffff, 1).fillPoints(P([[-0.5, 3], [0.5, 3], [0.7, 19.4], [-0.7, 19.4]]), true);
    g.fillStyle(0xff3b30, 1).fillPoints(P([[-1, 1.2], [1, 1.2], [1.15, 3], [-1.15, 3]]), true);
  } },
  { wing: 0xffd23f, helmet: 0xffffff, pattern(g, P, u) {
    g.fillStyle(0xffd23f, 1);
    for (const y of [12.2, 15]) g.fillPoints(P([[-3.2, y + 1.4], [0, y], [3.2, y + 1.4], [3.1, y + 2.4], [0, y + 1], [-3.1, y + 2.4]]), true);
  } },
];

/** Pelouse rayée, arbres, tribune, bacs à graviers, piste, vibreurs dans les virages, départ (dessin fixe). */
export function drawTrack(g, box, fit, track, u) {
  g.clear();
  // pelouse : carte aux coins arrondis, bandes de tonte (rétrécies aux coins pour ne pas déborder)
  const band = 22 * u, rad = 16 * u;
  const st = track.style || { grass: GRASS, curb: [CURB, 0xffffff], sand: 0xe6d3a3 };
  g.fillStyle(st.grass[0], 1).fillRoundedRect(box.x, box.y, box.w, box.h, rad);
  for (let y = box.y + band, k = 1; y < box.y + box.h; y += band, k++) {
    if (k % 2 === 0) continue;
    const hh = Math.min(band, box.y + box.h - y), inset = y + hh > box.y + box.h - rad ? rad : 0;
    g.fillStyle(st.grass[1], 1).fillRect(box.x + inset, y, box.w - 2 * inset, hh);
  }
  const pts = track.pts.map(([x, y]) => fit.map(x, y)), n = pts.length, W = fit.width;
  // repère local de chaque point : tangente, normale (côté droit), courbure (+ = virage à droite)
  const K = 6, frame = pts.map((p, i) => {
    const a = pts[(i - K + n) % n], b = pts[(i + K) % n], c = pts[(i + 1) % n];
    const dx = c.x - p.x, dy = c.y - p.y, l = Math.hypot(dx, dy) || 1;
    let d = Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return { tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l, curv: d };
  });
  const corner = (i) => Math.abs(frame[i].curv) > 0.12;
  const rng = seeded(7), pitZone = (i) => i < 50 || i > n - 50; // stands autour de la ligne
  const near = (x, y, r) => pts.some((p, i) => i % 3 === 0 && (p.x - x) ** 2 + (p.y - y) ** 2 < (r + (pitZone(i) ? W * 0.9 : 0)) ** 2);
  // tribune : sur la ligne droite qui laisse le plus de place à côté (hors stands), du côté le plus dégagé
  const cx = pts.reduce((s, p) => s + p.x, 0) / n, cy = pts.reduce((s, p) => s + p.y, 0) / n;
  const standAt = (gi, side) => { const out = []; for (let k = -24; k <= 24; k += 2) { const i = (gi + k + n) % n, f = frame[i], o = side * W * 1.3; out.push({ x: pts[i].x + f.nx * o, y: pts[i].y + f.ny * o, f }); } return out; };
  const clearance = (st) => Math.min(...st.map((q) => Math.min(...pts.map((p) => Math.hypot(p.x - q.x, p.y - q.y)))));
  let stand = null, side = 1, bestC = -1;
  for (let gi = 70; gi < n - 70; gi += 6) {
    let straight = true; for (let k = -24; k <= 24; k += 4) if (corner((gi + k + n) % n)) { straight = false; break; }
    if (!straight) continue;
    for (const sd of [-1, 1]) {
      const st = standAt(gi, sd);
      if (st.some((q) => q.x < box.x + 10 * u || q.x > box.x + box.w - 10 * u || q.y < box.y + 50 * u || q.y > box.y + box.h - 10 * u)) continue;
      const c = clearance(st);
      if (c > bestC) { bestC = c; stand = st; side = sd; }
    }
  }
  if (!stand || bestC < W * 0.95) stand = [];
  // arbres en bosquets, loin de la piste et de la tribune
  const trees = [], want = Math.min(46, Math.floor((box.w * box.h) / (52 * u) ** 2));
  for (let t = 0; t < want * 6 && trees.length < want; t++) {
    const r = (5 + rng() * 6) * u, x = box.x + r + 6 * u + rng() * (box.w - 2 * r - 12 * u), y = box.y + 44 * u + r + rng() * (box.h - 50 * u - 2 * r);
    if (near(x, y, W * 2.1 + r) || stand.some((s) => Math.hypot(s.x - x, s.y - y) < W * 0.9 + r) || trees.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.8)) continue;
    trees.push({ x, y, r });
  }
  // spectateurs derrière une barrière, le long des lignes droites (côté extérieur)
  for (let i = 30; i < n; i += 37) {
    if (corner(i) || i > n - 60) continue;
    const f = frame[i], p = pts[i], out = (cx - p.x) * f.nx + (cy - p.y) * f.ny > 0 ? -1 : 1, o = out * W * 1.45;
    const bx = p.x + f.nx * o, by = p.y + f.ny * o;
    if (trees.some((t) => Math.hypot(t.x - bx, t.y - by) < t.r + W * 0.6) || bx < box.x + 8 * u || bx > box.x + box.w - 8 * u || by < box.y + 48 * u || by > box.y + box.h - 8 * u) continue;
    const fo = out * W * 1.2;
    g.lineStyle(1.4 * u, 0xb8c0cc, 1).lineBetween(p.x + f.nx * fo - f.tx * W * 0.7, p.y + f.ny * fo - f.ty * W * 0.7, p.x + f.nx * fo + f.tx * W * 0.7, p.y + f.ny * fo + f.ty * W * 0.7);
    for (let k = 0; k < 11; k++) {
      const a = (rng() - 0.5) * W * 1.3, b = rng() * W * 0.35;
      const x = bx + f.tx * a + f.nx * out * b, y = by + f.ty * a + f.ny * out * b;
      g.fillStyle(0x000000, 0.15).fillCircle(x + 0.6 * u, y + 0.8 * u, 1.7 * u);
      g.fillStyle(CROWD[Math.floor(rng() * CROWD.length)], 1).fillCircle(x, y, 1.7 * u);
      g.fillStyle(0x6b4a33, 1).fillCircle(x, y, 0.8 * u);
    }
  }
  for (const t of trees) g.fillStyle(0x000000, 0.13).fillCircle(t.x + t.r * 0.35, t.y + t.r * 0.45, t.r);
  for (const t of trees) g.fillStyle(0x4f8f3a, 1).fillCircle(t.x, t.y, t.r).fillStyle(0x6aa84f, 1).fillCircle(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55);
  // bacs à graviers à l'extérieur des virages
  for (let i = 0; i < n; i += 2) {
    if (Math.abs(frame[i].curv) < 0.16) continue;
    const f = frame[i], o = -Math.sign(f.curv) * W * 0.78;
    g.fillStyle(st.sand, 1).fillCircle(pts[i].x + f.nx * o, pts[i].y + f.ny * o, W * 0.42);
  }
  // ombre, bord, asphalte (disques le long du tracé : virages bien ronds)
  for (const p of pts) g.fillStyle(0x000000, 0.1).fillCircle(p.x + 1.5 * u, p.y + 2.5 * u, W / 2 + 3 * u);
  for (const p of pts) g.fillStyle(EDGE, 1).fillCircle(p.x, p.y, W / 2 + 2 * u);
  for (const p of pts) g.fillStyle(ASPHALT, 1).fillCircle(p.x, p.y, W / 2);
  // trajectoire gommée (légèrement plus sombre au centre)
  for (let i = 0; i < n; i += 2) g.fillStyle(0x000000, 0.05).fillCircle(pts[i].x, pts[i].y, W * 0.22);
  // lignes blanches de bord de piste
  const edge = (o, col, w, alpha, test) => {
    for (let i = 0; i < n; i++) {
      if (test && !test(i)) continue;
      const a = pts[i], b = pts[(i + 1) % n], fa = frame[i], fb = frame[(i + 1) % n];
      g.lineStyle(w, typeof col === 'function' ? col(i) : col, alpha).lineBetween(a.x + fa.nx * o, a.y + fa.ny * o, b.x + fb.nx * o, b.y + fb.ny * o);
    }
  };
  for (const s of [-1, 1]) edge(s * (W / 2 - 2.2 * u), 0xffffff, 1.3 * u, 0.8);
  // vibreurs rouges et blancs, seulement dans les virages
  for (const s of [-1, 1]) edge(s * (W / 2 + 0.6 * u), (i) => (Math.floor(i / 4) % 2 ? st.curb[0] : st.curb[1]), 4 * u, 1, corner);
  // grille de départ : 6 emplacements en quinconce derrière la ligne
  for (let k = 0; k < 6; k++) {
    const i = (n - Math.round(((k + 1) * 9 * n) / 600)) % n, f = frame[i], o = (k % 2 ? 1 : -1) * W * 0.22, p = pts[i];
    const x = p.x + f.nx * o, y = p.y + f.ny * o, hw = W * 0.16;
    g.lineStyle(1.3 * u, 0xffffff, 0.75).lineBetween(x - f.nx * hw, y - f.ny * hw, x + f.nx * hw, y + f.ny * hw);
  }
  // ligne de départ en damier
  { const a = pts[0], f = frame[0], sq = W / 8;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
      const x = a.x + f.nx * (-W / 2 + sq * (i + 0.5)) + f.tx * sq * (j - 0.5), y = a.y + f.ny * (-W / 2 + sq * (i + 0.5)) + f.ty * sq * (j - 0.5);
      g.fillStyle((i + j) % 2 ? 0x1c1c1e : 0xffffff, 1).fillRect(x - sq / 2, y - sq / 2, sq, sq);
    } }
  // tribune : toit gris, gradins, public en couleurs
  const sw = W * 0.55;
  if (stand.length) { // ombre portée de la tribune (un seul polygone, pas de tache)
    const q = (p, o, dx = 0, dy = 0) => ({ x: p.x + p.f.nx * o + dx, y: p.y + p.f.ny * o + dy });
    g.fillStyle(0x000000, 0.14).fillPoints([...stand.map((p) => q(p, -sw / 2, 2 * u, 3 * u)), ...[...stand].reverse().map((p) => q(p, sw / 2, 2 * u, 3 * u))], true);
  }
  for (let k = 0; k < stand.length - 1; k++) {
    const a = stand[k], b = stand[k + 1], q = (p, o) => ({ x: p.x + p.f.nx * o, y: p.y + p.f.ny * o });
    g.fillStyle(0xd1d1d6, 1).fillPoints([q(a, -sw / 2), q(b, -sw / 2), q(b, sw / 2), q(a, sw / 2)], true);
    for (let row = 0; row < 3; row++) {
      const o = side * (-sw / 2 + sw * (0.2 + row * 0.27)), p = q(a, o);
      g.fillStyle(CROWD[Math.floor(rng() * CROWD.length)], 1).fillCircle(p.x, p.y, 1.6 * u);
    }
  }
  if (!stand.length) return;
  const s0 = stand[0], s1 = stand[stand.length - 1], ro = side * sw * 0.5;
  g.lineStyle(2 * u, 0x8e8e93, 1).lineBetween(s0.x + s0.f.nx * ro, s0.y + s0.f.ny * ro, s1.x + s1.f.nx * ro, s1.y + s1.f.ny * ro);
}
const CROWD = [0xff7a1a, 0x2e6bff, 0x8c4fe0, 0xffcc00, 0xffffff, 0xff3b30, 0x34c759];
function seeded(a) { return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Voie des stands le long de la ligne droite de départ : muret, voie, emplacements peints, bâtiment des garages. */
export const PIT_OFFSET = 1.25, PIT_HALF = 0.26; // centre et demi-largeur de la voie, en largeurs de piste
const smoothstep = (k) => k * k * (3 - 2 * k);
/** Décalage (en largeurs de piste) d'une voiture dans la voie des stands, m = mètres depuis la ligne (signé). */
export function pitOff(m, cfg) {
  const T = 16, k = Math.max(0, Math.min(1, (m + cfg.PIT_IN) / T, (cfg.PIT_OUT - m) / T));
  return 0.45 + (PIT_OFFSET - 0.45) * smoothstep(k);
}
export function drawPitLane(g, fit, track, cfg, u, posAt, skin = null) {
  const W = fit.width, LAP = cfg.LAP, LANE = skin?.lane ?? ASPHALT;
  const at = (m, off) => {
    const p = posAt(track, (((m % LAP) + LAP) % LAP) / LAP), q = fit.map(p.x, p.y);
    return { x: q.x + p.nx * off * W, y: q.y + p.ny * off * W };
  };
  const from = -cfg.PIT_IN, to = cfg.PIT_OUT, N = 80, ms = Array.from({ length: N + 1 }, (_, i) => from + ((to - from) * i) / N);
  // bande entre deux distances et deux décalages (quadrilatère qui suit la piste)
  const band = (m0, m1, o0, o1, color, alpha = 1, stroke = null) => {
    const k = Math.max(2, Math.ceil((m1 - m0) / 2)), a = [], b = [];
    for (let i = 0; i <= k; i++) { const m = m0 + ((m1 - m0) * i) / k; a.push(at(m, o0)); b.unshift(at(m, o1)); }
    const poly = a.concat(b);
    g.fillStyle(color, alpha).fillPoints(poly, true);
    if (stroke) g.lineStyle(stroke[0], stroke[1], stroke[2] ?? 1).strokePoints(poly, true, true);
  };
  const line = (m0, m1, o, w, color, alpha = 1) => {
    let prev = at(m0, o);
    for (let m = m0 + 2; m <= m1 + 0.01; m += 2) { const p = at(m, o); g.lineStyle(w, color, alpha).lineBetween(prev.x, prev.y, p.x, p.y); prev = p; }
  };
  // voie : liseré blanc puis asphalte un peu plus clair que la piste
  // liseré blanc seulement là où la voie est séparée de la piste ; à l'entrée et à la sortie elle se fond dans la piste
  for (const m of ms) { const o = pitOff(m, cfg); if (o < 0.5 + PIT_HALF + 0.08) continue; const p = at(m, o); g.fillStyle(skin ? 0xffd23f : 0xffffff, skin ? 0.9 : 1).fillCircle(p.x, p.y, W * PIT_HALF + 1.6 * u); }
  for (const m of ms) { const p = at(m, pitOff(m, cfg)); g.fillStyle(LANE, 1).fillCircle(p.x, p.y, W * PIT_HALF); }
  // muret entre la piste et la voie (béton clair), là où la voie est bien séparée
  const w0 = from + 14, w1 = to - 14, wo = (0.5 + PIT_OFFSET - PIT_HALF) / 2;
  band(w0, w1, wo - 0.06, wo + 0.06, skin ? 0x8a8f98 : 0xe5e5ea, 1, [1 * u, skin ? 0x2a2c30 : 0x8e8e93]);
  if (skin) for (let m = w0; m < w1; m += 6) band(m, m + 3, wo - 0.06, wo + 0.06, 0xc72a24, 1); // muret peint rouge et gris
  // bâtiment des garages, côté extérieur de la voie
  const gb = cfg.BOX_GAP, b0 = -gb * 1.75, b1 = gb * 1.75, o0 = PIT_OFFSET + PIT_HALF + 0.08, o1 = o0 + 0.62;
  band(b0 + 1, b1 + 1, o0 + 0.08, o1 + 0.08, 0x000000, 0.12);           // ombre
  band(b0, b1, o0, o1, skin?.roof ?? 0xd1d1d6, 1, [1 * u, skin ? 0x24262a : 0x8e8e93]); // toit
  band(b0, b1, o0 + 0.42, o1, skin?.roofEdge ?? 0xc7c7cc, 1);         // arête du toit
  if (skin) { for (let m = b0 + 4; m < b1 - 2; m += 7) band(m, m + 3, o0 + 0.48, o0 + 0.56, 0x2a2c31, 1); skin.paddock?.(g, band, gb, o1 + 0.18, u); }
  TEAMS.forEach((t, i) => {
    const m = (i - 1) * gb, half = gb * 0.36;
    band(m - half, m + half, o0, o0 + 0.2, t.color, 1);                // porte de garage aux couleurs de l'écurie
    band(m - half, m + half, o0 + 0.2, o0 + 0.26, t.dark, 1);
    // emplacement peint au sol devant le garage
    const a = at(m - half, PIT_OFFSET - PIT_HALF * 0.8), b = at(m + half, PIT_OFFSET - PIT_HALF * 0.8);
    const c = at(m + half, PIT_OFFSET + PIT_HALF * 0.8), d = at(m - half, PIT_OFFSET + PIT_HALF * 0.8);
    g.lineStyle(1.4 * u, t.color, 0.95).strokePoints([a, b, c, d], true, true);
    if (skin) { const e = at(m, PIT_OFFSET), f = at(m - half * 0.6, PIT_OFFSET); g.lineStyle(1 * u, 0xffd23f, 0.9).lineBetween(e.x, e.y, f.x, f.y); } // repère d'arrêt jaune
  });
  // lignes d'entrée et de sortie (pointillés blancs le long de la piste)
  for (const [m0, m1] of [[from, from + 14], [to - 14, to]]) for (let m = m0; m < m1; m += 4) line(m, m + 2, 0.5, 1.2 * u, skin ? 0xffd23f : 0xffffff, 0.9);
  if (skin) for (let m = from + 16; m < to - 16; m += 5) line(m, m + 2.5, PIT_OFFSET - PIT_HALF * 0.95, 1 * u, 0xffd23f, 0.8); // pointillés jaunes
}
