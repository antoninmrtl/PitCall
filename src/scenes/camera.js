// Caméras du circuit. La caméra principale filme seulement le circuit (dans son cadre) ;
// une 2e caméra, par-dessus, filme l'interface. Styles : vue d'ensemble, TV (la bagarre la plus proche
// de tes voitures), suivi A, suivi B, poursuite (derrière A, la piste tourne autour d'elle).
import { PLAYER, standings } from '../core/race.js';

export const CAMS = [
  { id: 'tv', name: 'Caméra TV' },
  { id: 'large', name: "Vue d'ensemble" },
  { id: 'A', name: 'Suivi A' },
  { id: 'B', name: 'Suivi B' },
  { id: 'chase', name: 'Poursuite' },
];
const GRASS = 0x86c463;

export class CamDirector {
  constructor(scene, mode) {
    const L = scene.L, box = L.track;
    this.scene = scene; this.mode = mode;
    this.cam = scene.cameras.main.setViewport(box.x, box.y, box.w, box.h).setBackgroundColor(GRASS);
    this.cx = box.x + box.w / 2; this.cy = box.y + box.h / 2; this.zoom = 1; this.rot = 0; this.punch = 0;
    this.tvTarget = null; this.tvUntil = 0;
  }

  next() { const i = CAMS.findIndex((c) => c.id === this.mode); this.mode = CAMS[(i + 1) % CAMS.length].id; return CAMS.find((c) => c.id === this.mode); }

  /** Point à filmer pour le mode TV : la voiture (du joueur, ou n'importe laquelle à l'accueil) la plus proche d'une autre. */
  tvPoint(view, r, anyCar) {
    const ranked = standings(r), now = r.t;
    if (!this.tvTarget || now > this.tvUntil) {
      let best = null, bestGap = Infinity;
      ranked.forEach((c, i) => {
        if (c.finished || (!anyCar && c.team !== PLAYER)) return;
        const ahead = ranked[i - 1], behind = ranked[i + 1];
        const ga = ahead && !ahead.finished ? ahead.s - c.s : Infinity, gb = behind && !behind.finished ? c.s - behind.s : Infinity;
        const g = Math.min(ga, gb);
        if (g < bestGap) { bestGap = g; best = [c, ga <= gb ? ahead : behind]; }
      });
      if (best) { this.tvTarget = best.map((c) => c?.id); this.tvUntil = now + 3; }
    }
    const pts = (this.tvTarget || [ranked[0].id]).filter((id) => id !== undefined).map((id) => view.sprites[id]);
    return { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
  }

  update(dt, view, r, shake, anyCar) {
    const L = this.scene.L, box = L.track, mine = r.cars.filter((c) => c.team === PLAYER);
    let tx = box.x + box.w / 2, ty = box.y + box.h / 2, tz = 1, trot = 0;
    const follow = (c) => { const sp = view.sprites[c.id]; tx = sp.x; ty = sp.y; return sp; };
    if (this.focusId != null) { follow(r.cars[this.focusId]); tz = 2.6; } // stand : on filme la voiture
    else if (this.mode === 'tv') { const p = this.tvPoint(view, r, anyCar); tx = p.x; ty = p.y; tz = 2; }
    else if (this.mode === 'A' || this.mode === 'B') { follow(mine[this.mode === 'A' ? 0 : 1]); tz = 2.3; }
    else if (this.mode === 'chase') { const sp = follow(mine[0]); tz = 2.8; trot = -(sp.angle + Math.PI / 2); }
    const k = Math.min(1, dt * 4);
    this.zoom += (tz - this.zoom) * k;
    this.cx += (tx - this.cx) * Math.min(1, dt * 6); this.cy += (ty - this.cy) * Math.min(1, dt * 6);
    let d = trot - this.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); // tourne par le plus court chemin
    this.rot += d * Math.min(1, dt * 3);
    if (this.mode !== 'chase') { this.rot *= 1 - Math.min(1, dt * 5); }
    this.punch *= Math.exp(-dt * 8);
    const z = this.zoom * (1 + this.punch);
    let cx = this.cx, cy = this.cy;
    if (Math.abs(this.rot) < 0.01) { // sans rotation : on reste dans la pelouse
      const hw = box.w / (2 * z), hh = box.h / (2 * z);
      cx = Math.max(box.x + hw, Math.min(box.x + box.w - hw, cx)); cy = Math.max(box.y + hh, Math.min(box.y + box.h - hh, cy));
    }
    this.cam.setZoom(z).setRotation(this.rot).centerOn(cx + shake.x, cy + shake.y);
  }
}
