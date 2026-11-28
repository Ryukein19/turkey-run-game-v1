// The other hunters: the farm dog (barn), the fox (forest) and the hawk
// (forest). Each is one small state machine with a telegraphed attack, so
// every threat has a visible escape window.

import { PALETTE } from './config.js';

// The dog is fast and runs in a straight line. Two barks warn the charge;
// a last-second sidestep or a jump over him is the escape.
export class Dog {
  constructor(x, lane) {
    this.x = x;
    this.lane = lane;
    this.state = 'warn';       // warn -> charge -> pass
    this.timer = 0.5;          // 0.5 s of barking before the charge
    this.vx = 0;
    this.barked = false;
    this.runCycle = 0;
  }

  update(dt, game) {
    this.runCycle += dt * 14;
    if (this.state === 'warn') {
      this.timer -= dt;
      if (!this.barked) { game.sound.bark(); this.barked = true; }
      if (this.timer <= 0) {
        this.state = 'charge';
        this.vx = -(game.speed * 0.9 + 260);
      }
    } else if (this.state === 'charge') {
      this.x += this.vx * dt;
      if (Math.random() < 0.3) game.particles.dustPuff(this.x + 24, game.groundYForLane(this.lane), 1);
      if (this.x < -120) this.state = 'pass';
    }
  }

  hitsTurkey(game) {
    const t = game.turkey;
    return this.state === 'charge' &&
      Math.abs(this.x - t.x) < 46 &&
      this.lane === t.lane && t.y > -50 && !t.hidden;
  }

