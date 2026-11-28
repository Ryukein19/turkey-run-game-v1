// Particles and juice: a pooled feather/leaf/dust system, trauma-based
// screen shake, hit-stop, and floating score pops. Juice never changes the
// simulation — it only moves the camera and the presentation.

import { PALETTE } from './config.js';

const MAX_PARTICLES = 320;

export class ParticlePool {
  constructor() {
    this.parts = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.parts.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#fff', kind: 'dot', sway: 0, rot: 0, vr: 0 });
    }
  }

  spawn(x, y, vx, vy, life, size, color, kind) {
    for (const p of this.parts) {
      if (p.alive) continue;
      p.alive = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.size = size; p.color = color;
      p.kind = kind || 'dot'; p.sway = Math.random() * Math.PI * 2;
      p.rot = Math.random() * Math.PI; p.vr = (Math.random() - 0.5) * 6;
      return;
    }
  }

  featherBurst(x, y, n) {
    const colors = [PALETTE.featherBronze, PALETTE.featherDark, PALETTE.cream, '#A87B4A', PALETTE.iridescent];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 180;
      this.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 120, 0.9 + Math.random() * 0.7,
        5 + Math.random() * 5, colors[i % colors.length], 'feather');
    }
  }

  leafBurst(x, y, n) {
    const colors = [PALETTE.pumpkin, PALETTE.cranberry, PALETTE.harvestGold, PALETTE.rust];
    for (let i = 0; i < n; i++) {
      this.spawn(x, y, (Math.random() - 0.5) * 120, -40 - Math.random() * 90,
        1.2 + Math.random() * 0.8, 4 + Math.random() * 4, colors[i % colors.length], 'leaf');
    }
  }

  dustPuff(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.spawn(x + (Math.random() - 0.5) * 20, y, (Math.random() - 0.5) * 60, -20 - Math.random() * 40,
        0.4 + Math.random() * 0.3, 3 + Math.random() * 4, '#C9B18A', 'dot');
    }
  }

  sparkle(x, y, color) {
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawn(x, y, Math.cos(a) * 90, Math.sin(a) * 90, 0.4, 3, color || PALETTE.goldBright, 'star');
    }
  }

  embers(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.spawn(x + (Math.random() - 0.5) * 40, y, (Math.random() - 0.5) * 30, -60 - Math.random() * 80,
        0.7 + Math.random() * 0.5, 2 + Math.random() * 3, Math.random() < 0.5 ? PALETTE.pumpkin : PALETTE.goldBright, 'dot');
    }
  }

  update(dt) {
    for (const p of this.parts) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.sway += dt * 6;
      if (p.kind === 'feather' || p.kind === 'leaf') {
        p.vy += 60 * dt;              // feathers and leaves flutter down slowly
        p.vy = Math.min(p.vy, 90);
        p.vx += Math.sin(p.sway) * 40 * dt;
        p.rot += p.vr * dt;
      } else if (p.kind === 'star') {
        p.vx *= 0.92; p.vy *= 0.92;
      } else {
        p.vy -= 30 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx) {
    for (const p of this.parts) {
      if (!p.alive) continue;
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === 'feather' || p.kind === 'leaf') {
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
        ctx.fillRect(-p.size / 2, -1, p.size, 2);
        ctx.fillRect(-1, -p.size / 2, 2, p.size);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

// Juice: trauma shake (squared, so small hits barely wobble), hit-stop that
// always restores via the newest call, and floating score pops.
export class Juice {
  constructor() {
    this.trauma = 0;
    this.shakeT = 0;
    this.hitStopLeft = 0;
    this.hitStopId = 0;
    this.timeScale = 1;
    this.pops = [];
    this.flash = 0;
    this.flashColor = '#fff';
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  hitStop(duration) {
    const id = ++this.hitStopId;
    this.hitStopLeft = Math.max(this.hitStopLeft, duration);
    this.timeScale = 0.05;
    setTimeout(() => {
      if (id === this.hitStopId) { this.timeScale = 1; this.hitStopLeft = 0; }
    }, duration * 1000);
  }

  pop(text, x, y, color, big) {
    if (this.pops.length >= 8) this.pops.shift(); // never let pops pile up
    this.pops.push({ text, x, y, life: 0.9, maxLife: 0.9, color: color || PALETTE.goldBright, big: !!big });
  }

  doFlash(color, amount) {
    this.flash = Math.max(this.flash, amount);
    this.flashColor = color;
  }

  update(dt, realDt) {
    this.trauma = Math.max(0, this.trauma - 1.4 * realDt);
    this.shakeT += realDt * 30;
    this.flash = Math.max(0, this.flash - realDt * 2.2);
    for (const p of this.pops) p.life -= dt;
    this.pops = this.pops.filter(p => p.life > 0);
  }

  shakeOffset() {
    const s = this.trauma * this.trauma;
    return {
      x: 12 * s * Math.sin(this.shakeT * 1.7),
      y: 8 * s * Math.sin(this.shakeT * 2.3),
      rot: 0.02 * s * Math.sin(this.shakeT * 1.1),
    };
  }

  // One feedback bundle per event tier: sound, particles, shake, pop.
  feedback(tier, x, y, game) {
    if (tier === 'small') {
      game.particles.dustPuff(x, y, 3);
      this.addTrauma(0.08);
    } else if (tier === 'medium') {
      game.particles.featherBurst(x, y, 8);
      this.addTrauma(0.35);
      this.hitStop(0.05);
    } else if (tier === 'large') {
      game.particles.featherBurst(x, y, 28);
      game.particles.leafBurst(x, y, 10);
      this.addTrauma(0.85);
      this.hitStop(0.13);
      this.doFlash('#fff', 0.35);
    }
  }

  drawPops(ctx) {
    for (const p of this.pops) {
      const a = Math.max(0, p.life / p.maxLife);
      const rise = (1 - a) * 44;
      ctx.globalAlpha = a;
      ctx.font = p.big ? '900 30px Georgia, serif' : '900 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = PALETTE.walnut;
      ctx.strokeText(p.text, p.x, p.y - rise);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - rise);
    }
    ctx.globalAlpha = 1;
  }
}

// Screen-space helpers the game loop uses for full-screen moments: a
// slow zoom pulse on the escape and on stage transitions, so the moment
// reads even before the particles land.
export function zoomPulse(juice, amount) {
  juice.addTrauma(amount * 0.5);
}
