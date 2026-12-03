// Tableau de bord de la course : barre du haut, classement en pastilles, énergie partagée,
// une carte par voiture avec ses deux ordres (Attaque, Défense) et un conseil qui dit quoi faire.
import { PLAYER, standings } from '../core/race.js';
import { TEAMS, UI } from './art.js';
import { text, card, iconButton, ICONS, fr, place } from './ui.js';
import { isMuted, setMuted } from '../platform/audio.js';

const ATK = TEAMS[PLAYER].color, DEF = 0x2ba3c4;
const ATK_CSS = '#d95a00', DEF_CSS = '#1d8aa8';

/** Ce que vit une voiture du joueur en ce moment, et l'ordre conseillé. */
export function carHint(r, c, ranked = standings(r)) {
  const cfg = r.cfg, i = ranked.indexOf(c), ahead = ranked[i - 1], behind = ranked[i + 1];
  if (c.finished) return { text: `Arrivée : ${place(c.finished)}`, color: UI.inkCss };
  if (r.t < c.attackUntil) return { text: `Attaque ${fr(c.attackUntil - r.t)} s`, color: ATK_CSS };
  if (r.t < c.defendUntil) return { text: `Défense ${fr(c.defendUntil - r.t)} s`, color: DEF_CSS };
  if (behind && !behind.finished && behind.team !== PLAYER && r.t < behind.attackUntil && c.s - behind.s < cfg.MIN_GAP + 6)
    return { text: `${TEAMS[behind.team].name} t'attaque !`, color: UI.redCss, suggest: 'defend' };
  if (ahead && !ahead.finished && ahead.s - c.s < cfg.MIN_GAP + 6) {
    if (ahead.team === PLAYER) return { text: `Derrière ${ahead.slot ? 'B' : 'A'}`, color: UI.softCss };
    const name = TEAMS[ahead.team].name;
    if (r.t < ahead.defendUntil) return { text: `${name} se défend`, color: UI.softCss };
    if (r.energy[ahead.team] < cfg.DEFEND_COST) return { text: `${name} à sec : fonce`, color: UI.greenCss, suggest: 'attack' };
    return { text: `Au contact d'${name}`.replace("d'Prune", 'de Prune'), color: UI.greenCss, suggest: 'attack' };
  }
  if (!ahead) return { text: 'En tête', color: UI.inkCss };
  const gap = (ahead.s - c.s) / Math.max(5, c.v || 30);
  return { text: `${TEAMS[ahead.team].name} à ${fr(gap)} s`, color: UI.softCss };
}

