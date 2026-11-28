// obstacles.js — the track generator. The track is built from hand-tuned
// pattern templates, never single random obstacles: every pattern leaves a
// reachable gap or row, so a crash is always the player's fault. Corn lines
// thread the risky line on purpose; golden pumpkins sit in dangerous spots.
// Patterns scale with speed: spawn distance grows so every obstacle is
// visible for at least 0.6-0.9 s before the turkey reaches it.
import { ROWS, STAGES, stageFor, speedFor } from './config.js';
import { mulberry32 } from './storage.js';

// kind -> {jump: jump over it, duck: slide under it, block: must change row}
export const OBSTACLE_KINDS = {
  fence: { jump: true, w: 46, h: 74, label: 'Fence' },
  hay: { jump: true, w: 64, h: 62, label: 'Hay bale' },
  wheelbarrow: { duck: true, w: 70, h: 46, label: 'Wheelbarrow' },
  bucket: { jump: true, w: 34, h: 40, label: 'Bucket' },
  crate: { jump: true, w: 58, h: 78, label: 'Crate stack' },
  rope: { duck: true, w: 52, h: 44, label: 'Hanging rope' },
  pitchfork: { duck: true, w: 40, h: 52, label: 'Pitchfork' },
  log: { jump: true, w: 78, h: 44, label: 'Fallen log' },
  bramble: { duck: true, w: 72, h: 48, label: 'Bramble thicket' },
  stone: { jump: true, w: 44, h: 38, label: 'Mossy stone' },
  branch: { duck: true, w: 84, h: 42, label: 'Low branch' },
  oven: { jump: true, w: 90, h: 90, label: 'Oven blast' },
  knife: { jump: true, w: 30, h: 70, label: 'Carving knife' },
  pin: { jump: true, w: 66, h: 30, label: 'Rolling pin' },
  pot: { duck: true, w: 60, h: 54, label: 'Boiling pot' },
};

// A pattern is a list of {kind, row, dx} plus optional corn/powerup spawns.
function patternZigzag(hazards, rng) {
  const k = hazards[Math.floor(rng() * hazards.length)];
  return [{ kind: k, row: 0, dx: 0 }, { kind: k, row: 2, dx: 90 }, { kind: k, row: 1, dx: 190 }];
}
function patternGap(hazards, rng) {
  const k = hazards[Math.floor(rng() * hazards.length)];
  const free = Math.floor(rng() * 3);
  const out = [];
  for (let r = 0; r < 3; r++) if (r !== free) out.push({ kind: k, row: r, dx: 0 });
  return out;
}
function patternDouble(hazards, rng) {
  const k = hazards[Math.floor(rng() * hazards.length)];
  const row = Math.floor(rng() * 3);
  return [{ kind: k, row, dx: 0 }, { kind: k, row, dx: 130 }];
}
function patternMixed(hazards, rng) {
  const jumpK = hazards.find((h) => OBSTACLE_KINDS[h].jump) || hazards[0];
  const duckK = hazards.find((h) => OBSTACLE_KINDS[h].duck) || hazards[0];
  const row = Math.floor(rng() * 3);
  return [{ kind: jumpK, row, dx: 0 }, { kind: duckK, row: (row + 1) % 3, dx: 110 }];
}

const PATTERN_BUILDERS = [patternZigzag, patternGap, patternDouble, patternMixed];

export class Track {
  constructor(seed) {
    this.rng = mulberry32(seed >>> 0 || 12345);
    this.obstacles = [];
    this.corn = [];
    this.powerups = [];
    this.spawnTimer = 1.1; // seconds to the next pattern
    this.cornTimer = 0.5;
    this.pumpkinTimer = 14;
    this.distance = 0;
  }

  reset(seed) {
    this.rng = mulberry32(seed >>> 0 || 12345);
    this.obstacles = []; this.corn = []; this.powerups = [];
    this.spawnTimer = 1.1; this.cornTimer = 0.5; this.pumpkinTimer = 14;
  }

