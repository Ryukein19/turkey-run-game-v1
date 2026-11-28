// The turkey: a wild tom, drawn fresh from wild-turkey anatomy — a big
// russet-pear body, barred bronze wing, chestnut-tipped tail fan, red
// wattle and snood, blue-grey head that flushes red when the farmer is
// close. Movement: three lanes, jump with a flap that extends air time,
// slide, creep-versus-run, dash, and hiding in cover.

import { LANES, TUNING, TURKEY_X, PALETTE } from './config.js';

export class Turkey {
  constructor() {
    this.x = TURKEY_X;
    this.lane = 0;              // 0 front, 1 middle, 2 back
    this.laneY = 0;             // smoothed lane offset
    this.y = 0;                 // jump height above the lane ground
    this.vy = 0;
    this.grounded = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.creeping = false;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnerable = 0;
    this.hidden = false;
    this.hideTimer = 0;
    this.hideSpot = null;
    this.feathers = 3;
    this.shield = false;
    this.magnetTimer = 0;
    this.decoy = false;
    this.hideCharges = 2;
    this.runCycle = 0;
    this.squash = 1;            // squash-and-stretch scale, springs to 1
    this.jumpBuffer = 0;        // jump pressed slightly before landing fires
    this.coyote = 0;            // jump pressed just after leaving ground fires
    this.stepTimer = 0;
    this.panic = 0;             // 0..1, how close the farmer feels
    this.flapHeld = false;
  }

  get groundY() {
    return LANES[this.lane];
  }

  get screenY() {
    return this.laneY + this.y;
  }

  get width() { return 64; }
  get height() { return this.sliding ? 34 : 58; }

  reset() {
    this.lane = 0; this.laneY = 0; this.y = 0; this.vy = 0;
    this.grounded = true; this.sliding = false; this.slideTimer = 0;
    this.creeping = false; this.dashTimer = 0; this.dashCooldown = 0;
    this.invulnerable = 0; this.hidden = false; this.hideTimer = 0;
    this.hideSpot = null; this.feathers = 3; this.shield = false;
    this.magnetTimer = 0; this.decoy = false; this.hideCharges = 2;
    this.runCycle = 0; this.squash = 1; this.jumpBuffer = 0; this.coyote = 0;
    this.panic = 0;
  }

  moveLane(dir) {
    const next = Math.max(0, Math.min(2, this.lane + dir));
    if (next !== this.lane) { this.lane = next; return true; }
    return false;
  }

  tryJump() {
    this.jumpBuffer = 0.12;
  }

  trySlide() {
    if (!this.grounded) return;
    this.sliding = true;
    this.slideTimer = TUNING.slideDuration;
  }

  tryDash() {
    if (this.dashCooldown > 0 || this.hidden) return false;
    this.dashTimer = TUNING.dashDuration;
    this.dashCooldown = TUNING.dashCooldown;
    return true;
  }

  tryHide(cover) {
    if (this.hideCharges <= 0 || this.hidden || !cover) return false;
    this.hidden = true;
    this.hideTimer = TUNING.hideDuration;
    this.hideSpot = cover;
    this.hideCharges--;
    return true;
  }

  // Speed factor the world scroll uses: creep is slow and silent, dash is
  // a burst, running is the default.
  speedFactor() {
    if (this.dashTimer > 0) return TUNING.dashSpeedFactor;
    if (this.creeping) return TUNING.creepSpeedFactor;
    return 1;
  }

  isNoisy() {
    // Running is loud; creeping and hiding are silent. A dash is loudest.
    if (this.hidden) return false;
    if (this.dashTimer > 0) return true;
    return !this.creeping;
  }

