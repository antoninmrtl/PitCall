// Interface dédiée du stand : remplace les deux cartes de voiture pendant qu'on prépare un arrêt
// ou qu'une voiture est dans la voie des stands. Choix de la gomme, demande / annulation, progression.
import { TIRES } from '../core/config.js';
import { PLAYER, requestPit, setPitCompound, toPitEntry, running, pitPossible } from '../core/race.js';
import { TEAMS, UI } from './art.js';
import { text, card, fr, slant, slantStroke } from './ui.js';
import { tireChip } from './blocks.js';
import { Layer } from './ui.js';
const UI_INK = 0x1d2230;

const PIT = 0x5e5ce6, KEYS = ['soft', 'medium', 'hard'];

export class PitPanel {
  constructor(scene, slot, auto = false) {
    const u = scene.L.u, r = scene.race;
    // auto (la voiture rentre d'elle-même) : le panneau ne couvre que sa carte, l'autre reste jouable
    const A = auto ? scene.hud.cards[slot] : scene.hud.cardArea;
    const compact = (this.compact = auto);
    this.scene = scene; this.slot = slot; this.auto = auto; this.layer = new Layer();
    this.car = r.cars.find((c) => c.team === PLAYER && c.slot === slot);
    const c = this.car;
    const keys = !r.rain?.said ? KEYS : compact ? ['medium', 'hard', 'wet'] : [...KEYS, 'wet']; // pneus Pluie dès l'annonce (petite carte : sans la Tendre)
    this.sel = c.pit?.compound || c.pitReq || (r.rain?.said && c.tire !== 'wet' ? 'wet' : c.tire === 'soft' ? 'medium' : 'soft');
    const add = (o) => this.layer.add(o), pad = 12 * u;
    const bg = add(scene.add.graphics().setDepth(14));
    card(bg, A.x, A.y, A.w, A.h, u, 14);
    bg.fillStyle(PIT, 1).fillRoundedRect(A.x, A.y, A.w, 5 * u, { tl: 14 * u, tr: 14 * u, bl: 0, br: 0 });
    add(scene.add.zone(A.x + A.w / 2, A.y + A.h / 2, A.w, A.h).setInteractive().setDepth(14)); // bloque les cartes dessous
    bg.fillStyle(TEAMS[PLAYER].color, 1).fillCircle(A.x + pad + 13 * u, A.y + pad + 16 * u, 13 * u);
    add(text(scene, A.x + pad + 13 * u, A.y + pad + 16 * u, slot ? 'B' : 'A', 16, '#fff', [0.5, 0.5]).setDepth(15));
    add(text(scene, A.x + pad + 34 * u, A.y + pad + 16 * u, 'Stand', compact ? 17 : 20, UI.inkCss, [0, 0.5]).setDepth(15));
    // fermer
    const cx = A.x + A.w - pad - 14 * u, cy = A.y + pad + 16 * u;
    bg.fillStyle(0x767680, 0.12).fillCircle(cx, cy, 14 * u);
    bg.lineStyle(2.2 * u, 0x8e8e93, 1).lineBetween(cx - 5 * u, cy - 5 * u, cx + 5 * u, cy + 5 * u).lineBetween(cx - 5 * u, cy + 5 * u, cx + 5 * u, cy - 5 * u);
    add(scene.add.zone(cx, cy, 44 * u, 44 * u).setInteractive().setDepth(16)).on('pointerdown', () => scene.closePit());
    // état actuel
    this.stateT = add(text(scene, A.x + pad + 20 * u, A.y + pad + 46 * u, '', 13, UI.softCss, [0, 0.5]).setDepth(15));
    this.stateY = A.y + pad + 46 * u;
    // trois gommes
    const gapT = compact ? 4 * u : 6 * u, tw = (A.w - 2 * pad - (keys.length - 1) * gapT) / keys.length, ty = A.y + pad + 62 * u;
    const th = Math.max(34 * u, Math.min(62 * u, A.h - (ty - A.y) - 44 * u - 2 * pad - 6 * u)); // jamais sous le bouton principal
    this.tiles = keys.map((key, i) => {
      const t = TIRES[key], x = A.x + pad + i * (tw + gapT);
      const nm = add(text(scene, x + tw / 2, ty + th * (compact ? 0.68 : 0.56), t.name, compact ? 12 : 14, UI.inkCss, [0.5, 0.5]).setDepth(16));
      if (nm.width > tw - 4 * u) nm.setText(t.name.slice(0, 3) + '.');
      if (!compact && th >= 52 * u) { // sous-texte seulement s'il a la place
        const sub = add(text(scene, x + tw / 2, ty + th * 0.82, `${t.grip > 0 ? '+' : ''}${fr(t.grip * 100, 1)} % · tient ${t.life} s`, 11, UI.softCss, [0.5, 0.5]).setDepth(16));
        if (sub.width > tw - 6 * u) sub.setText(`${t.grip > 0 ? '+' : ''}${fr(t.grip * 100, 1)} % · ${t.life} s`);
      }
      add(scene.add.zone(x + tw / 2, ty + th / 2, tw, th).setInteractive().setDepth(17)).on('pointerdown', () => this.pick(key));
      return { key, x, y: ty, w: tw, h: th };
    });
    // bouton principal
    this.btn = { x: A.x + pad, y: A.y + A.h - pad - 44 * u, w: A.w - 2 * pad, h: 44 * u };
    this.btnT = add(text(scene, this.btn.x + this.btn.w / 2, this.btn.y + 22 * u, '', 16, '#fff', [0.5, 0.5]).setDepth(17));
    add(scene.add.zone(this.btn.x + this.btn.w / 2, this.btn.y + 22 * u, this.btn.w, 44 * u).setInteractive().setDepth(17)).on('pointerdown', () => this.action());
    this.g = add(scene.add.graphics().setDepth(15));
  }