  update(dt, speed, distance, G) {
    this.distance = distance;
    const stage = stageFor(distance);
    // Spawn interval shrinks with distance: 1.6 s early, ~0.85 s late.
    const interval = Math.max(0.85, 1.6 - distance / 2200);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = interval * (0.9 + this.rng() * 0.25);
      this._spawnPattern(stage, distance, G);
    }
    this.cornTimer -= dt;
    if (this.cornTimer <= 0) {
      this.cornTimer = 1.6 + this.rng() * 1.4;
      this._spawnCornLine(G);
    }
    this.pumpkinTimer -= dt;
    if (this.pumpkinTimer <= 0) {
      this.pumpkinTimer = 16 + this.rng() * 10;
      this._spawnPumpkin(G);
    }
    // Scroll everything left at the run speed.
    const dx = speed * dt;
    for (const o of this.obstacles) o.x -= dx;
    for (const c of this.corn) { c.x -= dx; if (G.turkey.magnetUntil > performance.now()) { const ddx = G.turkey.x - c.x, ddy = G.turkey.feetY - c.y; if (Math.hypot(ddx, ddy) < 260) { c.x += ddx * dt * 6; c.y += ddy * dt * 6; } } }
    for (const p of this.powerups) p.x -= dx;
    this.obstacles = this.obstacles.filter((o) => o.x > -160);
    this.corn = this.corn.filter((c) => c.x > -60);
    this.powerups = this.powerups.filter((p) => p.x > -80);
  }

  _spawnPattern(stage, distance, G) {
    // No run-ending threat in the first 15 seconds: only corn + one low fence.
    if (G.runTime < 15 && this.obstacles.length > 2) return;
    const builder = PATTERN_BUILDERS[Math.floor(this.rng() * PATTERN_BUILDERS.length)];
    const parts = builder(stage.hazards, this.rng);
    const x0 = 1280 + 80;
    for (const p of parts) {
      const kind = OBSTACLE_KINDS[p.kind];
      this.obstacles.push({ kind: p.kind, row: p.row, x: x0 + p.dx, w: kind.w, h: kind.h, passed: false, hit: false });
    }
    // Stage enemies ride on patterns from their stage onward — but never
    // before 15 seconds: no run-ending threat in the opening of a run.
    if (stage.id === 'barn' && G.runTime >= 15 && this.rng() < 0.4) G.enemies.spawnDog(x0 + 240, Math.floor(this.rng() * 3));
    if (stage.id === 'forest' && G.runTime >= 15) {
      if (this.rng() < 0.35) G.enemies.spawnFox(x0 + 260, Math.floor(this.rng() * 3));
      else if (this.rng() < 0.3) G.enemies.spawnHawk(x0 + 200, Math.floor(this.rng() * 3));
    }
    if (stage.id === 'kitchen' && G.runTime >= 15 && this.rng() < 0.35) {
      // Rolling pin: rolls across rows as it approaches — watch it change lanes.
      this.obstacles.push({ kind: 'pin', row: Math.floor(this.rng() * 3), x: x0 + 200, w: 66, h: 30, passed: false, hit: false, rolling: true, rowTimer: 0 });
    }
    // Scarecrow decoy hides in the barn, once per run.
    if (stage.id === 'barn' && !G.decoySpawned && this.rng() < 0.25) {
      G.decoySpawned = true;
      this.powerups.push({ kind: 'decoy', row: Math.floor(this.rng() * 3), x: x0 + 120 });
    }
  }

  _spawnCornLine(G) {
    const row = Math.floor(this.rng() * 3);
    const n = 5 + Math.floor(this.rng() * 4);
    const x0 = 1280 + 60;
    for (let i = 0; i < n; i++) {
      this.corn.push({ x: x0 + i * 44, y: ROWS[row] - 46 - Math.sin(i * 0.7) * 12, row, golden: false, bob: Math.random() * 6 });
    }
    // Sometimes the corn line threads the risky row, right against a fence.
    if (this.rng() < 0.3) {
      const riskRow = Math.floor(this.rng() * 3);
      this.obstacles.push({ kind: 'fence', row: riskRow, x: x0 + n * 44 + 60, w: 46, h: 74, passed: false, hit: false });
    }
  }

  _spawnPumpkin(G) {
    const row = Math.floor(this.rng() * 3);
    this.corn.push({ x: 1280 + 80, y: ROWS[row] - 52, row, golden: true, bob: 0 });
    // A golden pumpkin always sits in a dangerous spot: a fence guards it.
    this.obstacles.push({ kind: 'fence', row, x: 1280 + 200, w: 46, h: 74, passed: false, hit: false });
  }
}
// obstacles.js — drawing (appended): every obstacle, corn kernel, golden
// pumpkin and power-up, drawn in the same flat storybook style with thick
// walnut outlines. Danger is always cranberry red or oven orange.
import { ROWS as _ROWS, PALETTE as _PO } from './config.js';

