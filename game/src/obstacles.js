// Obstacles, pickups and cover, built from hand-tuned pattern templates.
// The generator emits whole patterns, never single random obstacles, and
// every pattern leaves a reachable gap or lane — the fairness rule is
// absolute: the player must always feel the crash was their fault.

import { PALETTE, LANES, TUNING } from './config.js';
import { Dog, Fox } from './animals.js';

export class Obstacle {
  constructor(kind, x, lane, extra) {
    this.kind = kind;          // fence, bale, barrow, crate, log, bramble, knife, pin, pot, stone
    this.x = x;
    this.lane = lane;
    this.extra = extra || {};
    this.passed = false;
    this.nearMissed = false;
  }

  // Hitbox, in turkey coordinates. Fences and logs are jumped; barrows,
  // crates and brambles are slid under; bales, stones and pins are dodged.
  get w() {
    if (this.kind === 'bale') return 56;
    if (this.kind === 'pin') return 70;
    return 44;
  }

  get h() {
    if (this.kind === 'fence' || this.kind === 'log') return 52;
    if (this.kind === 'barrow' || this.kind === 'crate' || this.kind === 'bramble') return 40;
    return 46;
  }

  hitsTurkey(game) {
    const t = game.turkey;
    if (t.hidden || t.invulnerable > 0 || t.dashTimer > 0) return false;
    if (this.lane !== t.lane) return false;
    if (Math.abs(this.x - t.x) > (this.w + t.width) / 2) return false;
    const top = this.h;
    const turkeyFeet = t.y;    // 0 on the ground, negative in the air
    if (this.kind === 'fence' || this.kind === 'log' || this.kind === 'stone' || this.kind === 'knife') {
      // Jumpable: the turkey's feet must clear the top, with a few pixels
      // of grace so a jump that looks clean never clips.
      return turkeyFeet > -(top - 6);
    }
    if (this.kind === 'barrow' || this.kind === 'crate' || this.kind === 'bramble') {
      // Slideable: sliding ducks under; standing or jumping clips it.
      return !t.sliding;
    }
    // Bales, rolling pins and pots: lane dodge only.
    return true;
  }

  nearMiss(game) {
    const t = game.turkey;
    if (this.passed || this.nearMissed) return false;
    if (this.x < t.x - 40 && this.x > t.x - 120 && this.lane === t.lane) {
      this.nearMissed = true;
      return true;
    }
    return false;
  }
}

export class Pickup {
  constructor(kind, x, lane) {
    this.kind = kind;          // corn, pumpkin, shield, magnet, decoy, hide, dash
    this.x = x;
    this.lane = lane;
    this.taken = false;
    this.bob = Math.random() * Math.PI * 2;
  }
}

export class CoverSpot {
  constructor(kind, x, lane) {
    this.kind = kind;          // cornrow, bush, leaves
    this.x = x;
    this.lane = lane;
    this.w = kind === 'cornrow' ? 150 : 110;
  }
}

// Pattern templates. Each one names a kind, a lane and an x offset inside
// the pattern; the generator always leaves at least one free lane.
const PATTERNS = {
  farmyard: [
    [{ k: 'fence', lane: 0 }],
    [{ k: 'fence', lane: 1 }, { k: 'fence', lane: 2 }],
    [{ k: 'bale', lane: 0 }, { k: 'fence', lane: 2 }],
    [{ k: 'barrow', lane: 1 }],
    [{ k: 'bale', lane: 1 }, { k: 'bale', lane: 2 }],
    [{ k: 'fence', lane: 0 }, { k: 'barrow', lane: 1 }],
  ],
  barn: [
    [{ k: 'crate', lane: 0 }, { k: 'crate', lane: 2 }],
    [{ k: 'fence', lane: 1 }, { k: 'barrow', lane: 2 }],
    [{ k: 'bale', lane: 0 }, { k: 'crate', lane: 1 }],
    [{ k: 'barrow', lane: 0 }, { k: 'fence', lane: 1 }, { k: 'bale', lane: 2, gap: true }],
  ],
  forest: [
    [{ k: 'log', lane: 0 }, { k: 'bramble', lane: 2 }],
    [{ k: 'bramble', lane: 1 }, { k: 'log', lane: 2 }],
    [{ k: 'stone', lane: 0 }, { k: 'stone', lane: 1 }],
    [{ k: 'log', lane: 1 }, { k: 'bramble', lane: 0 }, { k: 'log', lane: 2, gap: true }],
  ],
  kitchen: [
    [{ k: 'pot', lane: 0 }, { k: 'pin', lane: 2 }],
    [{ k: 'knife', lane: 1 }],
    [{ k: 'pin', lane: 0 }, { k: 'pot', lane: 1 }],
    [{ k: 'pot', lane: 2 }, { k: 'knife', lane: 0 }, { k: 'pin', lane: 1, gap: true }],
  ],
};

