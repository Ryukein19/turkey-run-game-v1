// turkey.js — the player: a plump tom turkey, drawn fresh from wild-turkey
// anatomy (bronze scalloped body, barred wing, chestnut-tipped fan, red wattle
// and snood, blue-grey head that flushes red when the farmer is close).
// Owns the run cycle, jump/duck/dash/hide verbs, squash and stretch, and the
// drawing of the bird in every pose. No collision logic lives here.
import { ROWS, ROW_SCALE, TURKEY_X, PALETTE, POWERUPS } from './config.js';

export class Turkey {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = TURKEY_X;
    this.row = 1; // middle row
    this.targetRow = 1;
    this.yOff = 0; // jump height above the row line (negative = up)
    this.vy = 0;
    this.grounded = true;
    this.coyoteUntil = 0;
    this.duckUntil = 0;
    this.dashUntil = 0;
    this.dashCooldownUntil = 0;
    this.invulnUntil = 0;
    this.hidden = false; // inside a hay bale
    this.hideUntil = 0;
    this.hidesLeft = 2;
    this.decoysLeft = 0;
    this.magnetUntil = 0;
    this.shield = false;
    this.runPhase = 0;
    this._rowY = ROWS[1]; // visual row position, eases toward the target row
    this.squash = 1; // 1 = rest; <1 squashed, >1 stretched
    this.squashVel = 0;
    this.flapPhase = 0;
    this.panic = 0; // 0..1, how close the farmer is — drives the fan and the head flush
    this.hat = null; // cosmetic: 'scarf' | 'pilgrim' | 'golden'
    this.stepTimer = 0;
  }

  get feetY() { return ROWS[this.row] + this.yOff; }
  get scale() { return ROW_SCALE[this.row]; }
  get ducking() { return performance.now() < this.duckUntil; }
  get dashing() { return performance.now() < this.dashUntil; }
  get invulnerable() { return performance.now() < this.invulnUntil; }
  get dashReady() { return performance.now() >= this.dashCooldownUntil; }
  get dashFrac() {
    if (this.dashReady) return 1;
    const total = 8000, left = this.dashCooldownUntil - performance.now();
    return Math.max(0, 1 - left / total);
  }

  tryJump(now, audio) {
    if (!this.grounded && now > this.coyoteUntil) return false;
    if (this.ducking) return false;
    this.vy = -620;
    this.grounded = false;
    this.coyoteUntil = 0;
    this.squash = 1.25; // stretch tall on takeoff
    if (audio) audio.flap();
    return true;
  }

  tryDuck(now) {
    if (!this.grounded) return false;
    this.duckUntil = now + 620;
    this.squash = 0.72; // squash flat to slide under
    return true;
  }

  tryDash(now, audio, particles) {
    if (!this.dashReady || this.hidden) return false;
    this.dashUntil = now + 1600;
    this.dashCooldownUntil = now + 8000;
    this.invulnUntil = Math.max(this.invulnUntil, now + 1500);
    if (audio) audio.flap();
    if (particles) particles.feathers(this.x - 20, this.feetY - 40, 6);
    return true;
  }

  tryHide(now, audio) {
    if (this.hidesLeft <= 0 || this.hidden || !this.grounded) return false;
    this.hidesLeft -= 1;
    this.hidden = true;
    this.hideUntil = now + POWERUPS.hideTime;
    if (audio) audio.hide();
    return true;
  }

  update(dt, now, input, audio, particles, speed) {
    // Row switching eases toward the target row (visual position tracks
    // _rowY; the logical row snaps once the turkey is close).
    if (this._rowY === undefined) this._rowY = ROWS[this.row];
    const targetY = ROWS[this.targetRow];
    this._rowY += (targetY - this._rowY) * Math.min(1, dt * 14);
    if (Math.abs(targetY - this._rowY) < 6) { this._rowY = targetY; this.row = this.targetRow; }
    this._rowBlend = this._rowY;

    // Jump physics with gravity; coyote window on leaving the ground.
    if (!this.grounded) {
      this.vy += 1650 * dt;
      this.yOff += this.vy * dt;
      if (this.yOff >= 0) {
        this.yOff = 0; this.vy = 0;
        if (!this.grounded) { this.grounded = true; this.squash = 0.7; if (audio) audio.land(); if (particles) particles.dust(this.x, this.feetY, 5); }
      }
    }
    if (this.hidden && now > this.hideUntil) this.hidden = false;

    // Run cycle + footsteps, faster with speed; squash springs back to rest.
    this.runPhase += dt * (7 + speed / 90);
    this.squash += (1 - this.squash) * Math.min(1, dt * 10);
    this.flapPhase += dt * (this.dashing ? 22 : 6);
    this.panic += ((this._panicTarget || 0) - this.panic) * Math.min(1, dt * 4);
    this.stepTimer -= dt;
    if (this.grounded && this.stepTimer <= 0 && !this.hidden) {
      this.stepTimer = 0.24 - Math.min(0.1, speed / 7000);
      if (audio) audio.footstep();
      if (particles) particles.dust(this.x - 18, this.feetY, 1);
    }
  }

  // Body height for collisions: ducking halves it, jumping lifts the feet.
  get bodyTop() {
    const h = (this.ducking ? 52 : 96) * this.scale;
    return this.feetY - h;
  }
  get bodyBottom() { return this.feetY; }
  get bodyLeft() { return this.x - 34 * this.scale; }
  get bodyRight() { return this.x + 34 * this.scale; }
}