export class RaceHud {
  constructor(scene, layer) {
    const L = scene.L, u = L.u, P = L.panel, add = (o) => layer.add(o);
    this.scene = scene; this.layer = layer;
    this.shakeUntil = 0;
    // barre du haut : pastille d'infos + pause + son
    this.topG = add(scene.add.graphics().setDepth(29));
    this.topT = add(text(scene, L.top.x + 12 * u, L.top.y + 18 * u, '', 14, UI.inkCss, [0, 0.5]).setDepth(30));
    const by = L.top.y + 18 * u, bx = L.top.x + L.top.w - 18 * u;
    iconButton(scene, layer, bx, by, 17 * u, ICONS.pause, () => scene.pause());
    iconButton(scene, layer, bx - 88 * u, by, 17 * u, ICONS.camera, () => scene.nextCamera());
    const snd = iconButton(scene, layer, bx - 44 * u, by, 17 * u, ICONS.sound(isMuted), () => { setMuted(!isMuted()); snd.redraw(); });
    // classement
    this.stripG = add(scene.add.graphics().setDepth(10));
    this.chips = [0, 1, 2, 3, 4, 5].map(() => ({ x: null, t: add(text(scene, 0, 0, '', 14, '#fff', [0.5, 0.5]).setDepth(11)) }));
    // panneau
    this.static = add(scene.add.graphics().setDepth(9));
    this.dyn = add(scene.add.graphics().setDepth(10));
    const eh = 50 * u;
    this.E = { x: P.x, y: P.y, w: P.w, h: eh };
    card(this.static, P.x, P.y, P.w, eh, u);
    this.eLabel = add(text(scene, P.x + 12 * u, P.y + 9 * u, 'Énergie', 13, UI.softCss).setDepth(11));
    this.eVal = add(text(scene, P.x + 12 * u + this.eLabel.width + 20 * u, P.y + 6 * u, '', 16, UI.inkCss).setDepth(11));
    this.rivalT = [1, 2].map((t) => add(text(scene, 0, P.y + 9 * u, '', 13, TEAMS[t].css, [1, 0]).setDepth(11)));
    // cartes A et B côte à côte
    const gap = 10 * u, cw = (P.w - gap) / 2, cy = P.y + eh + gap, chh = P.h - eh - gap;
    this.cards = [0, 1].map((slot) => {
      const x = P.x + slot * (cw + gap), pad = 10 * u, bw = cw - 2 * pad, bh = 44 * u;
      card(this.static, x, cy, cw, chh, u);
      this.static.fillStyle(ATK, 1).fillCircle(x + pad + 15 * u, cy + pad + 16 * u, 15 * u);
      add(text(scene, x + pad + 15 * u, cy + pad + 16 * u, slot ? 'B' : 'A', 18, '#fff', [0.5, 0.5]).setDepth(11));
      const cardO = {
        x, y: cy, w: cw, h: chh,
        name: add(text(scene, x + pad + 36 * u, cy + pad + 16 * u, 'Voiture', 13, UI.softCss, [0, 0.5]).setDepth(11)),
        place: add(text(scene, x + cw - pad, cy + pad + 16 * u, '', 26, UI.inkCss, [1, 0.5]).setDepth(11)),
        hint: add(text(scene, x + pad, cy + pad + 40 * u, '', 13, UI.softCss).setDepth(11)),
        btns: [['attack', 'Attaque', ATK, scene.cfg.ATTACK_COST], ['defend', 'Défense', DEF, scene.cfg.DEFEND_COST]].map(([kind, label, color, cost], k) => {
          const b = { kind, color, cost, x: x + pad, y: cy + chh - pad - bh - (1 - k) * (bh + 8 * u), w: bw, h: bh };
          b.label = add(text(scene, b.x + 12 * u, b.y + bh / 2, label, 16, '#fff', [0, 0.5]).setDepth(12));
          b.costT = add(text(scene, b.x + bw - 10 * u, b.y + bh / 2, String(cost), 15, '#fff', [1, 0.5]).setDepth(12));
          add(scene.add.zone(b.x + bw / 2, b.y + bh / 2, bw, bh).setInteractive().setDepth(13))
            .on('pointerdown', () => { b.pressedAt = scene.time.now; scene.playerOrder(slot, kind); });
          return b;
        }),
      };
      return cardO;
    });
  }

  /** Nom de la caméra affiché un instant dans la barre du haut. */
  flashCamera(name) { this.camName = name; this.camUntil = this.scene.time.now + 1400; }

  /** L'énergie a manqué : la barre tremble. */
  denyEnergy() { this.shakeUntil = this.scene.time.now + 300; }

