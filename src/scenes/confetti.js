// Pluie de confettis pour les écrans de fête (podium, titre de champion). Purement visuel.
export class Confetti {
  constructor(scene, colors, n = 80) {
    const L = scene.L, u = L.u;
    this.scene = scene; this.g = scene.add.graphics().setDepth(50);
    this.parts = Array.from({ length: n }, () => ({
      x: Math.random() * L.w, y: -Math.random() * L.h * 0.6, vx: (Math.random() - 0.5) * 60 * u, vy: (80 + Math.random() * 120) * u,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, r: (3 + Math.random() * 3) * u, color: colors[Math.floor(Math.random() * colors.length)],
    }));
    this.life = 4;
  }
  update(dt) {
    if (this.life <= 0 || !this.g.active) return;
    this.life -= dt;
    const g = this.g, h = this.scene.L.h;
    g.clear();
    for (const p of this.parts) {
      p.x += p.vx * dt + Math.sin(p.rot) * 0.6; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y > h + 20) continue;
      const w = p.r * Math.abs(Math.cos(p.rot)) + 0.6;
      g.fillStyle(p.color, Math.min(1, this.life)).fillRect(p.x - w, p.y - p.r * 0.5, 2 * w, p.r);
    }
    if (this.life <= 0) g.clear();
  }
}