  pick(key) {
    const r = this.scene.race, c = this.car;
    this.sel = key;
    if (c.pit) setPitCompound(r, c.id, key);
    else if (c.pitReq) requestPit(r, c.id, key);
    this.scene.sfxTick?.();
  }

  action() {
    const r = this.scene.race, c = this.car;
    if (!running(c) || c.pit) return;
    if (c.pitReq) { requestPit(r, c.id, null); this.scene.onPitCancel?.(c); }
    else if (requestPit(r, c.id, this.sel)) this.scene.onPitRequest?.(c);
    else this.scene.onPitCancel?.(c); // refusé (trop tard) : son de refus
  }

  update(time) {
    const s = this.scene, r = s.race, c = this.car, u = s.L.u, g = this.g, cfg = r.cfg;
    g.clear();
    tireChip(g, this.stateT.x - 11 * u, this.stateY, 7 * u, c.tire);
    this.stateT.setText(c.wing && !c.pit ? (this.compact ? 'Aileron cassé' : `Aileron cassé · gomme ${Math.round(c.tread * 100)} %`) : this.compact ? `Gomme ${Math.round(c.tread * 100)} %` : `${TIRES[c.tire].name} · gomme ${Math.round(c.tread * 100)} % · moteur ${Math.round(c.heat * 100)} %`);
    for (const t of this.tiles) {
      const on = t.key === (c.pit?.compound || this.sel);
      slant(g.fillStyle(on ? PIT : UI.muted, on ? 0.12 : 1), t.x, t.y, t.w, t.h, 8 * u);
      if (on) slantStroke(g.lineStyle(2 * u, PIT, 1), t.x, t.y, t.w, t.h, 8 * u);
      tireChip(g, t.x + t.w / 2, t.y + t.h * (this.compact ? 0.32 : 0.26), Math.min(11 * u, t.h * 0.18), t.key);
    }
    const B = this.btn, rad = 12 * u;
    let label, fill = PIT, prog = -1;
    if (!running(c)) { label = c.out ? 'Voiture arrêtée' : 'Course finie'; fill = 0x5a5e66; }
    else if (c.pit) {
      if (c.pit.phase === 'stop') { prog = 1 - (c.pit.until - r.t) / (cfg.STOP_TIME + (c.pit.wing ? cfg.WING_FIX : 0)); label = `${c.pit.wing ? (this.compact ? 'Aileron' : 'Pneus et aileron') : this.compact ? 'Pneus' : 'Changement des pneus'} ${fr(Math.max(0, c.pit.until - r.t))} s`; }
      else label = c.pit.phase === 'in' ? 'Voie des stands' : this.compact ? 'Sortie !' : 'Sortie des stands !';
    } else if (c.pitReq) { label = `Annuler · ${this.compact ? '' : 'entrée dans '}${Math.round(toPitEntry(r, c))} m`; fill = UI.red; }
    else if (!pitPossible(r, c)) { label = 'Trop tard : dernier tour'; fill = 0x5a5e66; }
    else { // temps perdu estimé : voie des stands plus lente + arrêt
      const d = cfg.PIT_IN + cfg.PIT_OUT, lost = d / (c.base * cfg.PIT_SPEED) - d / c.base + cfg.STOP_TIME + (c.wing ? cfg.WING_FIX : 0) + 0.6;
      label = this.compact ? `Stand : ${TIRES[this.sel].name}` : `Stand : ${TIRES[this.sel].name} · env. ${fr(lost)} s perdues`;
    }
    slant(g.fillStyle(UI_INK, 0.3), B.x, B.y + 3 * u, B.w, B.h, 10 * u);
    slant(g.fillStyle(fill, prog >= 0 ? 0.25 : 1), B.x, B.y, B.w, B.h, 10 * u);
    if (prog >= 0) slant(g.fillStyle(fill, 1), B.x, B.y, Math.max(2 * rad, B.w * prog), B.h, 10 * u);
    this.btnT.setText(label);
  }

  destroy() { this.layer.destroy(); }
}
