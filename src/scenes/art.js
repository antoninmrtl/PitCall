// Dessin (voir DA.md) : circuit vu d'avion sur pelouse tondue, voitures en texture générée.
// Interface : style iOS (fond #f2f2f7, cartes blanches, boutons de 44 px).
export const FONT = '"Barlow Semi Condensed", system-ui, sans-serif';
export const UI = {
  bg: 0xf2f2f7, card: 0xffffff, ink: 0x1c1c1e, inkCss: '#1c1c1e', soft: 0x8e8e93, softCss: '#8e8e93',
  sep: 0xe5e5ea, red: 0xff3b30, redCss: '#ff3b30', green: 0x34c759, greenCss: '#1f9e45', blue: 0x007aff,
};
// Écuries : 0 = toi (orange), 1 = Azur, 2 = Prune
export const TEAMS = [
  { name: 'Toi', color: 0xff7a1a, css: '#e8650a', dark: 0xb34f00 },
  { name: 'Azur', color: 0x2e6bff, css: '#2e6bff', dark: 0x1a3f9e },
  { name: 'Prune', color: 0x8c4fe0, css: '#7a3fd0', dark: 0x55289a },
];
const GRASS = [0x86c463, 0x7cba59], ASPHALT = 0x4b4f58, EDGE = 0x3a3d45, CURB = 0xe2483b;

/** Textures des voitures (vue de dessus, nez vers le haut) : car0, car1, car2. */
export function makeCarTextures(scene, u) {
  const W = Math.round(12 * u), H = Math.round(22 * u);
  TEAMS.forEach((t, i) => {
    const key = `car${i}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    const w = W, h = H, r = 3 * u;
    g.fillStyle(0x1c1c1e, 1); // roues
    for (const [x, y] of [[0, h * 0.14], [w - 2.6 * u, h * 0.14], [0, h * 0.68], [w - 2.6 * u, h * 0.68]]) g.fillRoundedRect(x, y, 2.6 * u, h * 0.2, u);
    g.fillStyle(t.color, 1).fillRoundedRect(1.6 * u, 0, w - 3.2 * u, h, r);         // caisse
    g.fillStyle(t.dark, 1).fillRect(1.6 * u, h - 3 * u, w - 3.2 * u, 3 * u);          // aileron arrière
    g.fillStyle(0xffffff, 0.9).fillRect(w / 2 - 1.2 * u, 1.5 * u, 2.4 * u, h - 5 * u); // bande
    g.fillStyle(0x1c1c1e, 0.85).fillRoundedRect(w * 0.28, h * 0.42, w * 0.44, h * 0.22, u); // cockpit
    g.generateTexture(key, w, h);
    g.destroy();
  });
}

/** Pelouse rayée + piste + vibreurs + ligne de départ (dessin fixe, refait au redimensionnement). */
export function drawTrack(g, box, fit, track, u) {
  g.clear();
  // pelouse : carte aux coins arrondis, bandes de tonte (rétrécies aux coins pour ne pas déborder)
  const band = 22 * u, rad = 16 * u;
  g.fillStyle(GRASS[0], 1).fillRoundedRect(box.x, box.y, box.w, box.h, rad);
  for (let y = box.y + band, k = 1; y < box.y + box.h; y += band, k++) {
    if (k % 2 === 0) continue;
    const hh = Math.min(band, box.y + box.h - y), inset = y + hh > box.y + box.h - rad ? rad : 0;
    g.fillStyle(GRASS[1], 1).fillRect(box.x + inset, y, box.w - 2 * inset, hh);
  }
  const pts = track.pts.map(([x, y]) => fit.map(x, y));
  const W = fit.width;
  // bord sombre, puis asphalte (disques le long du tracé : virages bien ronds)
  for (const p of pts) g.fillStyle(EDGE, 1).fillCircle(p.x, p.y, W / 2 + 2 * u);
  for (const p of pts) g.fillStyle(ASPHALT, 1).fillCircle(p.x, p.y, W / 2);
  // vibreurs rouges et blancs sur les deux bords
  const n = pts.length;
  for (let i = 0; i < n; i += 2) {
    const a = pts[i], b = pts[(i + 2) % n], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const col = Math.floor(i / 6) % 2 ? CURB : 0xffffff;
    for (const s of [-1, 1]) {
      const o = (W / 2) * s;
      g.lineStyle(2.4 * u, col, 1).lineBetween(a.x + nx * o, a.y + ny * o, b.x + nx * o, b.y + ny * o);
    }
  }
  // pointillés blancs au centre
  for (let i = 0; i < n; i += 12) { const a = pts[i], b = pts[(i + 5) % n]; g.lineStyle(1.2 * u, 0xffffff, 0.35).lineBetween(a.x, a.y, b.x, b.y); }
  // ligne de départ en damier
  const a = pts[0], b = pts[1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, tx = dx / l, ty = dy / l;
  const sq = W / 6;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    const cx = a.x + nx * (-W / 2 + sq * (i + 0.5)) + tx * sq * (j - 0.5), cy = a.y + ny * (-W / 2 + sq * (i + 0.5)) + ty * sq * (j - 0.5);
    g.fillStyle((i + j) % 2 ? 0x1c1c1e : 0xffffff, 1).fillRect(cx - sq / 2, cy - sq / 2, sq, sq);
  }
}

/** Voie des stands le long de la ligne droite de départ, garages des trois écuries. */
export const PIT_OFFSET = 1.3; // centre de la voie, en largeurs de piste depuis le centre de la piste
export function drawPitLane(g, fit, track, cfg, u, posAt) {
  const W = fit.width, at = (m, off) => {
    const p = posAt(track, (((m % cfg.LAP) + cfg.LAP) % cfg.LAP) / cfg.LAP), q = fit.map(p.x, p.y);
    return { x: q.x + p.nx * off * W, y: q.y + p.ny * off * W, nx: p.nx, ny: p.ny, a: p.angle };
  };
  const from = -cfg.PIT_IN, to = cfg.PIT_OUT, N = 40;
  const offAt = (m) => { const k = Math.min(1, (m - from) / 14, (to - m) / 14); return 0.5 + (PIT_OFFSET - 0.5) * Math.max(0, k); };
  for (let i = 0; i <= N; i++) { const m = from + ((to - from) * i) / N, p = at(m, offAt(m)); g.fillStyle(0xffffff, 1).fillCircle(p.x, p.y, W * 0.3 + 1.4 * u); }
  for (let i = 0; i <= N; i++) { const m = from + ((to - from) * i) / N, p = at(m, offAt(m)); g.fillStyle(0x8a8f99, 1).fillCircle(p.x, p.y, W * 0.3); }
  // garages : un rectangle par écurie, côté intérieur
  TEAMS.forEach((t, i) => {
    const p = at((i - 1) * cfg.BOX_GAP, PIT_OFFSET + 0.52), bw = W * 0.3, bh = cfg.BOX_GAP * 0.6 * (fit.s * 3.22 / cfg.LAP);
    const c = Math.cos(p.a), s = Math.sin(p.a), hx = bh / 2, hy = bw / 2;
    const pts = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([a, b]) => ({ x: p.x + a * c - b * s, y: p.y + a * s + b * c }));
    g.fillStyle(t.color, 0.9).fillPoints(pts, true);
    g.lineStyle(1 * u, 0xffffff, 0.8).strokePoints(pts, true, true);
  });
}
