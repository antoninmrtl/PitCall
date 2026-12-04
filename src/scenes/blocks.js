// Blocs des écrans pleins (podium, garage, choix) : { h, draw(x, y, w) } en px CSS, comme sheet.js.
import { UPGRADES, TIRES } from '../core/config.js';
import { upgradeCost, DRIVERS, sponsorById } from '../core/season.js';
import { PLAYER, TRAITS } from '../core/race.js';
import { TEAMS, UI } from './art.js';
import { makeCarTexturesGT as makeCarTextures } from './cars.js';
import { text, card, button, place, italic, slant } from './ui.js';
import { CONFIG as G_CFG } from '../core/config.js';
const G_ATK = G_CFG.ATTACK_COST;

const HI = 5;
const css = (c) => '#' + c.toString(16).padStart(6, '0');

/** Une voiture vue de dessus, nez vers le haut (ou tournée de `rot`), longueur `len` px réels. */
export function carImage(scene, layer, team, x, y, len, rot = 0, depth = 5) {
  if (!scene.textures.exists('car0')) makeCarTextures(scene, scene.L.u * HI);
  const img = scene.add.image(x, y, `car${team}`).setRotation(rot).setDepth(depth);
  img.setScale(len / img.height);
  const sh = scene.add.image(x + len * 0.06, y + len * 0.08, `car${team}`).setRotation(rot).setDepth(depth - 1).setScale(len / img.height)
    .setTint(0x000000).setTintMode(Phaser.TintModes.FILL).setAlpha(0.18);
  layer.add(sh); return layer.add(img);
}

/** Pastille de pneu : rond noir avec bande de couleur et lettre. */
export function tireChip(g, x, y, r, compound) {
  const t = TIRES[compound];
  g.fillStyle(0x1c1c1e, 1).fillCircle(x, y, r);
  g.lineStyle(r * 0.28, t.color, 1).strokeCircle(x, y, r * 0.66);
  g.fillStyle(0x3a3a3c, 1).fillCircle(x, y, r * 0.38);
}

/** Podium : 2e à gauche, 1er au centre, 3e à droite, voitures dessus, noms au-dessus. */
export function podium(scene, layer, race) {
  return {
    h: 178,
    draw(x, y, w) {
      const u = scene.L.u, g = layer.add(scene.add.graphics().setDepth(2));
      const top3 = race.finishOrder.slice(0, 3).map((id) => race.cars[id]);
      const sw = Math.min(110 * u, (w - 16 * u) / 3), base = y + 170 * u;
      const hs = [62, 88, 44].map((v) => v * u), order = [1, 0, 2];
      order.forEach((rank, col) => {
        const c = top3[rank]; if (!c) return;
        const sx = x + w / 2 + (col - 1) * (sw + 8 * u) - sw / 2, sh = hs[col];
        card(g, sx, base - sh, sw, sh, u, 10);
        g.fillStyle(TEAMS[c.team].color, 1).fillRoundedRect(sx, base - sh, sw, 6 * u, { tl: 10 * u, tr: 10 * u, bl: 0, br: 0 });
        layer.add(text(scene, sx + sw / 2, base - sh / 2 + 3 * u, String(rank + 1), 30, rank === 0 ? '#c9971a' : UI.softCss, [0.5, 0.5]).setDepth(3));
        const car = carImage(scene, layer, c.team, sx + sw / 2, base - sh - 26 * u, 40 * u, 0, 4);
        car.y -= 14 * u; scene.tweens.add({ targets: car, y: car.y + 14 * u, duration: 500, delay: 150 * (2 - rank), ease: 'Bounce.easeOut' });
        const name = DRIVERS[c.id].split(' ')[0] + (c.team === PLAYER ? ` · ${c.slot ? 'B' : 'A'}` : '');
        layer.add(text(scene, sx + sw / 2, base - sh - 58 * u, name, 14, c.team === PLAYER ? TEAMS[PLAYER].css : UI.inkCss, [0.5, 1]).setDepth(4));
      });
    },
  };
}

/** Lignes d'amélioration du garage. */
export function upgradeRows(scene, layer, season, keys, onBuy) {
  const rh = 56;
  return {
    h: keys.length * rh + 12,
    draw(x, y, w) {
      const u = scene.L.u, g = layer.add(scene.add.graphics().setDepth(2));
      card(g, x, y, w, keys.length * rh * u, u, 12);
      keys.forEach((key, i) => {
        const up = UPGRADES[key], lv = season.levels[key], cost = upgradeCost(season, key), max = lv >= season.cfg.UPGRADE_MAX;
        const ty = y + i * rh * u, lx = x + 14 * u;
        if (i > 0) g.fillStyle(UI.sep, 1).fillRect(lx, ty, w - 14 * u, Math.max(1, 0.6 * u));
        const name = layer.add(text(scene, lx, ty + 9 * u, up.name, 17, UI.inkCss).setDepth(3));
        layer.add(text(scene, lx, ty + 32 * u, up.desc, 13, UI.softCss).setDepth(3));
        for (let d = 0; d < season.cfg.UPGRADE_MAX; d++) g.fillStyle(d < lv ? TEAMS[PLAYER].color : UI.muted, 1).fillCircle(lx + name.width + 14 * u + d * 11 * u, ty + 19 * u, 3.8 * u);
        const bw = 76 * u;
        button(scene, layer, { x: x + w - bw - 10 * u, y: ty + ((rh - 36) / 2) * u, w: bw, h: 36 * u, size: 15, depth: 4,
          label: max ? 'Max' : `${cost} €`, kind: 'tint', color: UI.blue, enabled: !max && season.money >= cost, onTap: () => onBuy(key) });
      });
    },
  };
}