export class PatternGenerator {
  constructor(game) {
    this.game = game;
    this.spawnTimer = 1.2;
    this.rng = Math.random;
    this.powerUpTimer = 14;
  }

  setSeeded(rng) { this.rng = rng; }

  update(dt) {
    const game = this.game;
    const stage = game.stage;
    this.spawnTimer -= dt;
    this.powerUpTimer -= dt;

    if (this.spawnTimer <= 0) {
      this.spawnTimer = game.spawnInterval() * (0.9 + this.rng() * 0.25);
      this.emitPattern(stage.id, game.distance);
      this.maybeEmitCorn();
      this.maybeEmitCover();
      this.maybeEmitAnimal(stage.id);
      if (this.powerUpTimer <= 0) {
        this.powerUpTimer = 16 + this.rng() * 8;
        this.emitPowerUp(stage.id);
      }
    }
    if (stage.id === 'kitchen') this.maybeEmitOven(dt);
  }

  emitPattern(stageId, distance) {
    const game = this.game;
    const pool = PATTERNS[stageId] || PATTERNS.farmyard;
    // Early on, only the gentlest single-obstacle patterns appear.
    const maxIdx = distance < 200 ? 2 : pool.length;
    const pattern = pool[Math.floor(this.rng() * Math.min(maxIdx, pool.length))];
    const baseX = 1280 + 80;
    for (const item of pattern) {
      if (item.gap) continue; // the 'gap' marker keeps a lane free by design
      game.obstacles.push(new Obstacle(item.k, baseX + (item.dx || 0), item.lane));
    }
    // The richest corn lines run along the risky path — tight against the
    // pattern, so chasing every kernel is sometimes a mistake. A golden
    // pumpkin sometimes hides at the end of that line.
    const riskLane = pattern.length ? pattern[0].lane : Math.floor(this.rng() * 3);
    for (let i = 0; i < 5; i++) {
      game.pickups.push(new Pickup('corn', baseX + 60 + i * 34, riskLane));
    }
    if (this.rng() < 0.12) game.pickups.push(new Pickup('pumpkin', baseX + 240, riskLane));
  }

  maybeEmitCorn() {
    const game = this.game;
    if (this.rng() < 0.5) return;
    const lane = Math.floor(this.rng() * 3);
    const baseX = 1280 + 60;
    for (let i = 0; i < 6; i++) {
      game.pickups.push(new Pickup('corn', baseX + i * 32, lane));
    }
  }

  maybeEmitCover() {
    const game = this.game;
    if (this.rng() < 0.45) return;
    const kinds = ['cornrow', 'bush', 'leaves'];
    const kind = kinds[Math.floor(this.rng() * kinds.length)];
    const lane = Math.floor(this.rng() * 3);
    game.covers.push(new CoverSpot(kind, 1280 + 100, lane));
  }

  maybeEmitAnimal(stageId) {
    const game = this.game;
    if (stageId === 'barn' && this.rng() < 0.35) {
      game.animals.push(new Dog(1280 + 80, Math.floor(this.rng() * 3)));
    }
    if (stageId === 'forest' && this.rng() < 0.4) {
      game.animals.push(new Fox(1280 + 60, Math.floor(this.rng() * 3)));
    }
  }