  update(dt, game) {
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = Math.max(0, this.coyote - dt);
    this.squash += (1 - this.squash) * Math.min(1, dt * 10);

    // Smooth lane changes so the bird glides between rows.
    this.laneY += (this.groundY - this.laneY) * Math.min(1, dt * 12);

    if (this.hidden) {
      this.hideTimer -= dt;
      if (this.hideTimer <= 0) {
        this.hidden = false;
        this.hideSpot = null;
      }
      return; // hidden birds do not run, jump or make noise
    }

    // Jump with buffering and a coyote window, so the controls feel fair.
    if (this.jumpBuffer > 0 && (this.grounded || this.coyote > 0)) {
      this.vy = TUNING.jumpVelocity;
      this.grounded = false;
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.sliding = false;
      this.squash = 1.35; // stretch tall on take-off
      game.sound.flap(this.panic > 0.5);
    }
    // Holding jump in the air adds a flap boost — a short extended hang.
    if (!this.grounded && this.flapHeld && this.vy > -100) {
      this.vy += TUNING.flapBoost * dt;
    }
    if (!this.grounded) {
      this.vy += TUNING.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= 0) {
        this.y = 0; this.vy = 0; this.grounded = true;
        this.coyote = 0.09;
        this.squash = 0.72; // squash flat for a few frames on landing
        game.particles.dustPuff(this.x, this.laneY, 5);
        if (this.isNoisy()) game.noisePulse(this.x, 0.5);
      }
    } else if (this.y < 0) {
      this.coyote = 0.09;
    }