// ---- turkey drawing (appended): the bird itself, in every pose ----
import { PALETTE as _P } from './config.js';

// Draw the turkey at (x, feetY) with the given scale. opts: ducking, dashing,
// hidden, panic (0..1), hat, invulnerable (blink), runPhase, squash, flapPhase.
export function drawTurkey(ctx, x, feetY, scale, opts) {
  const o = opts || {};
  if (o.hidden) return; // inside the hay bale: only a wobbling bale shows
  const s = scale * (o.ducking ? 0.9 : 1);
  const sq = o.squash || 1; // squash & stretch: stretch tall on jump, flat on land
  const sy = s * sq, sx = s * (2 - sq) * 0.92;
  const bob = Math.sin(o.runPhase || 0) * 3 * s;
  const panic = o.panic || 0;
  const blink = o.invulnerable && Math.floor(performance.now() / 90) % 2 === 0;
  ctx.save();
  ctx.translate(x, feetY - bob * 0.4);
  if (blink) ctx.globalAlpha = 0.35;
  ctx.scale(sx, sy);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = _P.walnut;
  ctx.lineJoin = 'round';

  // Tail fan: spreads wider the more panicked the bird is.
  const fan = 0.55 + panic * 0.45 + (o.dashing ? 0.25 : 0);
  ctx.save();
  ctx.translate(-26, -58);
  ctx.rotate(-0.25 - fan * 0.25);
  for (let i = 0; i < 7; i++) {
    const a = (-0.9 + i * 0.3) * fan + 0.15;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 2 ? _P.featherBronze : _P.featherDark;
    ctx.beginPath();
    ctx.ellipse(0, -34, 7, 34, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8A4A22';
    ctx.beginPath(); ctx.ellipse(0, -58, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = _P.cream;
    ctx.beginPath(); ctx.ellipse(0, -64, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Legs: fast two-beat scurry, spurs on the back of each leg.
  const lp = Math.sin(o.runPhase || 0);
  ctx.strokeStyle = '#C77B2E'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(-10 + lp * 10, 0); ctx.moveTo(8, -22); ctx.lineTo(12 - lp * 10, 0); ctx.stroke();
  ctx.strokeStyle = _P.walnut; ctx.lineWidth = 3.5;
  for (const fx of [-10 + lp * 10, 12 - lp * 10]) {
    ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx - 6, 6); ctx.moveTo(fx, 0); ctx.lineTo(fx + 6, 6); ctx.moveTo(fx, 0); ctx.lineTo(fx, 7); ctx.stroke();
  }

  // Body: a big round russet pear of scalloped bronze feathers.
  const bodyH = o.ducking ? 42 : 62;
  ctx.fillStyle = _P.featherBronze;
  ctx.beginPath(); ctx.ellipse(0, -30, 40, bodyH * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5E3A1E';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    ctx.beginPath();
    ctx.arc(-24 + c * 16, -52 + r * 18, 9, 0, Math.PI);
    ctx.fill();
  }
  // Iridescent accents: a few green/purple/gold strokes, not a rainbow.
  ctx.strokeStyle = '#3E7A5E'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-18, -48); ctx.quadraticCurveTo(-8, -52, 2, -46); ctx.stroke();
  ctx.strokeStyle = '#7A4A8A';
  ctx.beginPath(); ctx.moveTo(-14, -34); ctx.quadraticCurveTo(-4, -38, 6, -32); ctx.stroke();
  // Cream belly.
  ctx.fillStyle = _P.cream;
  ctx.beginPath(); ctx.ellipse(4, -18, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
  // Beard tuft, bouncing with the run.
  ctx.strokeStyle = _P.featherDark; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(18, -34); ctx.quadraticCurveTo(22 + lp * 3, -18, 18, -8); ctx.stroke();

  // Wing: dark bronze with three white bars on the flight feathers.
  const flap = o.dashing ? Math.sin(o.flapPhase || 0) * 0.9 : Math.sin(o.runPhase || 0) * 0.12;
  ctx.save();
  ctx.translate(-4, -42); ctx.rotate(-0.5 + flap * 0.4);
  ctx.fillStyle = '#4A2E1A';
  ctx.beginPath(); ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = _P.cream; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(-16 + i * 9, -8); ctx.lineTo(-12 + i * 9, 8); ctx.stroke();
  }
  ctx.restore();

  // Neck + head: bare skin, blue-grey at rest, flushing red with panic.
  const headFlush = panic;
  ctx.strokeStyle = headFlush > 0.5 ? '#C1272D' : '#7A8A9A';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(26, -52); ctx.quadraticCurveTo(34, -72, 30, -88); ctx.stroke();
  ctx.fillStyle = headFlush > 0.5 ? '#D94A3A' : '#8A9AA8';
  ctx.beginPath(); ctx.arc(30, -92, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Snood draping over the beak + wattle under the chin.
  ctx.fillStyle = _P.wattle;
  ctx.beginPath(); ctx.ellipse(40, -88, 4, 8, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(34, -80, 5, 8, 0, 0, Math.PI * 2); ctx.fill();
  // Beak, pale horn, slightly downcurved.
  ctx.fillStyle = _P.beak;
  ctx.beginPath(); ctx.moveTo(38, -96); ctx.lineTo(52, -92); ctx.lineTo(38, -88); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Eye: big, white, looking forward — glancing back when the farmer is close.
  const lookBack = panic > 0.6 ? -3 : 2;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(32 + lookBack, -96, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = _P.walnut;
  ctx.beginPath(); ctx.arc(33 + lookBack, -96, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(34 + lookBack, -97.5, 1, 0, Math.PI * 2); ctx.fill();

  // Cosmetic hats, unlocked with lifetime corn.
  if (o.hat === 'pilgrim') {
    ctx.fillStyle = _P.walnut;
    ctx.beginPath(); ctx.ellipse(30, -103, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(20, -118, 20, 16);
    ctx.fillStyle = _P.gold; ctx.fillRect(20, -106, 20, 4);
  } else if (o.hat === 'scarf') {
    ctx.strokeStyle = _P.barnRed; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(20, -76); ctx.lineTo(40, -76); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(38, -76); ctx.lineTo(44, -58); ctx.stroke();
  } else if (o.hat === 'golden') {
    ctx.strokeStyle = _P.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(30, -92, 17, Math.PI, 0); ctx.stroke();
  }
  ctx.restore();
}
