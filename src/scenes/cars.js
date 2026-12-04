// Voitures GT vues de dessus, peintes au canevas 2D (courbes de Bézier, dégradés, reflets, textes).
// Silhouette sculptée : ailes larges et galbées, taille fine, habitacle plus étroit que la carrosserie,
// pare-brise et lunette courbes, ouïes fines, phares effilés, aileron carbone, rampe de feux arrière.
// Une texture par voiture (numéro propre). Clés : car{écurie}_{slot}, car{écurie} (= voiture A, garage), carSC.
import { TEAMS, FONT } from './art.js';

const NUM = [[7, 8], [11, 12], [23, 24]];
const css = (c, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// moitié droite (nez en haut, y de 0 à 46) : départ + segments de Bézier [c1, c2, fin] ; la moitié gauche est le miroir
const BODY = [[0, 0.6], [
  [[3.8, 0.5], [6.6, 0.9], [7.6, 2.6]],      // nez
  [[8.6, 4.2], [9.9, 6.6], [9.9, 10.2]],     // aile avant
  [[9.9, 13.6], [8.6, 15.6], [8.4, 19]],     // creux derrière la roue
  [[8.3, 23], [8.4, 26], [8.9, 28.4]],       // taille (portières)
  [[9.9, 30.4], [10.1, 34], [10, 37.6]],     // hanche arrière
  [[9.9, 41.6], [9.4, 44.2], [8, 45.4]],     // custode
  [[6, 46.2], [2.6, 46.3], [0, 46.3]],       // arrière
]];
const CABIN = [[0, 14.2], [
  [[3.4, 14.1], [6.2, 14.6], [6.9, 16.4]],   // base du pare-brise
  [[6.7, 19], [6.2, 20.5], [6.1, 22.5]],     // montant avant
  [[6, 26], [6.3, 29], [6.6, 31.2]],         // pavillon
  [[5.6, 33], [3, 33.6], [0, 33.6]],         // base de la lunette
]];
function path(ctx, [start, segs]) {
  ctx.beginPath(); ctx.moveTo(...start);
  for (const [a, b, e] of segs) ctx.bezierCurveTo(...a, ...b, ...e);
  for (let i = segs.length - 1; i >= 0; i--) {
    const [a, b] = segs[i], from = i ? segs[i - 1][2] : start;
    ctx.bezierCurveTo(-b[0], b[1], -a[0], a[1], -from[0], from[1]);
  }
  ctx.closePath();
}
const body = (ctx) => path(ctx, BODY), cabin = (ctx) => path(ctx, CABIN);
const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
const rrect = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const both = (f) => { f(1); f(-1); };
const clipTo = (ctx, shape, draw) => { ctx.save(); shape(ctx); ctx.clip(); draw(); ctx.restore(); };

function canvasFor(H) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(8, Math.round((H * 24) / 48)); cv.height = Math.max(16, H);
  const ctx = cv.getContext('2d'), s = cv.height / 48;
  ctx.scale(s, s); ctx.translate(12, 0.85);
  return { cv, ctx };
}

/** Lamelles : n fentes parallèles dans un parallélogramme (ouïes). */
function louvers(ctx, x0, y0, w, h, n, skew = 0, alpha = 0.85) {
  for (let i = 0; i < n; i++) {
    const y = y0 + (i * h) / n;
    poly(ctx, [[x0 + skew * i, y], [x0 + w + skew * i, y], [x0 + w + skew * i, y + h / n * 0.55], [x0 + skew * i, y + h / n * 0.55]]);
    ctx.fillStyle = `rgba(8,9,11,${alpha * 0.7})`; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 0.12;
    ctx.beginPath(); ctx.moveTo(x0 + skew * i, y + h / n * 0.62); ctx.lineTo(x0 + w + skew * i, y + h / n * 0.62); ctx.stroke();
  }
}