/** Les deux voitures, leur pilote et la gomme de départ (toucher pour changer). */
export function tirePicker(scene, layer, season, onCycle) {
  return {
    h: 128,
    draw(x, y, w) {
      const u = scene.L.u, gap = 10 * u, cw = (w - gap) / 2, ch = 116 * u;
      [0, 1].forEach((slot) => {
        const cx = x + slot * (cw + gap), g = layer.add(scene.add.graphics().setDepth(2));
        card(g, cx, y, cw, ch, u, 14);
        carImage(scene, layer, PLAYER, cx + 30 * u, y + 36 * u, 44 * u, 0, 4);
        g.fillStyle(TEAMS[PLAYER].dark, 1).fillCircle(cx + 13 * u, y + 13 * u, 9 * u);
        layer.add(text(scene, cx + 13 * u, y + 13 * u, slot ? 'B' : 'A', 12, '#fff', [0.5, 0.5]).setDepth(5));
        const nx = cx + 58 * u, [first, last] = DRIVERS[slot].split(' ');
        layer.add(text(scene, nx, y + 12 * u, first, 16, UI.inkCss).setDepth(3));
        layer.add(text(scene, nx, y + 31 * u, TRAITS[slot] === 'fighter' ? `Combative : Attaque à ${G_ATK - 5}` : 'Régulier : pneus +15 %', 12, UI.softCss).setDepth(3).setWordWrapWidth(cw - (nx - cx) - 6 * u));
        const tg = layer.add(scene.add.graphics().setDepth(3)), comp = season.tires[slot];
        const bx = cx + 10 * u, by = y + 66 * u, bw = cw - 20 * u, bh = 42 * u;
        slant(tg.fillStyle(UI.bg, 1), bx, by, bw, bh, 8 * u);
        tireChip(tg, bx + 18 * u, by + bh / 2, 12 * u, comp);
        layer.add(text(scene, bx + 36 * u, by + 7 * u, TIRES[comp].name, 15, UI.inkCss).setDepth(4));
        layer.add(text(scene, bx + 36 * u, by + 25 * u, `tient ~${TIRES[comp].life} s · toucher`, 11, UI.softCss).setDepth(4));
        layer.add(scene.add.zone(bx + bw / 2, by + bh / 2, bw, bh).setInteractive().setDepth(5)).on('pointerdown', () => onCycle(slot));
      });
    },
  };
}

/** Choix d'une option parmi plusieurs (sponsor, intersaison) : lignes avec coche. */
export function choiceRows(scene, layer, label, items, selected, onPick) {
  const rh = 58;
  return {
    h: (label ? 24 : 0) + items.length * rh + 12,
    draw(x, y, w) {
      const u = scene.L.u;
      if (label) { layer.add(italic(text(scene, x + 2 * u, y - 2 * u, label, 15, UI.inkCss)).setDepth(3)); y += 24 * u; }
      const g = layer.add(scene.add.graphics().setDepth(2));
      card(g, x, y, w, items.length * rh * u, u, 12);
      items.forEach((it, i) => {
        const ty = y + i * rh * u, on = it.id === selected;
        if (i > 0) g.fillStyle(UI.sep, 1).fillRect(x + 14 * u, ty, w - 14 * u, Math.max(1, 0.6 * u));
        if (on) g.fillStyle(UI.blue, 0.07).fillRect(x, ty + (i ? 0 : 6 * u), w, rh * u - (i ? 0 : 6 * u));
        layer.add(text(scene, x + 14 * u, ty + 9 * u, it.title, 16, UI.inkCss).setDepth(3));
        const d = layer.add(text(scene, x + 14 * u, ty + 32 * u, it.desc, 13, UI.softCss).setDepth(3)), dw = w - 90 * u; // une seule ligne : rangées jamais collées
        if (d.width > dw) { d.setFontSize(Math.round(12 * u)); let str = it.desc; while (d.width > dw && str.length > 4) { str = str.slice(0, -2); d.setText(str.trimEnd() + '…'); } }
        if (it.right) layer.add(text(scene, x + w - 44 * u, ty + (rh / 2) * u, it.right, 15, UI.greenCss, [1, 0.5]).setDepth(3));
        const cx = x + w - 22 * u, cy = ty + (rh / 2) * u;
        if (on) { g.fillStyle(UI.blue, 1).fillCircle(cx, cy, 11 * u); g.lineStyle(2.4 * u, 0xffffff, 1).beginPath().moveTo(cx - 5 * u, cy).lineTo(cx - 1 * u, cy + 4 * u).lineTo(cx + 5 * u, cy - 4 * u).strokePath(); }
        else g.lineStyle(1.6 * u, 0x5a5e66, 1).strokeCircle(cx, cy, 11 * u);
        layer.add(scene.add.zone(x + w / 2, ty + (rh / 2) * u, w, rh * u).setInteractive().setDepth(5)).on('pointerdown', () => onPick(it.id));
      });
    },
  };
}

