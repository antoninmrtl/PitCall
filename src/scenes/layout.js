// Découpe l'écran : circuit (barre du haut posée dessus), bande du classement, panneau de commandes.
// Portrait : tout empilé ; paysage (16:9) : circuit à gauche, panneau à droite.
// Calcul en px CSS puis converti en px réels (u = densité de l'écran).
import { DPR } from '../platform/screen.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function computeLayout(w, h) {
  const u = DPR, cw = w / u, ch = h / u, m = cw < 360 ? 8 : 12, gap = 8, stripH = 30;
  const R = (x, y, rw, rh) => ({ x: x * u, y: y * u, w: rw * u, h: rh * u });
  const portrait = cw / ch < 0.95;
  let track, strip, panel;
  if (portrait) {
    const panelH = clamp(ch * 0.29, 226, 252); // cartes compactes : la piste garde le plus de place
    const trackH = ch - 2 * m - 2 * gap - stripH - panelH;
    track = R(m, m, cw - 2 * m, trackH);
    strip = R(m, m + trackH + gap, cw - 2 * m, stripH);
    panel = R(m, m + trackH + 2 * gap + stripH, cw - 2 * m, panelH);
  } else {
    const panelW = clamp(cw * 0.36, 300, 420), tw = cw - panelW - 3 * m;
    track = R(m, m, tw, ch - 2 * m);
    strip = R(2 * m + tw, m, panelW, stripH);
    panel = R(2 * m + tw, m + stripH + gap, panelW, ch - 2 * m - stripH - gap);
  }
  const top = { x: track.x + 8 * u, y: track.y + 8 * u, w: track.w - 16 * u, h: 36 * u };
  return { u, w, h, cw, ch, m: m * u, portrait, top, track, strip, panel };
}

/** Place le circuit (coordonnées 0..1) dans son cadre en gardant les proportions (place libre en haut pour la barre). */
export function fitTrack(box, bounds, u) {
  const pad = 27 * u, padTop = 56 * u;
  const s = Math.min((box.w - 2 * pad) / bounds.w, (box.h - pad - padTop) / bounds.h);
  const ox = box.x + (box.w - bounds.w * s) / 2 - bounds.x0 * s;
  const oy = box.y + padTop + (box.h - pad - padTop - bounds.h * s) / 2 - bounds.y0 * s;
  const width = Math.max(17 * u, Math.min(40 * u, s * 0.095)); // largeur de la piste
  return { s, ox, oy, width, map: (x, y) => ({ x: ox + x * s, y: oy + y * s }) };
}