  draw(ctx, groundY, laneY) {
    const y = groundY + laneY;
    const bob = Math.sin(this.runCycle * 2) * 2;
    ctx.save();
    ctx.translate(this.x, y + bob);
    ctx.scale(-1, 1); // faces left, toward the turkey
    // Body, head, floppy ear, tail up.
    ctx.fillStyle = '#8A5A33';
    ctx.beginPath(); ctx.ellipse(0, -22, 30, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(28, -34, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5A3A28';
    ctx.beginPath(); ctx.ellipse(20, -30, 6, 10, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3B2A20';
    ctx.beginPath(); ctx.ellipse(36, -30, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(30, -38, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1A1210';
    ctx.beginPath(); ctx.arc(31, -38, 1.5, 0, Math.PI * 2); ctx.fill();
    // Legs mid-scamper.
    ctx.strokeStyle = '#8A5A33';
    ctx.lineWidth = 5;
    const s = Math.sin(this.runCycle * 2) * 8;
    ctx.beginPath(); ctx.moveTo(-16, -12); ctx.lineTo(-16 + s, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -12); ctx.lineTo(14 - s, 0); ctx.stroke();
    // Tail.
    ctx.beginPath(); ctx.moveTo(-28, -28); ctx.quadraticCurveTo(-40, -44, -34, -52); ctx.stroke();
    if (this.state === 'warn') {
      ctx.font = '900 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.cranberry;
      ctx.fillText('WOOF!', 0, -62);
    }
    ctx.restore();
  }
}

// The fox stalks: it appears ahead, crouches, and pounces in a telegraphed
// arc. Jump or sidestep while it is crouched.
export class Fox {
  constructor(x, lane) {
    this.x = x;
    this.lane = lane;
    this.state = 'stalk';      // stalk -> crouch -> pounce -> land
    this.timer = 0.8;
    this.startX = x;
    this.targetX = x;
    this.pounceT = 0;
    this.y = 0;
    this.rustled = false;
  }

  update(dt, game) {
    if (this.state === 'stalk') {
      this.timer -= dt;
      this.x -= game.speed * 0.35 * dt; // stalks forward slowly
      if (!this.rustled) { game.sound.foxRustle(); this.rustled = true; }
      if (this.timer <= 0) { this.state = 'crouch'; this.timer = 0.7; }
    } else if (this.state === 'crouch') {
      this.timer -= dt;
      this.targetX = game.turkey.x; // it aims where the turkey is now
      if (this.timer <= 0) { this.state = 'pounce'; this.pounceT = 0; }
    } else if (this.state === 'pounce') {
      this.pounceT += dt / 0.55;
      const t = Math.min(1, this.pounceT);
      this.x = this.startX + (this.targetX - this.startX) * t;
      this.y = -Math.sin(t * Math.PI) * 150;
      if (t >= 1) { this.state = 'land'; this.timer = 0.5; }
    } else if (this.state === 'land') {
      this.timer -= dt;
      this.y = 0;
      if (this.timer <= 0) {
        this.state = 'done';
        game.particles.dustPuff(this.x, game.groundYForLane(this.lane), 6);
      }
    }
  }

  hitsTurkey(game) {
    const t = game.turkey;
    return this.state === 'pounce' && this.pounceT > 0.55 && this.pounceT < 1 &&
      Math.abs(this.x - t.x) < 44 && this.lane === t.lane && t.y > -60 && !t.hidden;
  }

  draw(ctx, groundY, laneY) {
    const y = groundY + laneY + this.y;
    const crouch = this.state === 'crouch' ? 0.75 : 1;
    ctx.save();
    ctx.translate(this.x, y);
    ctx.scale(-1, crouch);
    // Russet body, white chest, black legs, big tail with a white tip.
    ctx.fillStyle = '#C96F32';
    ctx.beginPath(); ctx.ellipse(0, -20, 26, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath(); ctx.ellipse(6, -14, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, -30, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#C96F32';
    ctx.beginPath(); ctx.moveTo(18, -38); ctx.lineTo(22, -50); ctx.lineTo(26, -38); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(26, -38); ctx.lineTo(30, -50); ctx.lineTo(34, -38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1A1210';
    ctx.beginPath(); ctx.ellipse(32, -28, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(26, -32, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1A1210';
    ctx.beginPath(); ctx.arc(27, -32, 1.2, 0, Math.PI * 2); ctx.fill();
    // Tail, raised when it crouches.
    ctx.strokeStyle = '#C96F32';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-22, -22);
    ctx.quadraticCurveTo(-40, -34, -36, this.state === 'crouch' ? -52 : -40);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath(); ctx.arc(-36, this.state === 'crouch' ? -52 : -40, 5, 0, Math.PI * 2); ctx.fill();
    if (this.state === 'crouch') {
      ctx.font = '900 22px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.cranberry;
      ctx.fillText('!', 24, -56);
    }
    ctx.restore();
  }
}

// The hawk is the anti-hiding pressure: it circles overhead, casts a
// moving shadow on the ground for a full second as a warning, then dives
// at the turkey's position. Keep moving and the dive lands where the
// turkey was, not where it is.
export class Hawk {
  constructor() {
    this.state = 'idle';       // idle -> shadow -> dive -> gone
    this.timer = 4;            // first appearance a few seconds into forest
    this.shadowX = 0;
    this.shadowLane = 0;
    this.diveT = 0;
    this.hawkX = 0;
    this.hawkY = 0;
    this.cried = false;
  }

  update(dt, game) {
    if (this.state === 'idle') {
      this.timer -= dt;
      if (this.timer <= 0 && game.stage.id === 'forest') {
        this.state = 'shadow';
        this.timer = 1.0;      // the shadow warns for a full second
        this.shadowX = game.turkey.x + 60;
        this.shadowLane = game.turkey.lane;
        this.cried = false;
      }
    } else if (this.state === 'shadow') {
      this.timer -= dt;
      // The shadow tracks the turkey slowly — it is a warning, not a lock.
      this.shadowX += (game.turkey.x - this.shadowX) * Math.min(1, dt * 1.2);
      this.shadowLane = game.turkey.lane;
      if (!this.cried) { game.sound.hawkCry(); this.cried = true; }
      if (this.timer <= 0) {
        this.state = 'dive';
        this.diveT = 0;
        this.hawkX = this.shadowX + 260;
        this.hawkY = 90;
      }
    } else if (this.state === 'dive') {
      this.diveT += dt / 0.45;
      const t = Math.min(1, this.diveT);
      this.hawkX = this.shadowX + 260 + (this.shadowX - (this.shadowX + 260)) * t;
      this.hawkY = 90 + (game.groundYForLane(this.shadowLane) - 10 - 90) * t;
      if (t >= 1) {
        this.state = 'gone';
        this.timer = 5 + Math.random() * 4;
        // The dive lands where the shadow was: a moving turkey is safe.
        if (Math.abs(game.turkey.x - this.shadowX) < 55 &&
            game.turkey.lane === this.shadowLane && game.turkey.y > -50 && !game.turkey.hidden) {
          game.hurtTurkey('hawk');
        }
        game.particles.dustPuff(this.shadowX, game.groundYForLane(this.shadowLane), 10);
      }
    } else if (this.state === 'gone') {
      this.timer -= dt;
      if (this.timer <= 0) this.state = 'idle';
    }
  }

  draw(ctx, game) {
    if (this.state === 'shadow') {
      // The ground shadow: the only warning the hawk gives.
      const gy = game.groundYForLane(this.shadowLane);
      ctx.fillStyle = 'rgba(20, 12, 20, 0.45)';
      ctx.beginPath();
      ctx.ellipse(this.shadowX, gy + 4, 46, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(123, 30, 43, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.shadowX, gy + 4, 58, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      // The hawk itself, circling high above.
      const cx = this.shadowX + 120;
      const cy = 110 + Math.sin(game.time * 2) * 8;
      this.drawBird(ctx, cx, cy, 1);
    } else if (this.state === 'dive') {
      this.drawBird(ctx, this.hawkX, this.hawkY, 1.4);
    }
  }

  drawBird(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-s, s);
    ctx.fillStyle = '#3A2E28';
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -3, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.harvestGold;
    ctx.beginPath(); ctx.moveTo(26, -4); ctx.lineTo(34, -1); ctx.lineTo(26, 0); ctx.closePath(); ctx.fill();
    // Wings swept back in the dive.
    ctx.fillStyle = '#2A211C';
    ctx.beginPath(); ctx.ellipse(-6, -12, 20, 5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-6, 10, 18, 5, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
