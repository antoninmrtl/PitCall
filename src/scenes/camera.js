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
  { id: 'leader', name: 'Tête de course' },
  { id: 'fight', name: 'Bagarre' },
  { id: 'trackside', name: 'Bord de piste' },
  { id: 'heli', name: 'Hélico' },
  { id: 'cinema', name: 'Réalisateur' },
];
const SHOTS = ['fight', 'heli', 'chaseAny', 'trackside', 'leader'];
const GRASS = 0x86c463;

export class CamDirector {
  constructor(scene, mode) {
    const L = scene.L, box = L.track;
    this.scene = scene; this.mode = mode;
    this.cam = scene.cameras.main.setViewport(box.x, box.y, box.w, box.h).setBackgroundColor(0x34502a); // herbe du visuel « fin de journée »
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
    let tx = box.x + box.w / 2, ty = box.y + box.h / 2, tz = 1, trot = 0, key = null; // key = voiture qui doit rester à l'image
    const follow = (c) => { const sp = view.sprites[c.id]; tx = sp.x; ty = sp.y; return sp; };
    const ranked = standings(r), live = ranked.filter((c) => !c.out && !c.finished);
    // Réalisateur : change de plan toutes les 5 s, comme une vraie retransmission
    let mode = this.mode;
    if (mode === 'cinema') {
      if (!this.shot || r.t > this.shotUntil || r.t < this.shotUntil - 6) {
        const pool = SHOTS.filter((s) => s !== this.shot);
        this.shot = pool[Math.floor(Math.random() * pool.length)]; this.shotUntil = r.t + 5;
        this.shotCar = (live[Math.floor(Math.random() * live.length)] || ranked[0]).id; this.spot = null;
      }
      mode = this.shot;
    }
    if (this.focusId != null) { follow(r.cars[this.focusId]); tz = 5.2; } // stand : caméra collée à la voiture et à l'équipe
    else if (mode === 'tv') { const p = this.tvPoint(view, r, anyCar); tx = p.x; ty = p.y; tz = 4.2; key = view.sprites[this.tvTarget?.[0] ?? ranked[0].id]; }
    else if (mode === 'fight') { const p = this.tvPoint(view, r, true); tx = p.x; ty = p.y; tz = 3.3; key = view.sprites[this.tvTarget?.[0] ?? ranked[0].id]; }
    else if (mode === 'A' || mode === 'B') { follow(mine[mode === 'A' ? 0 : 1]); tz = 4.4; }
    else if (mode === 'chase') { const sp = follow(mine[0]); tz = 4.4; trot = -(sp.angle + Math.PI / 2); }
    else if (mode === 'chaseAny') { const sp = follow(r.cars[this.shotCar ?? 0]); tz = 4.2; trot = -(sp.angle + Math.PI / 2); }
    else if (mode === 'leader') { follow(live[0] || ranked[0]); tz = 4.2; }
    else if (mode === 'heli') { // au-dessus du peloton, tourne lentement
      const pack = (live.length ? live : ranked).slice(0, 4).map((c) => view.sprites[c.id]);
      tx = pack.reduce((a, p) => a + p.x, 0) / pack.length; ty = pack.reduce((a, p) => a + p.y, 0) / pack.length;
      tz = 1.55; trot = 0.45 * Math.sin(r.t * 0.11);
    } else if (mode === 'trackside') { // caméra fixe au bord de la piste : elle pivote vers les voitures, puis saute plus loin
      const c = this.mode === 'cinema' ? r.cars[this.shotCar ?? 0] : (live.find((x) => x.team === PLAYER) || mine[0]);
      const sp = view.sprites[c.id];
      if (!this.spot || this.spotCar !== c.id || Math.hypot(sp.x - this.spot.x, sp.y - this.spot.y) > view.ppm * 55 && this.spotPassed) { this.spot = view.carPos(c, -60); this.spotCar = c.id; this.spotPassed = false; }
      if (Math.hypot(sp.x - this.spot.x, sp.y - this.spot.y) < view.ppm * 12) this.spotPassed = true;
      tx = this.spot.x + (sp.x - this.spot.x) * 0.45; ty = this.spot.y + (sp.y - this.spot.y) * 0.45; tz = 3.2; key = sp;
    }
    if (key) { // jamais un plan d'herbe vide : la voiture suivie reste dans le cadre (marge de 30 %)
      const hw = (box.w / (2 * tz)) * 0.7, hh = (box.h / (2 * tz)) * 0.7;
      tx = Math.max(key.x - hw, Math.min(key.x + hw, tx)); ty = Math.max(key.y - hh, Math.min(key.y + hh, ty));
    }
    const k = Math.min(1, dt * 4);
    this.zoom += (tz - this.zoom) * k;
    this.cx += (tx - this.cx) * Math.min(1, dt * 6); this.cy += (ty - this.cy) * Math.min(1, dt * 6);
    let d = trot - this.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); // tourne par le plus court chemin
    this.rot += d * Math.min(1, dt * 3);
    if (!['chase', 'chaseAny', 'heli'].includes(mode)) { this.rot *= 1 - Math.min(1, dt * 5); }
    this.punch *= Math.exp(-dt * 8);
    const z = this.zoom * (1 + this.punch);
    let cx = this.cx, cy = this.cy;
    if (Math.abs(this.rot) < 0.01 && this.focusId == null) { // sans rotation : on reste dans la pelouse (sauf au stand : voiture au centre)
      const hw = box.w / (2 * z), hh = box.h / (2 * z);
      cx = Math.max(box.x + hw, Math.min(box.x + box.w - hw, cx)); cy = Math.max(box.y + hh, Math.min(box.y + box.h - hh, cy));
    }
    this.cam.setZoom(z).setRotation(this.rot).centerOn(cx + shake.x, cy + shake.y);
  }
}
