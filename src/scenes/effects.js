// Game feel (skill game-feel de claude-kit) : secousse par « trauma » qui décroît en temps réel,
// arrêt sur image (hit-stop) qui ralentit seulement la simulation, confettis, textes qui sautent,
// flammes d'attaque. Rien ici ne change les règles : tout est visuel.
import { FONT } from './art.js';

const TIERS = { small: [0.12, 0, 6], medium: [0.3, 0.05, 14], large: [0.55, 0.1, 30] }; // trauma, hit-stop (s), confettis

export class Juice {
  constructor(scene) {
    this.scene = scene;
    this.trauma = 0; this.t = 0; this.stopUntil = 0; this.parts = [];
    this.shake = { x: 0, y: 0 };
    scene.inTrack = true; this.g = scene.add.graphics().setDepth(20); scene.inTrack = false;
  }

  timeScale(now) { return now < this.stopUntil ? 0.05 : now < (this.slowUntil || 0) ? 0.4 : 1; }
  /** Court ralenti (dépassement d'une de tes voitures). */
  slowmo(ms) { this.slowUntil = Math.max(this.slowUntil || 0, this.scene.game.loop.time + ms); }

  feedback(tier, x, y, colors) {
    const [trauma, stop, n] = TIERS[tier];
    this.trauma = Math.min(1, this.trauma + trauma);
    if (stop) this.stopUntil = Math.max(this.stopUntil, this.scene.time.now + stop * 1000);
    this.confetti(x, y, colors, n);
  }

  confetti(x, y, colors, n) {
    const u = this.scene.L.u;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 200) * u;
      this.parts.push({ kind: 'paper', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * u, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16,
        life: 0.5 + Math.random() * 0.4, r: (2.5 + Math.random() * 2.5) * u, color: colors[i % colors.length] });
    }
  }

  /** Flamme derrière une voiture qui attaque (x, y = arrière ; dx, dy = direction vers l'arrière). */
  flame(x, y, dx, dy) {
    const u = this.scene.L.u, a = (Math.random() - 0.5) * 0.3, c = Math.cos(a), s = Math.sin(a), v = (30 + Math.random() * 30) * u;
    this.parts.push({ kind: 'flame', x, y, vx: (dx * c - dy * s) * v, vy: (dx * s + dy * c) * v, life: 0.1 + Math.random() * 0.08, max: 0.18, r: (0.6 + Math.random() * 0.5) * u });
  }

  /** Fumée de pneus : 3 volutes douces qui gonflent, ralentissent et se dissipent (dx, dy = direction vers l'arrière). */
  puff(x, y, dx = 0, dy = 0) {
    const u = this.scene.L.u;
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * 6.28, life = 0.7 + Math.random() * 0.5;
      this.parts.push({ kind: 'puff', x: x + Math.cos(a) * 1.5 * u, y: y + Math.sin(a) * 1.5 * u, vx: (dx * 18 + (Math.random() - 0.5) * 22) * u, vy: (dy * 18 + (Math.random() - 0.5) * 22) * u,
        life, max: life, r: (1.2 + Math.random() * 1.0) * u, tone: Math.random() < 0.5 ? 0x9ea3ab : 0x868b94 });
    }
  }

  pop(x, y, str, color, size = 20, hold = 420) {
    const u = this.scene.L.u, z = this.scene.cameras.main.zoom || 1, v = this.scene.cameras.main.worldView, now = this.scene.game.loop.time;
    this.pops = (this.pops || []).filter((p) => now - p.t < 700);
    const near = this.pops.filter((p) => Math.abs(p.x - x) < 60 * u / z && Math.abs(p.y - y) < 30 * u / z).length;
    this.pops.push({ x, y, t: now });
    y -= near * 22 * u / z; // empile au lieu de superposer
    const mx = Math.min(v.width / 2, 60 * u / z), my = Math.min(v.height / 2, 30 * u / z);
    if (v.width > 0) { x = Math.max(v.x + mx, Math.min(v.x + v.width - mx, x)); y = Math.max(v.y + my, Math.min(v.y + v.height - my, y)); }
    this.scene.inTrack = true;
    const t = this.scene.add.text(x, y, str, { fontFamily: FONT, fontStyle: '600', fontSize: `${Math.round(size * u)}px`, color, stroke: '#ffffff', strokeThickness: 5 * u })
      .setOrigin(0.5).setDepth(25).setScale(0.3 / z).setResolution(2 * Math.max(1, z));
    if (v.width > 0) { const hw = Math.min(v.width / 2, t.width / (2 * z) + 4 * u / z); t.x = Math.max(v.x + hw, Math.min(v.x + v.width - hw, t.x)); } // jamais coupé au bord
    this.scene.inTrack = false;
    this.scene.tweens.add({ targets: t, scale: 1 / z, duration: 220, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: t, y: y - 34 * u / z, alpha: 0, delay: hold, duration: 480, ease: 'Sine.easeIn', onComplete: () => t.destroy() });
  }

  update(realDt) {
    const u = this.scene.L.u;
    this.trauma = Math.max(0, this.trauma - 1.5 * realDt);
    this.t += realDt * 30;
    const s = this.trauma * this.trauma;
    this.shake.x = 10 * u * s * Math.sin(this.t * 1.7); this.shake.y = 7 * u * s * Math.sin(this.t * 2.3);
    this.g.clear();
    let n = 0; // compactage sur place (pas de nouveau tableau à chaque image)
    for (const p of this.parts) if ((p.life -= realDt) > 0) this.parts[n++] = p;
    this.parts.length = Math.min(n, 360);
    for (const p of this.parts) {
      p.x += p.vx * realDt; p.y += p.vy * realDt;
      if (p.kind === 'paper') {
        p.vx *= 0.94; p.vy = p.vy * 0.94 + 420 * u * realDt; p.rot += p.vr * realDt;
        const w = p.r * Math.abs(Math.cos(p.rot)) + 0.6 * u;
        this.g.fillStyle(p.color, Math.min(1, p.life / 0.2)).fillRect(p.x - w, p.y - p.r * 0.6, 2 * w, p.r * 1.2);
      } else if (p.kind === 'flame') {
        const k = p.life / p.max;
        this.g.fillStyle(0xff5a1f, 0.5 * k).fillCircle(p.x, p.y, p.r * (0.8 + k)); // flamme d'échappement : bord orange, cœur clair
        this.g.fillStyle(k > 0.5 ? 0xfff1a8 : 0xffb020, k).fillCircle(p.x, p.y, p.r * 0.5 * (0.5 + k));
      } else {
        const k = p.life / p.max;
        // fumée : bord doux (4 disques empilés de plus en plus petits), gonfle en ralentissant, s'efface
        p.vx *= 0.96; p.vy *= 0.96;
        const R = p.r * (1 + 2.2 * (1 - k) ** 0.6), a = 0.055 * Math.min(1, k * 1.6) * Math.min(1, (1 - k) * 8 + 0.3);
        for (let i = 0; i < 4; i++) this.g.fillStyle(p.tone, a).fillCircle(p.x, p.y, R * (1 - i * 0.2));
      }
    }
  }
}
