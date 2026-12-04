// Voie des stands détaillée : voie rapide et voie de travail, muret avec postes de chronométrage,
// bâtiment de 7 garages (3 ouverts aux couleurs des écuries : sol, pneus, établis, mécaniciens),
// toit avec climatiseurs, ombre longue, paddock (route, camions, motorhomes, barnums, public).
import { pitOff, PIT_OFFSET, PIT_HALF, TEAMS } from '../art.js';
import { posAt } from '../../core/track.js';
import { castShadow, seeded, pick } from './geometry.js';

const LANE = 0x2e3035, WORK = 0x45484f, CONCRETE = 0x8a8f98, ROOF = 0x3d4048, ROOF2 = 0x34373e;
const PEOPLE = [0xf2f2f2, 0x1c1c1e, 0xff7a1a, 0x2e6bff, 0x8c4fe0, 0xffd23f, 0x6b7280];

export function drawPitReal(g, G) {
  const { fit, track, cfg, u, W, M } = G, LAP = cfg.LAP, rng = seeded(23);
  const at = (m, off) => { const p = posAt(track, (((m % LAP) + LAP) % LAP) / LAP), q = fit.map(p.x, p.y); return { x: q.x + p.nx * off * W, y: q.y + p.ny * off * W, tx: p.nx === undefined ? 0 : -p.ny, ty: p.nx }; };
  const dir = (m) => { const a = at(m - 1, 0), b = at(m + 1, 0), l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { tx: (b.x - a.x) / l, ty: (b.y - a.y) / l }; };
  const band = (m0, m1, o0, o1, color, alpha = 1) => {
    const k = Math.max(2, Math.ceil(Math.abs(m1 - m0) / 1.5)), a = [], b = [];
    for (let i = 0; i <= k; i++) { const m = m0 + ((m1 - m0) * i) / k; a.push(at(m, o0)); b.unshift(at(m, o1)); }
    g.fillStyle(color, alpha).fillPoints(a.concat(b), true);
    return a.concat(b);
  };
  const line = (m0, m1, o, w, color, alpha = 1, dash = 0) => {
    for (let m = m0; m < m1 - 0.01; m += dash ? dash * 2 : 1.5) { const a = at(m, o), b = at(Math.min(m1, m + (dash || 1.5)), o); g.lineStyle(w, color, alpha).lineBetween(a.x, a.y, b.x, b.y); }
  };
  const from = -cfg.PIT_IN, to = cfg.PIT_OUT, mW = W / M; // largeur de piste en mètres
  const o = (meters) => meters / mW;                     // mètres → largeurs de piste

  // 1. voie : asphalte sombre qui sort de la piste puis y revient
  for (let m = from; m <= to; m += 0.75) { const p = at(m, pitOff(m, cfg)); g.fillStyle(LANE, 1).fillCircle(p.x, p.y, W * PIT_HALF); }
  const sep = from + 14, sepEnd = to - 14, oIn = PIT_OFFSET - PIT_HALF, oOut = PIT_OFFSET + PIT_HALF;
  band(sep, sepEnd, PIT_OFFSET + 0.06, oOut, WORK, 1); // voie de travail (béton) devant les garages
  line(sep, sepEnd, PIT_OFFSET + 0.06, 0.9 * u, 0xffffff, 0.75, 2); // séparation voie rapide / voie de travail
  line(sep, sepEnd, oIn + 0.02, 1.1 * u, 0xffd23f, 0.95);              // bord jaune côté muret
  line(from + 2, sep, 0.5, 1.2 * u, 0xffd23f, 0.9, 1.6);               // entrée et sortie : pointillés jaunes
  line(sepEnd, to - 2, 0.5, 1.2 * u, 0xffd23f, 0.9, 1.6);
  for (const m of [sep + 4, sepEnd - 4]) { const p = at(m, PIT_OFFSET - 0.08), d = dir(m); G.label('60', p.x, p.y, Math.atan2(d.ty, d.tx) + Math.PI / 2, W * 0.2, '#ffffff', 0.85); }
  { const p = at(from + 6, 0.5 + 0.18), d = dir(from + 6); G.label('PIT', p.x, p.y, Math.atan2(d.ty, d.tx) + Math.PI / 2, W * 0.16, '#ffd23f', 0.9); }

  // 2. muret : béton, bandes rouges, postes de chronométrage (toit à la couleur de l'écurie, écrans allumés)
  const wo = (0.5 + oIn) / 2;
  band(sep - 4, sepEnd + 4, wo - 0.055, wo + 0.055, 0x000000, 0.3);
  band(sep - 4, sepEnd + 4, wo - 0.05, wo + 0.04, CONCRETE, 1);
  for (let m = sep - 4; m < sepEnd + 4; m += 4) band(m, m + 2, wo - 0.05, wo - 0.01, 0xc72a24, 1);
  TEAMS.forEach((t, i) => {
    const m = (i - 1) * cfg.BOX_GAP, d = dir(m), p = at(m, wo + 0.1);
    const poly = [at(m - 2.2, wo + 0.04), at(m + 2.2, wo + 0.04), at(m + 2.2, wo + 0.2), at(m - 2.2, wo + 0.2)];
    castShadow(g, poly, 1.6 * M, 0.3);
    g.fillStyle(0x1f2126, 1).fillPoints(poly, true);
    g.fillStyle(t.color, 1).fillPoints([at(m - 2.2, wo + 0.04), at(m + 2.2, wo + 0.04), at(m + 2.2, wo + 0.08), at(m - 2.2, wo + 0.08)], true);
    for (let k = -1; k <= 1; k++) { const s = at(m + k * 1.3, wo + 0.14); g.fillStyle(0x7fd4ff, 0.9).fillRect(s.x - 0.35 * M, s.y - 0.25 * M, 0.7 * M, 0.5 * M); }
    void d; void p;
  });

  // 3. bâtiment des garages : 7 boxes, 3 ouverts (écuries), 4 fermés (rideaux métalliques)
  const o0 = oOut + 0.06, depth = o(9), o1 = o0 + depth, half = 3.8, gb = cfg.BOX_GAP;
  const b0 = -3.5 * gb, b1 = 3.5 * gb;
  castShadow(g, band(b0, b1, o0, o1, ROOF), 4 * M, 0.34); // ombre longue du bâtiment
  band(b0, b1, o0, o1, ROOF);
  for (let k = -3; k <= 3; k++) {
    const m = k * gb, team = k >= -1 && k <= 1 ? TEAMS[k + 1] : null;
    if (!team) { // rideau fermé
      band(m - half, m + half, o0, o0 + o(1.2), 0x6b6f76);
      for (let r = m - half + 0.6; r < m + half; r += 0.9) line(r, r + 0.3, o0 + o(0.6), 0.5 * u, 0x50535a, 1);
      continue;
    }
    // garage ouvert : sol clair, mur du fond aux couleurs, pneus, établis, mécaniciens
    band(m - half, m + half, o0, o0 + o(6.5), 0x9da2aa);
    band(m - half, m + half, o0 + o(6.5), o0 + o(7.3), team.color);
    band(m - half, m + half, o0 + o(7.3), o1, ROOF2);
    for (let s = 0; s < 4; s++) { // piles de pneus (4 jeux) le long du mur, liseré de couleur du mélange
      const p = at(m - half + 1 + s * 1.9, o0 + o(5.6)), col = [0xff3b30, 0xffd23f, 0xffffff, 0xffd23f][s];
      for (const [dx, dy] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
        g.fillStyle(0x111214, 1).fillCircle(p.x + dx * M, p.y + dy * M, 0.34 * M);
        g.lineStyle(0.12 * M, col, 0.9).strokeCircle(p.x + dx * M, p.y + dy * M, 0.22 * M);
      }
    }
    for (const sd of [-1, 1]) { const p = at(m + sd * (half - 0.8), o0 + o(3.5)); g.fillStyle(0xc72a24, 1).fillRect(p.x - 0.4 * M, p.y - 0.6 * M, 0.8 * M, 1.2 * M); g.fillStyle(0xffffff, 0.4).fillRect(p.x - 0.4 * M, p.y - 0.6 * M, 0.8 * M, 0.2 * M); } // servantes à outils
    for (let c = 0; c < 4; c++) { // mécaniciens qui attendent la voiture
      const p = at(m - 2.4 + c * 1.6, o0 + o(1.2 + (c % 2) * 0.6));
      g.fillStyle(0x000000, 0.35).fillEllipse(p.x + 0.35 * M, p.y + 0.3 * M, 0.9 * M, 0.6 * M);
      g.fillStyle(team.dark, 1).fillEllipse(p.x, p.y, 0.75 * M, 0.5 * M);
      g.fillStyle(0xf2f2f2, 1).fillCircle(p.x, p.y, 0.2 * M);
    }
    // emplacement peint devant le garage, ligne d'arrêt, numéro et nom de l'écurie
    const q = [at(m - half + 0.4, PIT_OFFSET + 0.08), at(m + half - 0.4, PIT_OFFSET + 0.08), at(m + half - 0.4, oOut - 0.02), at(m - half + 0.4, oOut - 0.02)];
    g.lineStyle(1.1 * u, team.color, 1).strokePoints(q, true, true);
    line(m - 0.5, m + 0.5, PIT_OFFSET - 0.1, 1.4 * u, 0xffd23f, 1);
    const p = at(m, oOut - 0.11), d = dir(m), rot = Math.atan2(d.ty, d.tx);
    G.label(`0${k + 4}`, p.x, p.y, rot + Math.PI, W * 0.13, '#ffffff', 0.75);
    const pn = at(m, o0 + o(7.75)); G.label(k === -1 ? 'Pit Call' : team.name, pn.x, pn.y, rot + Math.PI, W * 0.075, '#ffffff', 0.9);
  }
  // toit : climatiseurs, puits de lumière
  for (let m = b0 + 3; m < b1 - 3; m += 5.5) {
    const p = at(m, o0 + o(8.2));
    g.fillStyle(0x6b6f76, 1).fillRect(p.x - 0.7 * M, p.y - 0.7 * M, 1.4 * M, 1.4 * M);
    g.fillStyle(0x2a2c31, 1).fillCircle(p.x, p.y, 0.45 * M);
  }

  // 4. paddock : route de service, camions, motorhomes, barnums, public
  const pr0 = o1 + o(1), pr1 = pr0 + o(4.5);
  band(b0 - 8, b1 + 8, pr0, pr1, 0x3a3c41);
  line(b0 - 8, b1 + 8, (pr0 + pr1) / 2, 0.7 * u, 0xffffff, 0.5, 2);
  const t0 = pr1 + o(1);
  for (let k = -3; k <= 3; k++) {
    const m = k * gb, team = TEAMS[(k + 4) % 3];
    if (Math.abs(k) <= 1) { // camion d'écurie : remorque à la couleur, toit nervuré, cabine
      const trailer = band(m - 4.5, m + 3, t0, t0 + o(2.6), 0xeef0f3);
      castShadow(g, trailer, 3.2 * M, 0.3); band(m - 4.5, m + 3, t0, t0 + o(2.6), 0xeef0f3);
      band(m - 4.5, m + 3, t0 + o(0.9), t0 + o(1.7), TEAMS[k + 1].color);
      for (let r = m - 4; r < m + 3; r += 0.8) line(r, r + 0.12, t0 + o(1.3), 0.4 * u, 0x000000, 0.12);
      band(m + 3.3, m + 5.3, t0 + o(0.2), t0 + o(2.4), TEAMS[k + 1].dark);
      band(m + 4.6, m + 5.2, t0 + o(0.4), t0 + o(2.2), 0x16202c);
    } else { // motorhome / hospitalité
      const mh = band(m - 4, m + 4, t0, t0 + o(3.2), 0xd9dce1);
      castShadow(g, mh, 2.6 * M, 0.3); band(m - 4, m + 4, t0, t0 + o(3.2), 0xd9dce1);
      band(m - 4, m + 4, t0 + o(3.2), t0 + o(5.4), team.color, 0.8); // auvent
      for (let s = 0; s < 4; s++) { const p = at(m - 3 + s * 2, t0 + o(4.3)); g.fillStyle(0xffffff, 1).fillCircle(p.x, p.y, 0.45 * M); } // tables
    }
  }
  for (let k = 0; k < 60; k++) { // public dans le paddock
    const m = b0 - 6 + rng() * (b1 - b0 + 12), p = at(m, pr1 + o(rng() * 0.8));
    g.fillStyle(pick(rng, PEOPLE), 1).fillCircle(p.x, p.y, 0.28 * M);
  }
  G.reserve(at(0, (o0 + t0 + o(5)) / 2).x, at(0, (o0 + t0 + o(5)) / 2).y, 0); // (zone suivie par les cercles ci-dessous)
  for (let m = b0 - 8; m <= b1 + 8; m += 6) { const p = at(m, (oIn + t0 + o(6)) / 2); G.reserve(p.x, p.y, (t0 + o(6) - oIn) * W * 0.55); }
}
