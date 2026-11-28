// particles.js — pooled particles and floating score popups: feathers, dust,
// leaves, corn sparkles, oven embers. Pooled (pre-allocated, recycled) so a
// feather burst never causes a performance spike, and capped so particles
// never cover the next obstacle. Juice only: nothing here changes the sim.
export class Particles {
  constructor() {
    this.pool = [];
    this.popups = [];
    for (let i = 0; i < 320; i++) {
      this.pool.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, color: '#fff', kind: 'dot', rot: 0, vr: 0, grav: 0, sway: 0 });
    }
  }

  _spawn(kind, x, y, vx, vy, life, size, color, grav, sway) {
    const p = this.pool.find((q) => !q.alive);
    if (!p) return;
    p.alive = true; p.kind = kind; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.max = life; p.size = size; p.color = color;
    p.rot = Math.random() * Math.PI * 2; p.vr = (Math.random() - 0.5) * 6;
    p.grav = grav || 0; p.sway = sway || 0;
  }

  feathers(x, y, n) {
    const colors = ['#2E2019', '#7A4A22', '#C98A2E', '#F3EBDD', '#8A5A3A'];
    for (let i = 0; i < (n || 10); i++) {
      this._spawn('feather', x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 140, -40 - Math.random() * 90, 0.9 + Math.random() * 0.7,
        5 + Math.random() * 5, colors[i % colors.length], 160, 60);
    }
  }

  dust(x, y, n) {
    for (let i = 0; i < (n || 4); i++) {
      this._spawn('dot', x + (Math.random() - 0.5) * 24, y - Math.random() * 6,
        -30 - Math.random() * 60, -20 - Math.random() * 30, 0.4 + Math.random() * 0.3,
        3 + Math.random() * 4, '#D8C49A', -40, 0);
    }
  }

  leaves(x, y, n) {
    const colors = ['#E87722', '#C96F32', '#DA9100', '#A83E3B'];
    for (let i = 0; i < (n || 3); i++) {
      this._spawn('leaf', x, y, -40 - Math.random() * 60, 20 + Math.random() * 40, 1.2 + Math.random(),
        5 + Math.random() * 4, colors[i % colors.length], 30, 80);
    }
  }

  sparkle(x, y, n) {
    for (let i = 0; i < (n || 6); i++) {
      this._spawn('star', x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 60, -30 - Math.random() * 50, 0.5,
        4 + Math.random() * 3, '#FFD34D', 0, 0);
    }
  }

  embers(x, y, n) {
    for (let i = 0; i < (n || 5); i++) {
      this._spawn('dot', x + (Math.random() - 0.5) * 40, y,
        (Math.random() - 0.5) * 20, -60 - Math.random() * 60, 0.7,
        2 + Math.random() * 3, '#FF7A1A', -60, 30);
    }
  }

  confetti(x, y) {
    // Escape confetti: gold stars + feathers bursting upward together.
    this.sparkle(x, y, 16);
    this.feathers(x, y, 12);
    const colors = ['#E87722', '#DA9100', '#A83E3B', '#8A9A73'];
    for (let i = 0; i < 10; i++) {
      this._spawn('leaf', x + (Math.random() - 0.5) * 60, y - Math.random() * 40,
        (Math.random() - 0.5) * 200, -120 - Math.random() * 120, 1.1,
        5 + Math.random() * 4, colors[i % colors.length], 220, 70);
    }
  }

  popup(x, y, text, color) {
    this.popups.push({ x, y, text, color: color || '#DA9100', life: 1.0 });
    if (this.popups.length > 10) this.popups.shift(); // never cover the next obstacle
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt + Math.sin(p.life * 8 + p.rot) * p.sway * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const t = this.popups[i];
      t.life -= dt * 0.9;
      t.y -= 42 * dt;
      if (t.life <= 0) this.popups.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      const a = Math.max(0, Math.min(1, p.life / p.max));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === 'feather') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'star') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 6, p.size, p.size / 3);
        ctx.fillRect(-p.size / 6, -p.size / 2, p.size / 3, p.size);
        ctx.restore();
      } else if (p.kind === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of this.popups) {
      ctx.globalAlpha = Math.min(1, t.life * 1.4);
      ctx.font = 'bold 22px Georgia, serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#3B2A20';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
