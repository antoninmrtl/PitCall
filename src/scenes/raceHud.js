// Tableau de bord de la course : barre du haut, classement en pastilles, énergie partagée,
// une carte par voiture (place, pneus, moteur, conseil) avec quatre ordres : Attaque, Défense, Éco, Stand.
import { PLAYER, standings, running, ORDER_COST } from '../core/race.js';
import { TIRES } from '../core/config.js';
import { TEAMS, UI } from './art.js';
import { G } from '../game/state.js';
import { text, card, iconButton, ICONS, fr, place, slant, slantStroke, italic } from './ui.js';
import { tireChip } from './blocks.js';
import { TimingTower } from './timingTower.js';
import { MiniMap, PitCard } from './hudExtras.js';
import { isMuted, setMuted } from '../platform/audio.js';

const ATK = TEAMS[PLAYER].color, DEF = 0x2ba3c4, ECO = 0x34a853, PIT = 0x5e5ce6;
// setColor redessine le texte à chaque appel : on ne l'appelle que si la couleur change
const setCol = (t, c) => { if (t._col !== c) { t._col = c; t.setColor(c); } };
const ATK_CSS = '#d95a00', DEF_CSS = '#1d8aa8';

/** Ce que vit une voiture du joueur en ce moment, et l'ordre conseillé. */
export function carHint(r, c, ranked = standings(r)) {
  const cfg = r.cfg, i = ranked.indexOf(c), ahead = ranked[i - 1], behind = ranked[i + 1];
  if (c.out) return { text: c.crashed ? 'Accident' : 'Casse moteur', color: UI.redCss };
  if (r.t < (c.spin || 0)) return { text: 'Tête-à-queue !', color: UI.redCss };
  if (c.finished) return { text: `Arrivée : ${place(c.finished)}`, color: UI.inkCss };
  if (c.puncture && !c.pit) return { text: c.pitReq ? 'Crevaison : au stand' : 'Crevaison !', color: UI.redCss };
  if (c.pit) return { text: c.pit.phase === 'stop' ? (c.pit.wing ? 'Pneus et aileron' : 'Arrêt au stand') : 'Voie des stands', color: '#5e5ce6' };
  if (c.wing) return { text: c.pitReq ? 'Aileron : au stand' : 'Aileron cassé : stand', color: UI.redCss, suggest: c.pitReq ? undefined : 'pit' };
  if (r.sc) return { text: 'Voiture de sécurité', color: '#b38600' };
  if (r.t < c.attackUntil) return { text: `Attaque ${fr(c.attackUntil - r.t)} s`, color: ATK_CSS };
  if (r.t < c.defendUntil) return { text: `Défense ${fr(c.defendUntil - r.t)} s`, color: DEF_CSS };
  if (c.heat >= cfg.HEAT_WARN) return { text: 'Moteur trop chaud !', color: UI.redCss, suggest: 'eco' };
  if (c.pitReq) return { text: 'Rentre au stand', color: '#5e5ce6' };
  if (c.temp > 0.9) return { text: 'Pneus en surchauffe', color: UI.redCss, suggest: 'eco' };
  if (c.temp < 0.35 && r.t > 3) return { text: 'Pneus froids', color: '#2e6bff' };
  if (c.tread < 0.15 && r.total - c.s > cfg.LAP * 0.3) return { text: 'Risque de crevaison', color: UI.redCss, suggest: 'pit' };
  if (c.tread < 0.45 && c.tread >= cfg.WORN && !c.pitReq && r.total - c.s > cfg.LAP * 1.3) return { text: 'Stand conseillé', color: '#b36b00', suggest: 'pit' };
  if (c.tread < cfg.WORN && r.total - c.s > cfg.LAP * 0.6) return { text: 'Pneus usés : stand', color: UI.redCss, suggest: 'pit' };
  if (r.t < c.ecoUntil) return { text: `Économie ${fr(c.ecoUntil - r.t)} s`, color: '#1f8a3c' };
  if (behind && running(behind) && !behind.pit && behind.team !== PLAYER && r.t < behind.attackUntil && c.s - behind.s < cfg.MIN_GAP + 6)
    return { text: `${TEAMS[behind.team].name} t'attaque !`, color: UI.redCss, suggest: 'defend' };
  if (ahead && running(ahead) && !ahead.pit && ahead.s - c.s < cfg.MIN_GAP + 6) {
    if (ahead.team === PLAYER) return { text: `Derrière ${ahead.slot ? 'B' : 'A'}`, color: UI.softCss };
    const name = TEAMS[ahead.team].name;
    if (r.t < ahead.defendUntil) return { text: `${name} se défend`, color: UI.softCss };
    if (r.energy[ahead.team] < cfg.DEFEND_COST) return { text: `${name} à sec : fonce`, color: UI.greenCss, suggest: 'attack' };
    return { text: name === 'Prune' ? 'Au contact de Prune' : `Au contact d'${name}`, color: UI.greenCss, suggest: 'attack' };
  }
  if (!ahead || !running(ahead)) return { text: 'En tête', color: UI.inkCss };
  const gap = (ahead.s - c.s) / Math.max(5, c.v || 30);
  const who = ahead.team === PLAYER ? `${ahead.slot ? 'B' : 'A'} devant` : TEAMS[ahead.team].name; // ta 2e voiture : A ou B, pas « Toi »
  return { text: `${who} à ${fr(gap)} s`, color: UI.softCss };
}