  emitPowerUp(stageId) {
    const game = this.game;
    let kind = 'shield';
    const roll = this.rng();
    if (roll < 0.25) kind = 'magnet';
    else if (roll < 0.45) kind = 'hide';
    else if (roll < 0.6) kind = 'dash';
    else if (roll < 0.75 && stageId === 'barn') kind = 'decoy';
    else if (roll < 0.85) kind = 'shield';
    const lane = Math.floor(this.rng() * 3);
    game.pickups.push(new Pickup(kind, 1280 + 100, lane));
  }

  emitPumpkin() {
    const game = this.game;
    // Golden pumpkins sit in risky spots: the far lane, past a fence.
    const lane = Math.floor(this.rng() * 3);
    game.pickups.push(new Pickup('pumpkin', 1280 + 120, lane));
    game.pickups.push(new Pickup('corn', 1280 + 160, lane));
    game.pickups.push(new Pickup('corn', 1280 + 195, lane));
  }

  maybeEmitOven(dt) {
    const game = this.game;
    game.ovenTimer -= dt;
    if (game.ovenTimer > 0) return;
    game.ovenTimer = 5.5 + this.rng() * 2;
    // The blast column appears on the floor ahead of the turkey and
    // scrolls toward it with the world, so it can actually reach the bird.
    game.ovenWarning = { lane: Math.floor(this.rng() * 3), timer: 0.8, x: game.turkey.x + 420 };
    game.sound.ovenCreak();
  }
}