/** Prise d'air creusée : fond sombre, lèvre claire côté lumière. */
function scoop(ctx, pts, lip) {
  poly(ctx, pts); ctx.fillStyle = 'rgba(6,7,9,0.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.moveTo(...lip[0]); ctx.lineTo(...lip[1]); ctx.stroke();
}
/** Petits détails de course : NACA, sorties d'air, goupilles de capot, crochets de remorquage, trappe d'essence, échappements. */
function details(ctx) {
  both((sd) => {
    const X = (x) => sd * x;
    // conduits NACA sur le capot (gouttes effilées)
    ctx.beginPath(); ctx.moveTo(X(2.1), 2.8); ctx.quadraticCurveTo(X(2.9), 4.6, X(3.0), 6.2); ctx.lineTo(X(2.0), 6.2); ctx.quadraticCurveTo(X(2.0), 4.6, X(2.1), 2.8); ctx.fillStyle = 'rgba(6,7,9,0.75)'; ctx.fill();
    // prises de frein dans le bouclier, sous les phares
    scoop(ctx, [[X(2.4), 1.0], [X(4.2), 1.5], [X(4.0), 2.2], [X(2.3), 1.8]], [[X(2.3), 1.85], [X(4.0), 2.25]]);
    // extracteurs au-dessus des roues avant et arrière (sortie d'air chaud des passages de roue)
    for (const [y0, n] of [[5.2, 4], [31.2, 5]]) for (let i = 0; i < n; i++) {
      const y = y0 + i * 0.95; poly(ctx, [[X(6.3), y], [X(8.6), y + 0.35], [X(8.6), y + 0.7], [X(6.3), y + 0.4]]);
      ctx.fillStyle = 'rgba(6,7,9,0.6)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.moveTo(X(6.3), y + 0.5); ctx.lineTo(X(8.6), y + 0.8); ctx.stroke();
    }
    // écopes latérales devant les roues arrière (refroidissement des freins)
    scoop(ctx, [[X(8.1), 26.4], [X(8.9), 28.6], [X(8.6), 29.4], [X(7.7), 27.0]], [[X(7.7), 27.0], [X(8.6), 29.4]]);
    // goupilles de capot
    ctx.fillStyle = '#c9ccd2'; for (const [x, y] of [[3.6, 1.9], [6.0, 12.8], [5.2, 40.2]]) { ctx.beginPath(); ctx.arc(X(x), y, 0.28, 0, 7); ctx.fill(); }
    // échappements de part et d'autre du diffuseur
    ctx.fillStyle = '#2a2c30'; ctx.beginPath(); ctx.ellipse(X(6.6), 46.2, 0.75, 0.45, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.ellipse(X(6.6), 46.25, 0.38, 0.2, 0, 0, 7); ctx.fill();
  });
  // crochets de remorquage (rouges) et trappe de remplissage rapide sur le flanc droit
  ctx.fillStyle = '#e53935'; rrect(ctx, 4.6, 0.1, 1.2, 0.7, 0.2); ctx.fill(); rrect(ctx, -5.6, 45.9, 1.2, 0.8, 0.2); ctx.fill();
  ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.arc(7.0, 29.6, 0.6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2a2c30'; ctx.lineWidth = 0.14; ctx.stroke();
}

/** Une GT complète. o : paint, roof, livery(ctx), shards, num, numBg/numFg, hood, wingText, mirror, wing. */
function drawGT(ctx, o) {
  // pneus : seule la tranche extérieure dépasse des ailes
  for (const [y, h] of [[6.2, 7.6], [30.6, 8.4]]) both((sd) => {
    const x = sd > 0 ? 7.9 : -10.25;
    ctx.fillStyle = '#0b0c0e'; rrect(ctx, x, y, 2.35, h, 1); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(sd > 0 ? x + 1.7 : x + 0.35, y + 0.8, 0.25, h - 1.6);
  });
  // ombre portée douce sous la caisse (contact au sol)
  ctx.save(); ctx.filter = `blur(${ctx.getTransform().a * 0.9}px)`; ctx.translate(0.5, 0.8); body(ctx); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill(); ctx.restore();

  // carrosserie : peinture, livrée, éclats, volume
  clipTo(ctx, body, () => {
    ctx.fillStyle = css(o.paint); ctx.fillRect(-12, -1, 24, 50);
    o.livery?.(ctx);
    if (o.shards) shards(ctx, o.shards);
    const side = ctx.createLinearGradient(-10.2, 0, 10.2, 0);
    side.addColorStop(0, 'rgba(0,0,0,0.38)'); side.addColorStop(0.1, 'rgba(255,255,255,0.18)'); side.addColorStop(0.32, 'rgba(255,255,255,0.05)');
    side.addColorStop(0.6, 'rgba(0,0,0,0)'); side.addColorStop(0.88, 'rgba(0,0,0,0.2)'); side.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = side; ctx.fillRect(-12, -1, 24, 50);
    const hood = ctx.createRadialGradient(-2.2, 6.5, 0.3, -2.2, 6.5, 7.5);
    hood.addColorStop(0, 'rgba(255,255,255,0.35)'); hood.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hood; ctx.fillRect(-12, -1, 24, 16);
    // arêtes des ailes : reflet clair sur le dessus, ombre dessous
    ctx.lineCap = 'round';
    both((sd) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 0.45;
      ctx.beginPath(); ctx.moveTo(sd * 7.2, 3.6); ctx.quadraticCurveTo(sd * 8.9, 7, sd * 8.6, 13); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sd * 8.2, 29.4); ctx.quadraticCurveTo(sd * 9.4, 33.5, sd * 9.0, 41); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(sd * 6.8, 15.2); ctx.quadraticCurveTo(sd * 7.6, 22, sd * 7.4, 30); ctx.stroke();
    });
    for (const [y, r] of [[9.5, 4.6], [35, 5.2]]) both((sd) => {
      const fx = ctx.createRadialGradient(sd * 7.6, y - 1.2, 0.2, sd * 7.6, y, r);
      fx.addColorStop(0, 'rgba(255,255,255,0.34)'); fx.addColorStop(0.45, 'rgba(255,255,255,0.08)'); fx.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = fx; ctx.beginPath(); ctx.ellipse(sd * 7.6, y, r * 0.62, r * 1.05, 0, 0, 7); ctx.fill();
    });
    ctx.save(); ctx.filter = `blur(${ctx.getTransform().a * 0.7}px)`; ctx.translate(0.7, 1.1); cabin(ctx); ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fill(); ctx.restore();
    // nervures du capot (bossage central)
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 0.2;
    both((sd) => { ctx.beginPath(); ctx.moveTo(sd * 1.6, 1.4); ctx.quadraticCurveTo(sd * 2.4, 8, sd * 2.9, 14.1); ctx.stroke(); });
    // lame avant et diffuseur
    ctx.fillStyle = '#0d0e10'; ctx.fillRect(-12, -1, 24, 1.85); ctx.fillRect(-12, 45.5, 24, 2);
  });
  // ailettes (canards) au coin du nez
  both((sd) => { poly(ctx, [[sd * 7.4, 2.5], [sd * 9.4, 3.3], [sd * 8.6, 4.1]]); ctx.fillStyle = '#121316'; ctx.fill(); });
  // phares effilés + feux de jour
  both((sd) => {
    poly(ctx, [[sd * 4.3, 1.5], [sd * 7.5, 2.9], [sd * 8.1, 4.1], [sd * 5.1, 2.6]]);
    const lg = ctx.createLinearGradient(sd * 4.3, 1.5, sd * 8, 4); lg.addColorStop(0, '#ffffff'); lg.addColorStop(1, '#a9b6c4');
    ctx.fillStyle = lg; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 0.12; ctx.stroke();
  });
  // ouïes du capot (fines, inclinées) et ouïes d'aile derrière les roues avant
  both((sd) => {
    louvers(ctx, sd > 0 ? 4.0 : -6.6, 7.6, 2.6, 3.4, 4, sd * 0.12);
    louvers(ctx, sd > 0 ? 7.7 : -9.3, 14.6, 1.6, 2.4, 3, 0, 0.7);
  });
  details(ctx);
  if (o.stickers) both((sd) => { // petits autocollants de sponsors sur les hanches arrière
    ctx.save(); ctx.translate(sd * 8.4, 37.4); ctx.rotate(sd * -0.08);
    ctx.fillStyle = o.stickers[0]; rrect(ctx, -1.15, -0.45, 2.3, 0.9, 0.2); ctx.fill();
    ctx.fillStyle = '#111215'; ctx.font = `800 0.62px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sd > 0 ? 'GRIPA' : 'VOLTA', 0, 0.04);
    ctx.fillStyle = o.stickers[1]; rrect(ctx, -0.9, 0.75, 1.8, 0.55, 0.15); ctx.fill();
    ctx.restore();
  });
  if (o.hood) { ctx.fillStyle = o.hoodColor || 'rgba(255,255,255,0.92)'; ctx.font = `italic 700 1.6px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.hood, 0, 11.6); }

  // habitacle : pare-brise, pavillon (peint), lunette ; vitres latérales vues en biais
  clipTo(ctx, cabin, () => {
    let gl = ctx.createLinearGradient(0, 14, 0, 20.5); gl.addColorStop(0, '#34485e'); gl.addColorStop(1, '#0a0f15');
    ctx.fillStyle = gl; ctx.fillRect(-8, 13, 16, 22);
    // pavillon : de la courbe haute du pare-brise à celle de la lunette
    ctx.beginPath(); ctx.moveTo(-7, 20.6); ctx.quadraticCurveTo(0, 18.6, 7, 20.6); ctx.lineTo(7, 28.6); ctx.quadraticCurveTo(0, 27.2, -7, 28.6); ctx.closePath();
    ctx.save(); ctx.clip();
    ctx.fillStyle = css(o.roof ?? o.paint); ctx.fillRect(-8, 18, 16, 12);
    if (o.roofLivery !== false) o.livery?.(ctx);
    const rg = ctx.createLinearGradient(-6.5, 0, 6.5, 0); rg.addColorStop(0, 'rgba(255,255,255,0.22)'); rg.addColorStop(0.5, 'rgba(255,255,255,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = rg; ctx.fillRect(-8, 18, 16, 12);
    const rh = ctx.createRadialGradient(-1.8, 22, 0.3, -1.8, 23, 5); rh.addColorStop(0, 'rgba(255,255,255,0.3)'); rh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rh; ctx.fillRect(-8, 18, 16, 12);
    ctx.restore();
    // vitres latérales (bande sombre sur les bords de l'habitacle)
    both((sd) => { ctx.fillStyle = 'rgba(8,12,17,0.9)'; ctx.beginPath(); ctx.moveTo(sd * 7, 16.5); ctx.quadraticCurveTo(sd * 5.5, 24, sd * 7, 31.5); ctx.lineTo(sd * 8, 31.5); ctx.lineTo(sd * 8, 16.5); ctx.fill(); });
    if (o.banner) { // bandeau en haut du pare-brise
      ctx.fillStyle = '#0b0c0e'; ctx.beginPath(); ctx.moveTo(-7, 13.6); ctx.lineTo(7, 13.6); ctx.lineTo(7, 15.4); ctx.quadraticCurveTo(0, 14.8, -7, 15.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = `italic 800 0.95px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.banner, 0, 14.75);
    }
    // reflets du ciel sur le pare-brise et la lunette
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; poly(ctx, [[-4.4, 14.6], [-2.4, 14.5], [-3.6, 19.4], [-5.6, 19.7]]); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; poly(ctx, [[1.2, 14.4], [2.2, 14.4], [1.4, 19.2], [0.4, 19.2]]); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 0.18;
    for (let y = 29.4; y < 33.4; y += 0.8) { ctx.beginPath(); ctx.moveTo(-6, y); ctx.lineTo(6, y); ctx.stroke(); } // lamelles de lunette
  });
  cabin(ctx); ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 0.28; ctx.stroke();
  ctx.strokeStyle = '#0a0b0d'; ctx.lineWidth = 0.22; ctx.beginPath(); ctx.moveTo(0.4, 19.4); ctx.lineTo(4.2, 15.6); ctx.stroke(); // essuie-glace
  scoop(ctx, [[-1.3, 20.0], [1.3, 20.0], [1.0, 21.7], [-1.0, 21.7]], [[-1.0, 21.75], [1.0, 21.75]]);
  // numéro sur le toit
  if (o.num !== '') {
    ctx.fillStyle = o.numBg || '#ffffff'; rrect(ctx, -2.9, 22.3, 5.8, 4.6, 1); ctx.fill();
    ctx.fillStyle = o.numFg || '#111215'; ctx.font = `italic 800 4px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(o.num), 0, 24.7);
  }
  // rétroviseurs sur bras
  both((sd) => {
    ctx.strokeStyle = '#141519'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(sd * 7.2, 17.6); ctx.lineTo(sd * 9.3, 17.2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(sd * 10, 17.1, 1, 0.62, sd * 0.15, 0, 7); ctx.fillStyle = css(o.mirror ?? o.paint); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.14; ctx.stroke();
  });
  // capot moteur : aileron dorsal, ouïes
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(0, 33.8); ctx.lineTo(0, 40.6); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.18; ctx.beginPath(); ctx.moveTo(-0.3, 33.8); ctx.lineTo(-0.3, 40.6); ctx.stroke();
  both((sd) => louvers(ctx, sd > 0 ? 2.0 : -5.2, 35, 3.2, 3.2, 4, 0, 0.75));
  // contour (avant l'aileron, qui passe par-dessus)
  body(ctx); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.28; ctx.stroke();
  // aileron arrière : surélevé (ombre décalée au sol), plus large que la caisse, cols de cygne, carbone, volet, grandes dérives
  const WY = 40.6, WC = 3.6, WX = 11.1;
  const plane = () => { ctx.beginPath(); ctx.moveTo(-WX, WY + 0.5); ctx.quadraticCurveTo(0, WY - 0.5, WX, WY + 0.5); ctx.lineTo(WX, WY + WC); ctx.quadraticCurveTo(0, WY + WC - 0.6, -WX, WY + WC); ctx.closePath(); };
  ctx.save(); ctx.filter = `blur(${ctx.getTransform().a * 0.6}px)`; ctx.translate(1.1, 1.7); plane(); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill(); ctx.restore();
  both((sd) => { // cols de cygne : partent du capot, accrochent l'aile par-dessus
    ctx.strokeStyle = '#0c0d0f'; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sd * 2.6, 37.2); ctx.quadraticCurveTo(sd * 3.4, 39.4, sd * 3.2, WY + 1.4); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.18;
    ctx.beginPath(); ctx.moveTo(sd * 2.4, 37.4); ctx.quadraticCurveTo(sd * 3.1, 39.4, sd * 2.9, WY + 1.2); ctx.stroke();
  });
  const wg = ctx.createLinearGradient(0, WY - 0.3, 0, WY + WC); wg.addColorStop(0, '#7a7f88'); wg.addColorStop(0.18, '#2c2f35'); wg.addColorStop(0.6, '#15171a'); wg.addColorStop(1, '#08090a');
  plane(); ctx.fillStyle = wg; ctx.fill();
  clipTo(ctx, plane, () => { // trame carbone
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 0.14;
    for (let x = -13; x < 13; x += 0.55) { ctx.beginPath(); ctx.moveTo(x, WY - 1); ctx.lineTo(x + 4, WY + WC + 1); ctx.stroke(); }
    ctx.fillStyle = '#050506'; ctx.fillRect(-12, WY + WC - 0.75, 24, 1); // volet (gurney)
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(-WX + 0.3, WY + 0.45); ctx.quadraticCurveTo(0, WY - 0.45, WX - 0.3, WY + 0.45); ctx.stroke(); // bord d'attaque
  plane(); ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 0.2; ctx.stroke();
  if (o.wingText) { ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.font = `italic 800 1.9px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.wingText, 0, WY + 1.75); }
  both((sd) => { // dérives : grandes plaques couleur écurie, arête claire
    const x = sd > 0 ? WX - 0.25 : -WX - 0.85;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rrect(ctx, x + 0.5, WY - 0.6, 1.1, WC + 3.4, 0.35); ctx.fill();
    ctx.fillStyle = css(o.wing ?? 0x141519); rrect(ctx, x, WY - 1.2, 1.1, WC + 3.2, 0.35); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(sd > 0 ? x + 0.15 : x + 0.75, WY - 0.9, 0.2, WC + 2.6);
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 0.15; rrect(ctx, x, WY - 1.2, 1.1, WC + 3.2, 0.35); ctx.stroke();
  });
  // rampe de feux arrière
  const tl = ctx.createLinearGradient(-8, 0, 8, 0); tl.addColorStop(0, '#ff2a1a'); tl.addColorStop(0.5, '#6a0b07'); tl.addColorStop(1, '#ff2a1a');
  ctx.fillStyle = tl; rrect(ctx, -7.8, 45.1, 15.6, 0.65, 0.3); ctx.fill();
}

/** Éclats anguleux sur les ailes et les portières (deux couleurs d'accent), symétriques. */
function shards(ctx, [a, b]) {
  both((sd) => {
    const P = (pts) => pts.map(([x, y]) => [sd * x, y]);
    ctx.fillStyle = a;
    poly(ctx, P([[10, 8.6], [7.2, 12.4], [8, 13], [10, 10.8]])); ctx.fill();
    poly(ctx, P([[9.6, 18.6], [6.9, 25], [7.7, 25.6], [9.6, 21.6]])); ctx.fill();
    poly(ctx, P([[10.2, 31], [7.4, 37.6], [8.2, 38.2], [10.2, 33.8]])); ctx.fill();
    ctx.fillStyle = b;
    poly(ctx, P([[9.6, 22.4], [7.9, 26.6], [8.4, 27], [9.6, 24.2]])); ctx.fill();
    poly(ctx, P([[10.2, 35], [8.5, 39.2], [9, 39.6], [10.2, 36.8]])); ctx.fill();
  });
}

// Livrées en couches : lames anguleuses symétriques (M = miroir), liserés fins, autocollants. Toi = orange et noir,
// Azur = bleu nuit dégradé avec éclairs blanc/cyan, Prune = violet, capot noir, éclats citron.
const M = (ctx, pts, fill) => both((sd) => { poly(ctx, pts.map(([x, y]) => [sd * x, y])); ctx.fillStyle = fill; ctx.fill(); });
const ML = (ctx, pts, col, w) => both((sd) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(sd * x, y) : ctx.moveTo(sd * x, y))); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); });
const LIVERIES = [
  { paint: 0xff7a1a, shards: null, mirror: 0x17181b, wing: 0xff7a1a, hood: 'Kestrel', wingText: 'Pit Call', banner: 'PIT CALL', numBg: '#17181b', numFg: '#ffd23f', stickers: ['#ffd23f', '#ffffff'], livery(ctx) {
    // arrière noir en flèche + lames noires qui partent des ailes avant
    poly(ctx, [[-12, 48], [-12, 30], [0, 24.5], [12, 30], [12, 48]]); ctx.fillStyle = '#17181b'; ctx.fill();
    M(ctx, [[10.5, 9], [5.4, 15.5], [6.8, 22.5], [10.5, 19]], '#17181b');
    M(ctx, [[10.5, 21.5], [7.4, 24.6], [8.2, 28.5], [10.5, 26.5]], '#ffd23f');
    ML(ctx, [[10.5, 8.2], [4.8, 15.4], [6.4, 23.2], [10.5, 19.8]], '#ffd23f', 0.32);
    ML(ctx, [[12, 29.2], [0, 23.7]], '#ffffff', 0.36);
    M(ctx, [[10.5, 33], [6.2, 39.5], [7.2, 40.5], [10.5, 36]], '#ff7a1a');
    ctx.fillStyle = '#ffd23f'; poly(ctx, [[-0.9, -1], [0.9, -1], [0.5, 7.2], [-0.5, 7.2]]); ctx.fill();
    ctx.fillStyle = '#17181b'; poly(ctx, [[-0.3, -1], [0.3, -1], [0.2, 6.4], [-0.2, 6.4]]); ctx.fill();
  } },
  { paint: 0x1f4fd6, shards: null, mirror: 0xffffff, wing: 0xffffff, hood: 'AZUR', wingText: 'Azur Racing', banner: 'AZUR RACING', stickers: ['#5ce1e6', '#ffffff'], livery(ctx) {
    const gr = ctx.createLinearGradient(0, 0, 0, 47); gr.addColorStop(0, '#3a7bff'); gr.addColorStop(0.55, '#1f4fd6'); gr.addColorStop(1, '#0d2a7a');
    ctx.fillStyle = gr; ctx.fillRect(-12, -1, 24, 50);
    // éclairs : deux lames blanches en zigzag + une cyan, du nez aux hanches
    M(ctx, [[1.2, -1], [3.0, -1], [5.6, 10], [4.2, 14], [8.6, 26], [7.4, 26.6], [3.2, 14.6], [4.4, 10.6]], '#ffffff');
    M(ctx, [[3.4, -1], [4.2, -1], [6.6, 9.6], [5.2, 13.6], [9.6, 25.4], [9.1, 25.8], [4.7, 14], [6.1, 10]], '#5ce1e6');
    M(ctx, [[10.5, 29], [6.8, 36], [8.6, 43], [10.5, 41]], '#0a1d55');
    ML(ctx, [[10.5, 28.4], [6.2, 36], [8.2, 43.6]], '#5ce1e6', 0.3);
    ctx.fillStyle = '#ff3b30'; poly(ctx, [[-12, -1], [12, -1], [12, 1.6], [0, 3.6], [-12, 1.6]]); ctx.fill();
  } },
  { paint: 0x8c4fe0, roof: 0xf2f2f2, roofLivery: false, shards: null, mirror: 0xb6f03c, wing: 0xb6f03c, hood: 'VELIA', hoodColor: '#b6f03c', wingText: 'Velia', banner: 'VELIA', numBg: '#8c4fe0', numFg: '#ffffff', stickers: ['#b6f03c', '#ffd23f'], livery(ctx) {
    // capot noir taillé en pointe, éclats citron et jaunes qui « cassent » les flancs
    poly(ctx, [[-12, -1], [12, -1], [12, 4], [3.2, 14.6], [-3.2, 14.6], [-12, 4]]); ctx.fillStyle = '#16141c'; ctx.fill();
    ML(ctx, [[12, 4.6], [3.4, 15.2]], '#b6f03c', 0.34);
    M(ctx, [[10.5, 12], [6.8, 18.5], [7.6, 19.2], [10.5, 15.4]], '#b6f03c');
    M(ctx, [[10.5, 17], [7.0, 24.4], [7.6, 25], [10.5, 20.8]], '#ffd23f');
    M(ctx, [[10.5, 27], [6.0, 35.5], [7.4, 36.4], [10.5, 31.6]], '#b6f03c');
    M(ctx, [[10.5, 33.6], [7.6, 40.4], [8.3, 41], [10.5, 37.6]], '#16141c');
    poly(ctx, [[-12, 48], [-12, 43], [0, 40.4], [12, 43], [12, 48]]); ctx.fillStyle = '#16141c'; ctx.fill();
  } },
];
function put(scene, key, cv) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, cv);
}

/** Crée toutes les textures de voitures. `u` = pixels par unité de dessin (déjà multiplié par la finesse HI). */
export const carTexHeight = (u) => Math.min(512, Math.max(256, 2 ** Math.ceil(Math.log2(22 * u * 0.8))));
export function makeCarTexturesGT(scene, u) {
  const H = carTexHeight(u);
  TEAMS.forEach((t, team) => [0, 1].forEach((slot) => {
    const o = { ...LIVERIES[team], num: NUM[team][slot] };
    for (const key of slot ? [`car${team}_1`] : [`car${team}_0`, `car${team}`]) { const { cv, ctx } = canvasFor(H); drawGT(ctx, o); put(scene, key, cv); }
  }));
  // voiture de sécurité : blanche, damier jaune et noir sur les flancs, rampe lumineuse orange sur le toit
  const { cv, ctx } = canvasFor(H);
  drawGT(ctx, { paint: 0xf4f5f7, mirror: 0xffd23f, wing: 0xffd23f, hood: 'Sécurité', hoodColor: '#17181b', wingText: '', num: '', roofLivery: false, livery(c) {
    both((sd) => { for (let y = 0; y < 47; y += 1.6) { c.fillStyle = Math.floor(y / 1.6) % 2 ? '#17181b' : '#ffd23f'; c.fillRect(sd > 0 ? 7.8 : -9.8, y, 2, 1.6); } });
  } });
  ctx.fillStyle = '#17181b'; rrect(ctx, -5.2, 22.6, 10.4, 2.4, 0.8); ctx.fill();
  both((sd) => { ctx.fillStyle = '#ff9f0a'; rrect(ctx, sd > 0 ? 0.5 : -4.7, 23, 4.2, 1.6, 0.6); ctx.fill(); });
  put(scene, 'carSC', cv);
}