const KINDS = [
  ['attack', 'Attaque', ATK], ['defend', 'Défense', DEF],
  ['eco', 'Éco', ECO], ['pit', 'Stand', PIT],
];

export class RaceHud {
  constructor(scene, layer) {
    const L = scene.L, u = L.u, P = L.panel, add = (o) => layer.add(o);
    this.scene = scene; this.layer = layer; this.shakeUntil = 0; this.hideSlot = null;
    // barre du haut : pastille d'infos + caméra + son + pause
    this.topG = add(scene.add.graphics().setDepth(29));
    this.kickT = add(text(scene, L.top.x + 17 * u, L.top.y + 7 * u, '', 11, UI.accentCss).setDepth(30));
    this.topT = add(italic(text(scene, L.top.x + 15 * u, L.top.y + 30 * u, '', 19, '#ffffff', [0, 0.5])).setDepth(30));
    const by = L.top.y + 18 * u, bx = L.top.x + L.top.w - 18 * u;
    iconButton(scene, layer, bx, by, 17 * u, ICONS.pause, () => scene.pause());
    const snd = iconButton(scene, layer, bx - 42 * u, by, 17 * u, ICONS.sound(isMuted), () => { setMuted(!isMuted()); snd.redraw(); });
    iconButton(scene, layer, bx - 84 * u, by, 17 * u, ICONS.camera, () => scene.nextCamera());
    const fast = iconButton(scene, layer, bx - 126 * u, by, 17 * u, ICONS.fast(() => scene.speed > 1), () => { scene.toggleSpeed(); fast.redraw(); }); // vitesse x2
    this.topMaxW = L.top.w - 162 * u;
    // commentateur : une ligne en bas du circuit
    this.sayG = add(scene.add.graphics().setDepth(29));
    this.sayT = add(italic(text(scene, 0, 0, '', 14, '#ffffff', [0, 0.5])).setDepth(30));
    this.sayUntil = 0;
    this.offT = [0, 1].map((k) => add(text(scene, 0, 0, k ? 'B' : 'A', 11, '#ffffff', [0.5, 0.5]).setDepth(30).setVisible(false)));
    // classement
    this.stripG = add(scene.add.graphics().setDepth(10));
    this.chips = [0, 1, 2, 3, 4, 5].map(() => ({ x: null, t: add(italic(text(scene, 0, 0, '', 15, '#fff', [0.5, 0.5])).setDepth(11)) }));
    // énergie
    this.static = add(scene.add.graphics().setDepth(9));
    this.dyn = add(scene.add.graphics().setDepth(10));
    const eh = 50 * u;
    this.E = { x: P.x, y: P.y, w: P.w, h: eh };
    card(this.static, P.x, P.y, P.w, eh, u);
    this.eLabel = add(text(scene, P.x + 12 * u, P.y + 9 * u, 'Énergie', 13, UI.softCss).setDepth(11));
    this.eVal = add(text(scene, P.x + 12 * u + this.eLabel.width + 20 * u, P.y + 6 * u, '', 16, UI.inkCss).setDepth(11));
    this.rivalT = [1, 2].map((t) => add(text(scene, 0, P.y + 9 * u, '', 13, TEAMS[t].css, [1, 0]).setDepth(11)));
    // cartes A et B côte à côte
    const gap = 8 * u, cw = (P.w - gap) / 2, cy = P.y + eh + gap, chh = Math.min(P.h - eh - gap, 250 * u);
    this.cardArea = { x: P.x, y: cy, w: P.w, h: chh };
    const ty = cy + chh + gap; // place libre sous les cartes (16:9) : tableau des écarts
    this.mini = new MiniMap(scene, layer, scene.track);
    this.pitCard = new PitCard(scene, layer);
    this.tower = TimingTower.fit(scene, layer, { x: P.x, y: ty, w: P.w, h: P.y + P.h - ty });
    this.cardG = add(scene.add.graphics().setDepth(9));
    this.cards = [0, 1].map((slot) => {
      const x = P.x + slot * (cw + gap), pad = 9 * u, objs = [];
      const o = (obj) => { objs.push(obj); return add(obj); };
      card(this.cardG, x, cy, cw, chh, u);
      this.cardG.fillStyle(ATK, 1).fillCircle(x + pad + 13 * u, cy + pad + 14 * u, 13 * u);
      o(text(scene, x + pad + 13 * u, cy + pad + 14 * u, slot ? 'B' : 'A', 16, '#fff', [0.5, 0.5]).setDepth(11));
      const C = {
        x, y: cy, w: cw, h: chh, pad, objs,
        place: o(italic(text(scene, x + cw - pad, cy + pad + 14 * u, '', 26, UI.inkCss, [1, 0.5])).setDepth(11)),
        gaugeY: cy + pad + 38 * u, secX: x + pad + 32 * u, secY: cy + pad + 10 * u, secW: Math.max(0, cw - 2 * pad - 32 * u - 44 * u),
        hint: o(text(scene, x + pad, cy + pad + 50 * u, '', 13, UI.softCss).setDepth(11)),
        treadT: o(text(scene, 0, cy + pad + 38 * u, '', 11, UI.softCss, [1, 0.5]).setDepth(11)), // gomme restante en %
      };
      const bh = Math.min(60 * u, (chh - (pad + 72 * u) - pad - 6 * u) / 2), bw = (cw - 2 * pad - 6 * u) / 2;
      const by0 = cy + chh - pad - 2 * bh - 6 * u;
      C.btns = KINDS.map(([kind, label, color], k) => {
        const b = { kind, color, cost: ORDER_COST(scene.cfg, kind, { id: slot }), x: x + pad + (k % 2) * (bw + 6 * u), y: by0 + Math.floor(k / 2) * (bh + 6 * u), w: bw, h: bh };
        const two = b.cost > 0;
        b.label = o(italic(text(scene, b.x + bw / 2, b.y + bh / 2 - (two ? 7 * u : 0), label, 16, '#fff', [0.5, 0.5])).setDepth(12));
        b.costT = two ? o(text(scene, b.x + bw / 2 + 5 * u, b.y + bh / 2 + 10 * u, String(b.cost), 11, '#fff', [0.5, 0.5]).setDepth(12)) : null;
        o(scene.add.zone(b.x + bw / 2, b.y + bh / 2, bw, bh).setInteractive().setDepth(13))
          .on('pointerdown', () => { b.pressedAt = scene.time.now; kind === 'pit' ? scene.openPit(slot) : scene.playerOrder(slot, kind); });
        return b;
      });
      return C;
    });
  }