    if (this.sliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) this.sliding = false;
    }

    // Run cycle drives the legs, the bob and the footstep ticks.
    const runSpeed = this.creeping ? 0.55 : 1;
    this.runCycle += dt * (this.grounded ? 11 * runSpeed : 4);
    this.stepTimer -= dt;
    if (this.grounded && this.stepTimer <= 0) {
      this.stepTimer = this.creeping ? 0.42 : 0.24;
      game.sound.footstep(game.stage.id);
      game.particles.dustPuff(this.x - 18, this.laneY, 1);
    }
  }

  // The turkey's head flushes red with panic — a diegetic danger indicator
  // that needs no UI. The fan folds tight when calm, half-fans when the
  // farmer is near, and flares fully on a dash or an escape.
  draw(ctx, groundY, time) {
    const x = this.x;
    const y = groundY + this.laneY + this.y;
    const bob = this.grounded ? Math.sin(this.runCycle * 2) * 3 : 0;
    const stretchY = this.squash * (this.sliding ? 0.78 : 1);
    const stretchX = Math.min(1.4, 2 - this.squash);
    const fanSpread = this.dashTimer > 0 ? 1 : 0.35 + this.panic * 0.65;
    const hidden = this.hidden;

    ctx.save();
    ctx.translate(x, y + bob);
    if (hidden) ctx.globalAlpha = 0.25; // tucked into the bush, barely seen

    // A warm pool of light on the ground under the bird, so the turkey
    // reads at thumbnail size even on the darkest ground. Drawn here —
    // after the translate, before the squash-and-stretch scale — so the
    // pool stays flat on the ground while the bird jumps above it.
    ctx.save();
    ctx.translate(0, -this.y - bob);
    ctx.scale(1, 0.19);
    const poolGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 78);
    poolGrad.addColorStop(0, 'rgba(246, 217, 168, 0.34)');
    poolGrad.addColorStop(1, 'rgba(246, 217, 168, 0)');
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.scale(stretchX, stretchY);

    // Tail fan: long dark feathers, chestnut tips, thin cream edges.
    ctx.save();
    ctx.translate(-26, -26);
    ctx.rotate(-0.35);
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + (i / 6) * 1.5 * fanSpread;
      const len = 46 + Math.sin(i * 1.3) * 6;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = PALETTE.featherDark;
      ctx.beginPath();
      ctx.ellipse(0, -len / 2, 7, len / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8A4A2E'; // chestnut tip band
      ctx.beginPath();
      ctx.ellipse(0, -len + 8, 6, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath();
      ctx.ellipse(0, -len + 2, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Body: a big russet pear of overlapping scalloped feather arcs.
    ctx.fillStyle = '#4A3226';
    ctx.beginPath();
    ctx.ellipse(0, -26, 34, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5F4128';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(-20 + c * 13 + (r % 2) * 6, -40 + r * 11, 8, 0, Math.PI);
        ctx.fill();
      }
    }
    // Iridescent accents catching the lantern light: green, purple, gold.
    ctx.fillStyle = PALETTE.iridescent;
    ctx.beginPath(); ctx.arc(-8, -34, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7A4A8A';
    ctx.beginPath(); ctx.arc(6, -30, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.harvestGold;
    ctx.beginPath(); ctx.arc(-2, -42, 2.5, 0, Math.PI * 2); ctx.fill();

    // Gold rim-light around the body and head: the lantern catches the
    // bird's edge, so the silhouette reads even on near-black ground and
    // at thumbnail size. Drawn over the body, under the belly and wing.
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -26, 34, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -26, 30, -0.4, Math.PI * 0.7);
    ctx.strokeStyle = 'rgba(255, 217, 138, 0.55)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Cream belly feathers.
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath();
    ctx.ellipse(4, -14, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Beard: a thin tuft of coarse dark feathers, bouncing as it runs.
    ctx.strokeStyle = '#241A12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, -18);
    ctx.quadraticCurveTo(18 + Math.sin(this.runCycle * 2) * 3, -6, 15, 2);
    ctx.stroke();

    // Wing: darker bronze with three white bars — the wild turkey's mark.
    const flapAngle = this.grounded ? Math.sin(this.runCycle * 2) * 0.12 : -0.5;
    ctx.save();
    ctx.translate(-4, -30);
    ctx.rotate(flapAngle);
    ctx.fillStyle = '#3A2A1C';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 12, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-14 + i * 9, -8);
      ctx.lineTo(-10 + i * 9, 8);
      ctx.stroke();
    }
    ctx.restore();

    // Legs: reddish-yellow, a fast two-beat scurry — tucked flat while
    // sliding under a barrow or a bramble.
    ctx.strokeStyle = '#C98A3A';
    ctx.lineWidth = 4;
    const legSwing = this.sliding ? 2 : (this.grounded ? Math.sin(this.runCycle * 2) * 10 : 6);
    ctx.beginPath();
    ctx.moveTo(-8, -4); ctx.lineTo(-8 + legSwing, 0); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -4); ctx.lineTo(8 - legSwing, 0); ctx.stroke();

    // Neck and head: blue-grey at rest, flushing bright red with panic.
    const headRed = this.panic;
    const headColor = headRed > 0.5 ? '#C93A2E' : (headRed > 0.2 ? '#A85A4A' : '#7A8A9A');
    ctx.strokeStyle = headColor;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(22, -44);
    ctx.quadraticCurveTo(34, -58, 36, -72);
    ctx.stroke();
    // Wattle and snood, cranberry red.
    ctx.fillStyle = PALETTE.cranberry;
    ctx.beginPath();
    ctx.ellipse(40, -62, 4, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(46, -76, 3, 6, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = headColor;
    ctx.beginPath();
    ctx.arc(38, -76, 10, 0, Math.PI * 2);
    ctx.fill();
    // Rim-light on the head too, matching the body outline above.
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(38, -76, 10, 0, Math.PI * 2);
    ctx.stroke();
    // Beak, pale horn, slightly downcurved.
    ctx.fillStyle = '#D8C9A8';
    ctx.beginPath();
    ctx.moveTo(46, -78);
    ctx.lineTo(58, -74);
    ctx.lineTo(46, -71);
    ctx.closePath();
    ctx.fill();
    // Eye: big, white, always looking where it runs — glancing back when
    // the farmer is close behind.
    const lookBack = this.panic > 0.6 ? -3 : 2;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(40, -79, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1A1210';
    ctx.beginPath(); ctx.arc(40 + lookBack, -79, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(41 + lookBack, -80, 1, 0, Math.PI * 2); ctx.fill();

    // Feather shield shimmer.
    if (this.shield) {
      ctx.globalAlpha = 0.35 + Math.sin(time * 6) * 0.12;
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -30, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = hidden ? 0.25 : 1;
    }
    ctx.restore();
  }
}
