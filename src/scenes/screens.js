// Contenu des feuilles : accueil, pause, résultats de course, garage, bilan de saison.
// Chaque fonction renvoie des blocs pour showSheet (sheet.js) ; les actions viennent de la scène.
import { UPGRADES } from '../core/config.js';
import { upgradeCost } from '../core/season.js';
import { PLAYER } from '../core/race.js';
import { TEAMS, UI } from './art.js';
import { header, para, rows, buttons } from './sheet.js';
import { text, card, button, place } from './ui.js';
import { VERSION } from '../platform/version.js';

const champ = (season) => season.points.map((p, t) => ({ t, p })).sort((a, b) => b.p - a.p)
  .map(({ t, p }, i) => ({ left: `${i + 1}. ${t === PLAYER ? 'Ton écurie' : TEAMS[t].name}`, right: `${p} pts`, dot: t, bold: t === PLAYER }));

export function titleBlocks(s, layer, a) {
  const list = [];
  if (a.season && a.season.raceIndex > 0) list.push({ label: `Continuer · course ${a.season.raceIndex + 1}/${s.cfg.RACES}`, onTap: a.onContinue });
  list.push({ label: 'Nouvelle saison', onTap: a.onNew });
  return [
    header(s, layer, `Version ${VERSION}`, 'Équipier', null),
    para(s, layer, 'Tes deux voitures roulent seules. Toi, tu donnes les ordres et tu gères l’énergie de l’écurie.', 16, '#3a3a3c', 3),
    buttons(s, layer, list),
    para(s, layer, `Record : ${a.best} pts · Titres : ${a.titles}`, 14, UI.softCss, 1),
  ];
}

export function pauseBlocks(s, layer, a) {
  return [header(s, layer, null, 'Pause', 'La course attend.'), buttons(s, layer, [{ label: 'Reprendre', onTap: a.onResume }, { label: 'Quitter la course', onTap: a.onQuit, color: UI.red }])];
}

export function resultBlocks(s, layer, a) {
  const { season, res, race } = a, cfg = s.cfg;
  const mine = race.cars.filter((c) => c.team === PLAYER).sort((x, y) => x.slot - y.slot);
  const last = season.raceIndex >= cfg.RACES;
  return [
    header(s, layer, `Course ${season.raceIndex}/${cfg.RACES} terminée`, `+${res.pts[PLAYER]} points`, null, TEAMS[PLAYER].css),
    rows(s, layer, [
      ...mine.map((c) => ({ left: `Voiture ${c.slot ? 'B' : 'A'}`, right: `${place(c.finished)} · +${cfg.POINTS[c.finished - 1] || 0}`, dot: PLAYER })),
      { left: 'Dépassements', right: res.passes },
      { left: 'Gains', right: `+${res.money} €`, rightColor: UI.greenCss },
    ]),
    rows(s, layer, champ(season), 'Championnat'),
    buttons(s, layer, [{ label: last ? 'Bilan de la saison' : 'Garage', onTap: a.onNext }]),
  ];
}

/** Ligne d'amélioration : nom, effet, niveau en points, bouton d'achat. */
function upgradeRows(s, layer, season, keys, onBuy) {
  const rh = 66;
  return {
    h: keys.length * rh + 14,
    draw(x, y, w) {
      const u = s.L.u, g = layer.add(s.add.graphics().setDepth(39));
      card(g, x, y, w, keys.length * rh * u, u, 12);
      keys.forEach((key, i) => {
        const up = UPGRADES[key], lv = season.levels[key], cost = upgradeCost(season, key), max = lv >= s.cfg.UPGRADE_MAX;
        const ty = y + i * rh * u, lx = x + 14 * u;
        if (i > 0) g.fillStyle(UI.sep, 1).fillRect(lx, ty, w - 14 * u, Math.max(1, 0.6 * u));
        layer.add(text(s, lx, ty + 12 * u, up.name, 17, UI.inkCss).setDepth(40));
        layer.add(text(s, lx, ty + 36 * u, up.desc, 13, UI.softCss).setDepth(40));
        for (let d = 0; d < s.cfg.UPGRADE_MAX; d++) g.fillStyle(d < lv ? TEAMS[PLAYER].color : 0xe5e5ea, 1).fillCircle(lx + 70 * u + d * 12 * u, ty + 22 * u, 4 * u);
        const bw = 78 * u;
        button(s, layer, { x: x + w - bw - 12 * u, y: ty + (rh - 40) / 2 * u, w: bw, h: 40 * u, size: 16, depth: 41,
          label: max ? 'Max' : `${cost} €`, kind: 'tint', color: UI.blue, enabled: !max && season.money >= cost, onTap: () => onBuy(key) });
      });
    },
  };
}

export function garageBlocks(s, layer, a) {
  const { season } = a, keys = Object.keys(UPGRADES);
  return [
    header(s, layer, `Avant la course ${season.raceIndex + 1}/${s.cfg.RACES}`, 'Garage', `Budget : ${season.money} €  ·  les rivaux progressent`),
    upgradeRows(s, layer, season, keys.slice(0, 2), a.onBuy),
    upgradeRows(s, layer, season, keys.slice(2), a.onBuy),
    buttons(s, layer, [{ label: `Course ${season.raceIndex + 1}`, onTap: a.onRace }]),
  ];
}

export function endBlocks(s, layer, a) {
  const { season, rank, best, newBest, titles } = a;
  return [
    header(s, layer, 'Fin de saison', rank === 1 ? 'Champion !' : `${place(rank)} du championnat`, `${season.points[PLAYER]} points${newBest ? ' · nouveau record' : ` · record ${best}`} · ${titles} titre${titles > 1 ? 's' : ''}`, rank === 1 ? TEAMS[PLAYER].css : UI.inkCss),
    rows(s, layer, champ(season), 'Classement final'),
    buttons(s, layer, [{ label: 'Nouvelle saison', onTap: a.onNew }, { label: 'Menu', onTap: a.onMenu }]),
  ];
}