  /** Cache les cartes (panneau du stand ouvert) : toutes, ou seulement celle de `slot`. */
  setCardsVisible(on, slot = null) {
    this.hideSlot = on ? null : slot ?? 'all';
    this.cardG.setVisible(this.hideSlot !== 'all');
    this.cards.forEach((C, i) => { for (const o of C.objs) o.setVisible(this.hideSlot !== 'all' && this.hideSlot !== i); });
  }

  flashCamera(name, ms = 1400) { this.camName = name; this.camUntil = this.scene.game.loop.time + ms; } // même horloge que update(time)
  say(msg, mine) {
    const L = this.scene.L, u = L.u, max = L.track.w - 40 * u;
    this.sayT.setText(msg);
    while (this.sayT.width > max && msg.length > 8) { msg = msg.slice(0, -2); this.sayT.setText(msg + '…'); }
    this.sayMine = mine; this.sayUntil = this.scene.game.loop.time + 3200;
  }
  /** Une de tes voitures hors de l'image : petite flèche au bord du cadre, dans sa direction. */
  offscreenArrows(mine) {
    const s = this.scene, cam = s.cameras.main, u = s.L.u, T = s.L.track, g = this.sayG; let prev = null;
    for (const c of mine) {
      const t = this.offT[c.slot], sp = s.view?.sprites[c.id];
      if (!sp || c.out || c.finished || Math.abs(cam.rotation) > 0.01) { t.setVisible(false); continue; }
      const wv = cam.worldView, m = 6 * u / cam.zoom;
      if (sp.x > wv.x + m && sp.x < wv.right - m && sp.y > wv.y + m && sp.y < wv.bottom - m) { t.setVisible(false); continue; }
      const dx = (sp.x - cam.midPoint.x) * cam.zoom, dy = (sp.y - cam.midPoint.y) * cam.zoom;
      const hw = T.w / 2 - 22 * u, hh = T.h / 2 - 22 * u, k = Math.min(hw / Math.max(1e-3, Math.abs(dx)), hh / Math.max(1e-3, Math.abs(dy)));
      let x = T.x + T.w / 2 + dx * k, y = T.y + T.h / 2 + dy * k; const a = Math.atan2(dy, dx), R = 13 * u;
      if (prev && Math.hypot(prev.x - x, prev.y - y) < 30 * u) { x += -Math.sin(a) * 30 * u; y += Math.cos(a) * 30 * u; } // A et B côte à côte, pas l'une sur l'autre
      prev = { x, y };
      const pt = (ang, rr) => ({ x: x + Math.cos(a + ang) * rr, y: y + Math.sin(a + ang) * rr });
      g.fillStyle(UI.dark, 0.85).fillCircle(x, y, R);
      const p1 = pt(0, R + 7 * u), p2 = pt(0.5, R), p3 = pt(-0.5, R);
      g.fillStyle(TEAMS[PLAYER].color, 1).fillTriangle(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
      t.setPosition(x, y).setVisible(true);
    }
  }
  denyEnergy() { this.shakeUntil = this.scene.time.now + 300; }

  update(time) {
    const s = this.scene, r = s.race, L = s.L, u = L.u, cfg = r.cfg, g = this.dyn;
    const ranked = standings(r), mine = r.cars.filter((c) => c.team === PLAYER);
    g.clear();
    // barre du haut
    const laps = Math.round(r.total / cfg.LAP), lap = Math.min(laps, Math.max(1, Math.floor(Math.max(0, ...mine.map((c) => c.s)) / cfg.LAP) + 1));
    // carte sombre : petit titre jaune (mode, caméra, drapeau) + gros texte en italique (tour, voiture de sécurité)
    const camOn = time < (this.camUntil || 0), mode = G.mode === 'daily' ? 'Défi du jour' : G.mode === 'quick' ? 'Course rapide' : `Course ${s.raceNo}/${cfg.RACES}`;
    this.kickT.setText(r.sc ? 'Drapeau jaune' : camOn ? 'Caméra' : mode);
    this.topT.setText(r.sc ? 'Voiture de sécurité' : camOn ? this.camName : `Tour ${lap}/${laps}`);
    const tw = Math.min(this.topMaxW, Math.max(this.topT.width, this.kickT.width) + 34 * u), th = 46 * u;
    this.topG.clear();
    this.topG.fillStyle(UI.shadow, 0.35).fillRoundedRect(L.top.x + 2 * u, L.top.y + 3 * u, tw, th, 12 * u);
    this.topG.fillStyle(r.sc ? (Math.sin(time / 160) > 0 ? 0x3a2f05 : 0x241d03) : UI.dark, 0.9).fillRoundedRect(L.top.x, L.top.y, tw, th, 12 * u).lineStyle(1 * u, r.sc ? UI.yellow : 0x2a2d33, 1).strokeRoundedRect(L.top.x, L.top.y, tw, th, 12 * u);
    this.topG.fillStyle(r.sc ? UI.yellow : TEAMS[PLAYER].color, 1).fillRoundedRect(L.top.x + 7 * u, L.top.y + 9 * u, 3 * u, th - 18 * u, 1.5 * u);
    setCol(this.kickT, UI.accentCss); setCol(this.topT, '#ffffff');
    // commentateur
    this.sayG.clear();
    this.offscreenArrows(mine);
    const sl = this.sayUntil - time;
    if (sl > 0) {
      const a = Math.min(1, sl / 400), T = L.track, sw = this.sayT.width + 30 * u, sh = 28 * u, sx = T.x + 8 * u, sy = T.y + T.h - sh - 8 * u;
      slant(this.sayG.fillStyle(UI.track, 0.92 * a), sx, sy, sw, sh, 9 * u);
      slant(this.sayG.fillStyle(this.sayMine ? TEAMS[PLAYER].color : UI.yellow, a), sx, sy, 6 * u, sh, 0);
      this.sayT.setPosition(sx + 16 * u, sy + sh / 2).setAlpha(a).setVisible(true);
    } else this.sayT.setVisible(false);
    // classement en pastilles (glissent quand l'ordre change)
    const S = L.strip, gap = 4 * u, w = (S.w - 5 * gap) / 6;
    this.stripG.clear();
    ranked.forEach((c, i) => {
      const chip = this.chips[c.id], tx = S.x + i * (w + gap);
      chip.x = chip.x === null ? tx : chip.x + (tx - chip.x) * 0.2;
      const mineCar = c.team === PLAYER;
      // plaque numérotée inclinée ; tes voitures ont un liseré jaune
      if (mineCar) slant(this.stripG.fillStyle(UI.yellow, 1), chip.x - 2 * u, S.y - 2 * u, w + 4 * u, S.h + 4 * u, 8 * u);
      slant(this.stripG.fillStyle(TEAMS[c.team].color, c.out ? 0.3 : 1), chip.x, S.y, w, S.h, 7 * u);
      slant(this.stripG.fillStyle(TEAMS[c.team].dark, c.out ? 0.2 : 0.6), chip.x, S.y + S.h * 0.72, w, S.h * 0.28, 2 * u);
      if (c.pit) this.stripG.fillStyle(0xffffff, 1).fillCircle(chip.x + w - 6 * u, S.y + 6 * u, 3 * u);
      chip.t.setText(c.out ? 'X' : mineCar ? `${i + 1}  ${c.slot ? 'B' : 'A'}` : `${i + 1}`).setPosition(chip.x + w / 2, S.y + S.h / 2);
    });
    // énergie
    const E = this.E, e = r.energy[PLAYER], max = r.energyMax[PLAYER];
    const shake = time < this.shakeUntil ? Math.sin(time / 18) * 4 * u : 0;
    const bx = E.x + 12 * u + shake, by = E.y + 30 * u, bw = E.w - 24 * u, bh = 11 * u;
    g.fillStyle(UI.muted, 1).fillRoundedRect(bx, by, bw, bh, bh / 2);
    const full = e >= max - 0.5 && s.phase === 'race', pulse = full ? 0.5 + 0.5 * Math.sin(time / 140) : 0; // énergie pleine = recharge perdue : on le montre
    g.fillStyle(e < cfg.DEFEND_COST ? 0xff9500 : full ? UI.yellow : UI.green, full ? 0.75 + 0.25 * pulse : 1).fillRoundedRect(bx, by, Math.max(bh, (bw * e) / max), bh, bh / 2);
    if (full) g.lineStyle(2 * u, UI.yellow, 0.25 + 0.5 * pulse).strokeRoundedRect(bx - 2 * u, by - 2 * u, bw + 4 * u, bh + 4 * u, bh / 2 + 2 * u);
    if (this.eFull !== full) { this.eFull = full; this.eLabel.setText(full ? 'Énergie pleine : utilise-la' : 'Énergie'); setCol(this.eLabel, full ? UI.accentCss : UI.softCss); this.eVal.setX(this.eLabel.x + this.eLabel.width + 10 * u); }
    for (let k = cfg.DEFEND_COST; k < max; k += cfg.DEFEND_COST) g.fillStyle(0xffffff, 1).fillRect(bx + (bw * k) / max - u, by, 2 * u, bh);
    this.eVal.setText(String(Math.floor(e)));
    let rx = E.x + E.w - 12 * u;
    for (let t = 2; t >= 1; t--) { const tt = this.rivalT[t - 1]; tt.setText(`${TEAMS[t].name} ${Math.floor(r.energy[t])}`).setX(rx); rx -= tt.width + 10 * u; }
    this.tower?.update(r, ranked, time);
    this.mini.update(r, s.director?.zoom ?? 1);
    this.pitCard.update(r);
    if (this.hideSlot === 'all') return;
    // cartes
    for (const c of mine) {
      if (this.hideSlot === c.slot) continue;
      const C = this.cards[c.slot], h = carHint(r, c, ranked);
      C.place.setText(c.out ? '—' : c.finished ? place(c.finished) : place(ranked.indexOf(c) + 1));
      C.hint.setText(h.text); setCol(C.hint, h.color);
      this.gauges(g, C, c, time);
      // secteurs du tour en cours
      if (C.secW > 30 * u && !c.out) {
        const sw = (C.secW - 8 * u) / 3, SEC = { purple: 0x8c4fe0, green: 0x22b35e, yellow: 0xffcc00, gray: 0x5a5e66 };
        for (let i = 0; i < 3; i++) slant(g.fillStyle(SEC[c.secCol?.[i]] ?? UI.muted, 1), C.secX + i * (sw + 4 * u), C.secY, sw, 8 * u, 3 * u);
      }
      for (const b of C.btns) {
        const until = b.kind === 'attack' ? c.attackUntil : b.kind === 'defend' ? c.defendUntil : b.kind === 'eco' ? c.ecoUntil : 0;
        const dur = b.kind === 'attack' ? cfg.ATTACK_TIME : b.kind === 'defend' ? cfg.DEFEND_TIME : cfg.ECO_TIME;
        const active = b.kind === 'pit' ? !!(c.pitReq || c.pit) : r.t < until && running(c);
        const live = running(c) && !r.over && s.phase === 'race';
        const ok = b.kind === 'pit' ? live && !c.pit : live && !c.pit && r.t >= c.readyAt && e >= b.cost && (!r.sc || b.kind === 'eco');
        const rad = 11 * u, pressed = time - (b.pressedAt || -1e9) < 120;
        const sk = Math.min(9 * u, b.h * 0.22), lit = ok || active, dy = pressed ? 2.5 * u : 0;
        if (lit) slant(g.fillStyle(UI.shadow, 0.5), b.x, b.y + 3 * u, b.w, b.h, sk); // lèvre sombre
        if (active && b.kind !== 'pit') {
          slant(g.fillStyle(b.color, 0.35), b.x, b.y + dy, b.w, b.h, sk);
          slant(g.fillStyle(b.color, 1), b.x, b.y + dy, Math.max(3 * sk, (b.w * (until - r.t)) / dur), b.h, sk);
        } else slant(g.fillStyle(lit ? b.color : UI.muted, 1), b.x, b.y + dy, b.w, b.h, sk);
        if (lit) slant(g.fillStyle(0xffffff, 0.15), b.x + sk * 0.5, b.y + dy, b.w * 0.6, b.h * 0.4, sk * 0.4);
        if (ok && h.suggest === b.kind) {
          const k = 0.5 + 0.5 * Math.sin(time / 110);
          slantStroke(g.lineStyle((2 + 2 * k) * u, b.color, 0.35 + 0.5 * k), b.x - 4 * u, b.y - 3 * u + dy, b.w + 8 * u, b.h + 6 * u, sk + 1 * u);
        }
        const col = ok || active ? '#ffffff' : UI.softCss;
        setCol(b.label, col);
        if (b.costT) { setCol(b.costT, col); ICONS.bolt(g, b.costT.x - b.costT.width / 2 - 5 * u, b.costT.y, 10 * u, ok || active ? 0xffffff : UI.soft, 0.9); }
      }
    }
  }

  /** Jauges : pneu (gomme + usure) et moteur (chaleur, voyant qui clignote). */
  gauges(g, C, c, time) {
    const u = this.scene.L.u, cfg = this.scene.cfg, y = C.gaugeY, x = C.x + C.pad, half = (C.w - 2 * C.pad - 8 * u) / 2;
    tireChip(g, x + 6 * u, y, 6 * u, c.tire);
    const tw = half - 16 * u - 30 * u, tx = x + 16 * u;
    const pct = Math.round(c.tread * 100); if (C.treadT.text !== `${pct} %`) C.treadT.setText(`${pct} %`); C.treadT.setX(tx + tw + 30 * u); setCol(C.treadT, c.tread < cfg.WORN ? '#ff6b61' : UI.softCss);
    g.fillStyle(UI.muted, 1).fillRoundedRect(tx, y - 3 * u, tw, 6 * u, 3 * u);
    g.fillStyle(c.tread < cfg.WORN ? 0xff3b30 : c.tread < 0.5 ? 0xff9500 : 0x8e8e93, 1).fillRoundedRect(tx, y - 3 * u, Math.max(6 * u, tw * c.tread), 6 * u, 3 * u);
    // moteur : petit thermomètre
    const hx = x + half + 8 * u, warn = c.heat >= cfg.HEAT_WARN, blink = warn && Math.sin(time / 90) > 0;
    g.fillStyle(warn ? (blink ? 0xff3b30 : 0xffb3ad) : 0x8e8e93, 1).fillCircle(hx + 4 * u, y + 1 * u, 4 * u).fillRoundedRect(hx + 2 * u, y - 6 * u, 4 * u, 8 * u, 2 * u);
    const hw = half - 14 * u, hx2 = hx + 12 * u;
    g.fillStyle(UI.muted, 1).fillRoundedRect(hx2, y - 3 * u, hw, 6 * u, 3 * u);
    g.fillStyle(c.heat >= cfg.HEAT_WARN ? 0xff3b30 : c.heat > 0.45 ? 0xff9500 : 0x34c759, 1).fillRoundedRect(hx2, y - 3 * u, Math.max(6 * u, hw * c.heat), 6 * u, 3 * u);
    g.fillStyle(0x1c1c1e, 0.5).fillRect(hx2 + hw * cfg.HEAT_WARN - 0.5 * u, y - 5 * u, 1.2 * u, 10 * u);
  }
}