/** Lignes d'information (titre + description, valeur à droite), sans choix. items : [{ title, desc, right, rightColor, dot }] */
export function infoRows(scene, layer, label, items) {
  const rh = 58;
  return {
    h: (label ? 24 : 0) + items.length * rh + 12,
    draw(x, y, w) {
      const u = scene.L.u;
      if (label) { layer.add(italic(text(scene, x + 2 * u, y - 2 * u, label, 15, UI.inkCss)).setDepth(3)); y += 24 * u; }
      const g = layer.add(scene.add.graphics().setDepth(2));
      card(g, x, y, w, items.length * rh * u, u, 12);
      items.forEach((it, i) => {
        const ty = y + i * rh * u;
        let lx = x + 14 * u;
        if (i > 0) g.fillStyle(UI.sep, 1).fillRect(lx, ty, w - 14 * u, Math.max(1, 0.6 * u));
        if (it.dot !== undefined) { g.fillStyle(it.dot, 1).fillRoundedRect(lx, ty + 12 * u, 6 * u, rh * u - 24 * u, 3 * u); lx += 16 * u; }
        const rw = it.right ? text(scene, 0, 0, it.right, 15, UI.inkCss) : null, rwW = rw ? rw.width + 24 * u : 14 * u; rw?.destroy();
        layer.add(text(scene, lx, ty + 9 * u, it.title, 16, UI.inkCss).setDepth(3));
        layer.add(text(scene, lx, ty + 32 * u, it.desc, 13, UI.softCss).setDepth(3).setWordWrapWidth(x + w - lx - rwW));
        if (it.right) layer.add(text(scene, x + w - 14 * u, ty + (rh / 2) * u, it.right, 15, it.rightColor || UI.greenCss, [1, 0.5]).setDepth(3));
      });
    },
  };
}

export const sponsorItems = (ids) => ids.map((id) => { const s = sponsorById(id); return { id, title: s.name, desc: s.goal, right: `+${s.pay} €` }; });

/** Onglets segmentés iOS. */
export function segmented(scene, layer, tabs, active, onTab) {
  return {
    h: 50,
    draw(x, y, w) {
      const u = scene.L.u, g = layer.add(scene.add.graphics().setDepth(2)), h = 44 * u, tw = (w - 4 * u) / tabs.length;
      slant(g.fillStyle(0x767680, 0.12), x, y, w, h, 10 * u);
      tabs.forEach((t, i) => {
        const tx = x + 2 * u + i * tw;
        if (i === active) { slant(g.fillStyle(0x000000, 0.08), tx, y + 4 * u, tw, h - 4 * u, 9 * u); slant(g.fillStyle(0x3a3d45, 1), tx, y + 2 * u, tw, h - 4 * u, 9 * u); } // pastille graphite (thème sombre) : texte clair lisible
        layer.add(text(scene, tx + tw / 2, y + h / 2, t, 14, i === active ? UI.inkCss : UI.bodyCss, [0.5, 0.5]).setDepth(3));
        layer.add(scene.add.zone(tx + tw / 2, y + h / 2, tw, h).setInteractive().setDepth(5)).on('pointerdown', () => onTab(i));
      });
    },
  };
}

/** Coupe (bilan de saison). */
export function trophy(scene, layer, rank) {
  return {
    h: 120,
    draw(x, y, w) {
      const u = scene.L.u, g = layer.add(scene.add.graphics().setDepth(2)), cx = x + w / 2;
      const col = [0xf5c242, 0xc0c6cf, 0xcd8b4a][rank - 1] ?? 0xc0c6cf, dark = [0xc9971a, 0x8e959e, 0x9c6430][rank - 1] ?? 0x8e959e;
      g.fillStyle(dark, 1).fillRoundedRect(cx - 30 * u, y + 96 * u, 60 * u, 14 * u, 4 * u);
      g.fillStyle(col, 1).fillRect(cx - 6 * u, y + 70 * u, 12 * u, 28 * u);
      g.fillStyle(col, 1).fillRoundedRect(cx - 34 * u, y + 8 * u, 68 * u, 56 * u, { tl: 4 * u, tr: 4 * u, bl: 30 * u, br: 30 * u });
      g.lineStyle(6 * u, col, 1).strokeCircle(cx - 38 * u, y + 28 * u, 12 * u).strokeCircle(cx + 38 * u, y + 28 * u, 12 * u);
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(cx - 22 * u, y + 14 * u, 8 * u, 34 * u, 4 * u);
      layer.add(text(scene, cx, y + 34 * u, String(rank), 26, css(dark), [0.5, 0.5]).setDepth(3));
    },
  };
}