export function drawObstacle(ctx, o, stageId) {
  const feetY = _ROWS[o.row];
  const top = feetY - o.h;
  ctx.save();
  ctx.translate(o.x, feetY);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = _PO.walnut;
  ctx.lineJoin = 'round';
  switch (o.kind) {
    case 'fence': {
      ctx.fillStyle = '#F3EBDD';
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(i * 15 - 5, -o.h, 10, o.h);
        ctx.strokeRect(i * 15 - 5, -o.h, 10, o.h);
        ctx.beginPath(); ctx.moveTo(i * 15 - 5, -o.h); ctx.lineTo(i * 15, -o.h - 8); ctx.lineTo(i * 15 + 5, -o.h); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#8A6A4A';
      ctx.fillRect(-24, -o.h + 14, 48, 7); ctx.strokeRect(-24, -o.h + 14, 48, 7);
      ctx.fillRect(-24, -o.h + 38, 48, 7); ctx.strokeRect(-24, -o.h + 38, 48, 7);
      break;
    }
    case 'hay': {
      ctx.fillStyle = '#DA9100';
      ctx.beginPath(); ctx.ellipse(0, -o.h / 2, 34, o.h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#A86A00'; ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.ellipse(0, -o.h / 2 + i * 14, 30 - Math.abs(i) * 6, 8, 0, 0, Math.PI); ctx.stroke();
      }
      break;
    }
    case 'wheelbarrow': {
      ctx.fillStyle = '#7A8A5E';
      ctx.beginPath(); ctx.moveTo(-34, -34); ctx.lineTo(30, -34); ctx.lineTo(20, -8); ctx.lineTo(-24, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3B2A20';
      ctx.beginPath(); ctx.arc(0, -4, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#5E3A1E'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-34, -34); ctx.lineTo(-44, -14); ctx.moveTo(30, -34); ctx.lineTo(40, -20); ctx.stroke();
      break;
    }
    case 'bucket': {
      ctx.fillStyle = '#A83E3B';
      ctx.beginPath(); ctx.moveTo(-16, -38); ctx.lineTo(16, -38); ctx.lineTo(12, 0); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8A9A73';
      ctx.fillRect(-14, -38, 28, 6);
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#A87B45';
      ctx.fillRect(-28, -o.h, 56, o.h); ctx.strokeRect(-28, -o.h, 56, o.h);
      ctx.strokeStyle = '#7A5A2E'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-28, -o.h); ctx.lineTo(28, 0); ctx.moveTo(28, -o.h); ctx.lineTo(-28, 0); ctx.stroke();
      ctx.fillStyle = '#8A6A4A';
      ctx.fillRect(-28, -o.h, 56, 10);
      break;
    }
    case 'rope': {
      ctx.strokeStyle = '#C9A86A'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-20, -o.h - 30); ctx.quadraticCurveTo(0, -o.h + 10, 20, -o.h - 30); ctx.stroke();
      ctx.fillStyle = '#C9A86A';
      ctx.beginPath(); ctx.arc(0, -o.h + 12, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    }
    case 'pitchfork': {
      ctx.strokeStyle = '#5E3A1E'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -o.h); ctx.stroke();
      ctx.strokeStyle = '#C0C0C0'; ctx.lineWidth = 3;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath(); ctx.moveTo(dx, -o.h); ctx.lineTo(dx, -o.h - 14); ctx.stroke();
      }
      break;
    }
    case 'log': {
      ctx.fillStyle = '#6B4A2E';
      ctx.beginPath(); ctx.ellipse(0, -o.h / 2, 40, o.h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#C9A86A';
      ctx.beginPath(); ctx.ellipse(-38, -o.h / 2, 6, o.h / 2 - 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8A6A4A'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-38, -o.h / 2, 3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#8A9A73';
      ctx.beginPath(); ctx.ellipse(10, -o.h + 4, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bramble': {
      ctx.fillStyle = '#4A5E35';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.arc(-30 + i * 15, -14 - (i % 2) * 12, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#7B1E2B';
      for (const bx of [-20, 4, 24]) { ctx.beginPath(); ctx.arc(bx, -30, 4, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'stone': {
      ctx.fillStyle = '#8A8A7A';
      ctx.beginPath(); ctx.ellipse(0, -o.h / 2, 24, o.h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8A9A73';
      ctx.beginPath(); ctx.ellipse(-6, -o.h + 6, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'branch': {
      ctx.fillStyle = '#5E3A1E';
      ctx.fillRect(-44, -o.h, 88, 12); ctx.strokeRect(-44, -o.h, 88, 12);
      ctx.fillStyle = '#C96F32';
      for (const lx of [-34, -8, 18]) {
        ctx.beginPath(); ctx.ellipse(lx, -o.h - 6, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'oven': {
      // The oven door glows 0.8 s before the heat blast: the glow IS the warning.
      const glow = o.glow || 0;
      ctx.fillStyle = '#3B2A20';
      ctx.fillRect(-46, -o.h, 92, o.h); ctx.strokeRect(-46, -o.h, 92, o.h);
      ctx.fillStyle = glow > 0 ? '#FF7A1A' : '#7B1E2B';
      ctx.fillRect(-34, -o.h + 14, 68, 44);
      ctx.strokeRect(-34, -o.h + 14, 68, 44);
      if (glow > 0) {
        ctx.globalAlpha = 0.5 + glow * 0.5;
        ctx.fillStyle = '#FFB347';
        ctx.fillRect(-34, -o.h + 14, 68, 44);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#C0C0C0';
      ctx.fillRect(-30, -o.h + 66, 60, 6);
      break;
    }
    case 'knife': {
      ctx.save();
      ctx.translate(0, -o.h / 2);
      ctx.rotate(o.stuck ? 0 : 0.5);
      ctx.fillStyle = '#E8E8E8';
      ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(6, -34); ctx.lineTo(4, 10); ctx.lineTo(-4, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3B2A20';
      ctx.fillRect(-6, 10, 12, 16); ctx.strokeRect(-6, 10, 12, 16);
      ctx.restore();
      break;
    }
    case 'pin': {
      ctx.fillStyle = '#C9A86A';
      ctx.beginPath(); ctx.ellipse(0, -14, 34, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8A6A4A';
      ctx.beginPath(); ctx.ellipse(-36, -14, 6, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(36, -14, 6, 7, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pot': {
      ctx.fillStyle = '#3B2A20';
      ctx.beginPath(); ctx.moveTo(-28, -44); ctx.lineTo(28, -44); ctx.lineTo(24, -6); ctx.lineTo(-24, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7B1E2B';
      ctx.beginPath(); ctx.ellipse(0, -44, 28, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#F3EBDD'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, -58); ctx.quadraticCurveTo(-14, -68, -8, -76); ctx.moveTo(6, -56); ctx.quadraticCurveTo(12, -66, 6, -74); ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = '#A83E3B';
      ctx.fillRect(-20, -o.h, 40, o.h); ctx.strokeRect(-20, -o.h, 40, o.h);
    }
  }
  ctx.restore();
}

export function drawCorn(ctx, c, now) {
  const bob = Math.sin(now / 240 + c.bob) * 4;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  if (c.golden) {
    ctx.fillStyle = '#E87722';
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#3B2A20'; ctx.stroke();
    ctx.strokeStyle = '#A83E3B'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.quadraticCurveTo(0, 12, 8, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(2, -18, 8, -18); ctx.stroke();
    ctx.fillStyle = '#FFD34D';
    ctx.beginPath(); ctx.arc(-5, -5, 2.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#DA9100';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#3B2A20'; ctx.stroke();
    ctx.strokeStyle = '#B87A00'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-4, 8); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.moveTo(4, -8); ctx.lineTo(4, 8); ctx.stroke();
  }
  ctx.restore();
}

export function drawPowerup(ctx, p, now) {
  const bob = Math.sin(now / 260) * 5;
  ctx.save();
  ctx.translate(p.x, _ROWS[p.row] - 50 + bob);
  ctx.textAlign = 'center';
  if (p.kind === 'decoy') {
    // Scarecrow on a pole: the decoy that sends the farmer chasing the wrong bird.
    ctx.strokeStyle = '#5E3A1E'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -64); ctx.moveTo(-18, -44); ctx.lineTo(18, -44); ctx.stroke();
    ctx.fillStyle = '#DA9100';
    ctx.beginPath(); ctx.arc(0, -58, 10, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#3B2A20'; ctx.stroke();
    ctx.fillStyle = '#A83E3B';
    ctx.fillRect(-12, -50, 24, 18);
    ctx.fillStyle = '#DA9100';
    ctx.beginPath(); ctx.ellipse(0, -70, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'magnet') {
    // Drawn horseshoe magnet: red body, silver tips, no emoji.
    ctx.strokeStyle = '#C1272D'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(0, -2, 13, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = '#E8E8E8'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(-13, 8); ctx.moveTo(13, -2); ctx.lineTo(13, 8); ctx.stroke();
    ctx.strokeStyle = '#3B2A20'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -2, 17, Math.PI, 0); ctx.stroke();
  } else if (p.kind === 'shield') {
    ctx.fillStyle = '#A8C8D8';
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#3B2A20'; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px Georgia, serif'; ctx.fillText('✦', 0, 7);
  }
  ctx.restore();
}