  update(time) {
    const s = this.scene, r = s.race, L = s.L, u = L.u, cfg = r.cfg, g = this.dyn;
    const ranked = standings(r), mine = r.cars.filter((c) => c.team === PLAYER);
    g.clear();
    // barre du haut
    const lap = Math.min(cfg.LAPS, Math.max(1, Math.floor(Math.max(0, ...mine.map((c) => c.s)) / cfg.LAP) + 1));
    this.topT.setText(time < (this.camUntil || 0) ? this.camName : `Course ${s.season.raceIndex + (s.phase === "done" || s.mode !== "race" ? 0 : 1)}/${cfg.RACES}   Tour ${lap}/${cfg.LAPS}`);
    this.topG.clear().fillStyle(0xffffff, 0.92).fillRoundedRect(L.top.x, L.top.y + 1 * u, this.topT.width + 24 * u, 34 * u, 17 * u);
    // classement en pastilles (glissent quand l'ordre change)
    const S = L.strip, gap = 4 * u, w = (S.w - 5 * gap) / 6;
    this.stripG.clear();
    ranked.forEach((c, i) => {
      const chip = this.chips[c.id], tx = S.x + i * (w + gap);
      chip.x = chip.x === null ? tx : chip.x + (tx - chip.x) * Math.min(1, 0.2);
      const mineCar = c.team === PLAYER;
      this.stripG.fillStyle(TEAMS[c.team].color, mineCar ? 1 : 0.85).fillRoundedRect(chip.x, S.y, w, S.h, 9 * u);
      if (mineCar) this.stripG.lineStyle(2 * u, TEAMS[PLAYER].dark, 1).strokeRoundedRect(chip.x + u, S.y + u, w - 2 * u, S.h - 2 * u, 8 * u);
      chip.t.setText(mineCar ? `${i + 1}  ${c.slot ? 'B' : 'A'}` : `${i + 1}`).setPosition(chip.x + w / 2, S.y + S.h / 2);
    });
    // énergie
    const E = this.E, e = r.energy[PLAYER], max = r.energyMax[PLAYER];
    const shake = time < this.shakeUntil ? Math.sin(time / 18) * 4 * u : 0;
    const bx = E.x + 12 * u + shake, by = E.y + 30 * u, bw = E.w - 24 * u, bh = 11 * u;
    g.fillStyle(0xe5e5ea, 1).fillRoundedRect(bx, by, bw, bh, bh / 2);
    const fw = Math.max(bh, (bw * e) / max);
    g.fillStyle(e < cfg.DEFEND_COST ? 0xff9500 : UI.green, 1).fillRoundedRect(bx, by, fw, bh, bh / 2);
    for (let k = cfg.DEFEND_COST; k < max; k += cfg.DEFEND_COST) g.fillStyle(0xffffff, 1).fillRect(bx + (bw * k) / max - u, by, 2 * u, bh);
    this.eVal.setText(String(Math.floor(e)));
    let rx = E.x + E.w - 12 * u;
    for (let t = 2; t >= 1; t--) { const tt = this.rivalT[t - 1]; tt.setText(`${TEAMS[t].name} ${Math.floor(r.energy[t])}`).setX(rx); rx -= tt.width + 10 * u; }
    // cartes
    for (const c of mine) {
      const C = this.cards[c.slot], h = carHint(r, c, ranked);
      C.place.setText(c.finished ? place(c.finished) : place(ranked.indexOf(c) + 1));
      C.hint.setText(h.text).setColor(h.color);
      for (const b of C.btns) {
        const until = b.kind === 'attack' ? c.attackUntil : c.defendUntil, dur = b.kind === 'attack' ? cfg.ATTACK_TIME : cfg.DEFEND_TIME;
        const active = r.t < until && !c.finished;
        const ok = !c.finished && !r.over && r.t >= c.readyAt && e >= b.cost && r.t >= 0 && s.phase === 'race';
        const rad = 12 * u, pressed = time - (b.pressedAt || -1e9) < 120;
        if (active) {
          g.fillStyle(b.color, 0.25).fillRoundedRect(b.x, b.y, b.w, b.h, rad);
          g.fillStyle(b.color, 1).fillRoundedRect(b.x, b.y, Math.max(2 * rad, (b.w * (until - r.t)) / dur), b.h, rad);
        } else g.fillStyle(ok ? b.color : 0xe5e5ea, 1).fillRoundedRect(b.x, b.y, b.w, b.h, rad);
        if (pressed) g.fillStyle(0x000000, 0.15).fillRoundedRect(b.x, b.y, b.w, b.h, rad);
        if (ok && h.suggest === b.kind) { // le conseil pulse autour du bon bouton
          const k = 0.5 + 0.5 * Math.sin(time / 110);
          g.lineStyle((2 + 2 * k) * u, b.color, 0.35 + 0.5 * k).strokeRoundedRect(b.x - 3 * u, b.y - 3 * u, b.w + 6 * u, b.h + 6 * u, rad + 3 * u);
        }
        const col = ok || active ? '#ffffff' : UI.softCss;
        b.label.setColor(col); b.costT.setColor(col);
        ICONS.bolt(g, b.costT.x - b.costT.width - 7 * u, b.y + b.h / 2, 13 * u, ok || active ? 0xffffff : UI.soft, 0.9);
      }
    }
  }
}