// Drawing for obstacles, pickups and cover — each one drawn fresh, in the
// same autumn palette, with a walnut outline so it reads at a glance.
export function drawObstacle(ctx, o, groundY, laneY) {
  const y = groundY + laneY;
  ctx.save();
  ctx.translate(o.x, y);
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.walnut;
  switch (o.kind) {
    case 'fence': {
      ctx.fillStyle = '#E8DCC8';
      ctx.fillRect(-22, -46, 44, 8);
      ctx.fillRect(-22, -28, 44, 8);
      ctx.fillRect(-20, -52, 6, 52);
      ctx.fillRect(14, -52, 6, 52);
      ctx.strokeRect(-22, -46, 44, 8);
      ctx.strokeRect(-22, -28, 44, 8);
      break;
    }
    case 'bale': {
      ctx.fillStyle = '#D8A84A';
      ctx.beginPath(); ctx.arc(0, -22, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Straw strokes so the bale reads as hay, not a target.
      ctx.strokeStyle = '#B98A2E';
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, -22 + Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 23, -22 + Math.sin(a) * 23);
        ctx.stroke();
      }
      ctx.fillStyle = '#E8C86A';
      ctx.beginPath(); ctx.arc(-6, -28, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'barrow': {
      ctx.fillStyle = '#7A5A33';
      ctx.beginPath(); ctx.moveTo(-26, -34); ctx.lineTo(26, -34); ctx.lineTo(18, -8); ctx.lineTo(-18, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3B2A20';
      ctx.beginPath(); ctx.arc(14, -4, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.pumpkin;
      ctx.beginPath(); ctx.arc(-6, -38, 10, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#8A6A42';
      ctx.fillRect(-22, -44, 44, 44); ctx.strokeRect(-22, -44, 44, 44);
      ctx.beginPath(); ctx.moveTo(-22, -44); ctx.lineTo(22, 0); ctx.moveTo(22, -44); ctx.lineTo(-22, 0); ctx.stroke();
      break;
    }
    case 'log': {
      ctx.fillStyle = '#6B4A2E';
      ctx.beginPath(); ctx.ellipse(0, -18, 30, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#C9A86B';
      ctx.beginPath(); ctx.ellipse(-28, -18, 6, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.sage;
      ctx.beginPath(); ctx.ellipse(8, -32, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bramble': {
      ctx.strokeStyle = PALETTE.sageDark;
      ctx.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(-28 + i * 12, 0);
        ctx.quadraticCurveTo(-22 + i * 12, -30, -16 + i * 12, -14);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.cranberry;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-22 + i * 14, -26 - (i % 2) * 6, 3.5, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'stone': {
      ctx.fillStyle = '#8A8A7A';
      ctx.beginPath(); ctx.ellipse(0, -14, 26, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PALETTE.sage;
      ctx.beginPath(); ctx.ellipse(-8, -24, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'knife': {
      ctx.fillStyle = '#C9CFD8';
      ctx.beginPath(); ctx.moveTo(-4, -58); ctx.lineTo(8, -20); ctx.lineTo(2, -16); ctx.lineTo(-8, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3B2A20';
      ctx.fillRect(-8, -20, 10, 20);
      break;
    }
    case 'pin': {
      ctx.fillStyle = '#C9A86B';
      ctx.beginPath(); ctx.ellipse(0, -10, 34, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8A6A42';
      ctx.beginPath(); ctx.arc(-34, -10, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(34, -10, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pot': {
      ctx.fillStyle = '#4A4A52';
      ctx.beginPath(); ctx.ellipse(0, -16, 24, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(246, 217, 168, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-8, -28); ctx.quadraticCurveTo(-12, -44, -6, -52); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -28); ctx.quadraticCurveTo(10, -44, 4, -52); ctx.stroke();
      break;
    }
    default: break;
  }
  ctx.restore();
}

export function drawPickup(ctx, p, groundY, laneY, time) {
  const y = groundY + laneY + Math.sin(time * 4 + p.bob) * 4;
  ctx.save();
  ctx.translate(p.x, y);
  if (p.kind === 'corn') {
    ctx.fillStyle = PALETTE.harvestGold;
    ctx.beginPath(); ctx.ellipse(0, -16, 7, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.walnut;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.sage;
    ctx.beginPath(); ctx.ellipse(0, -28, 4, 6, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'pumpkin') {
    ctx.fillStyle = PALETTE.pumpkin;
    ctx.beginPath(); ctx.ellipse(0, -16, 16, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.walnut;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.rust;
    ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(0, -4); ctx.stroke();
    ctx.fillStyle = PALETTE.sage;
    ctx.fillRect(-2, -32, 4, 6);
  } else {
    // Power-ups: a glowing cream medallion with a letter.
    const colors = { shield: '#F6D9A8', magnet: '#DA9100', decoy: '#8A9A73', hide: '#C96F32', dash: '#E87722' };
    const letters = { shield: 'S', magnet: 'M', decoy: 'D', hide: 'H', dash: 'F' };
    ctx.fillStyle = colors[p.kind] || '#F6D9A8';
    ctx.beginPath(); ctx.arc(0, -16, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.walnut;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.walnut;
    ctx.font = '900 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(letters[p.kind] || '?', 0, -10);
  }
  ctx.restore();
}

export function drawCover(ctx, c, groundY, laneY, time) {
  const y = groundY + laneY;
  ctx.save();
  ctx.translate(c.x, y);
  if (c.kind === 'cornrow') {
    ctx.strokeStyle = PALETTE.sageDark;
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const sx = -60 + i * 24;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.quadraticCurveTo(sx + 4, -50, sx + Math.sin(time * 2 + i) * 5, -84);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.harvestGold;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(-48 + i * 32, -52, 5, 9, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (c.kind === 'bush') {
    ctx.fillStyle = PALETTE.sage;
    for (const [dx, dy, r] of [[-30, -16, 20], [0, -26, 26], [30, -16, 20], [-12, -34, 16], [14, -34, 16]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = PALETTE.cranberry;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-36 + i * 18, -22 - (i % 2) * 10, 3, 0, Math.PI * 2); ctx.fill(); }
  } else {
    // Leaf pile: a heap of autumn leaves, perfect for disappearing into.
    const colors = [PALETTE.pumpkin, PALETTE.cranberry, PALETTE.harvestGold, PALETTE.rust];
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.ellipse(-44 + (i * 37) % 88, -6 - (i % 3) * 7, 10, 5, (i % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
