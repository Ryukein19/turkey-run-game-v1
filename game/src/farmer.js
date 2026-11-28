// The farmer: a tall rangy silhouette built from rectangles where the
// turkey is built from circles, a battered straw hat, a checkered shirt,
// a lantern, a moustache. His five states — Patrol, Suspicious, Chase,
// Search, Grab — are a finite state machine with hysteresis on every
// transition, a perception blackboard, and a last-known-position memory.
// He never reads the turkey's live position after sight is lost.

import { PALETTE, SUSPICION, TUNING, TURKEY_X } from './config.js';

export const FARMER_STATES = ['patrol', 'suspicious', 'chase', 'search', 'grab', 'stumble'];

export class Farmer {
  constructor() {
    this.state = 'patrol';
    this.stateTime = 0;
    this.gap = 330;             // px behind the turkey
    this.suspicion = 0;
    this.lastSeenX = 0;         // last known turkey position (world units)
    this.lastSeenTime = -99;
    this.searchSpots = [];
    this.searchIndex = 0;
    this.searchTimer = 0;
    this.walkCycle = 0;
    this.lanternSwing = 0;      // the lantern sweeps; the cone follows it
    this.noHeardAt = -99;
    this.heardX = 0;
    this.windUp = 0;
    this.stumbleTimer = 0;
    this.patrolDir = 1;
    this.shouted = false;
  }

  reset() {
    this.state = 'patrol';
    this.stateTime = 0;
    this.gap = 400;             // starts far behind, lantern barely reaching
    this.suspicion = 0;
    this.quietTime = 0;
    this.lastSeenTime = -99;
    this.searchSpots = [];
    this.searchIndex = 0;
    this.walkCycle = 0;
    this.lanternSwing = 0;
    this.windUp = 0;
    this.stumbleTimer = 0;
    this.shouted = false;
  }

  get x() {
    return TURKEY_X - this.gap;
  }

  // The farmer is drawn clamped to the screen's left edge: when the gap is
  // wide he is off-screen, but his lantern light still sweeps the track.
  get vx() {
    return Math.max(20, this.x);
  }

  // The lantern light pool on the ground: a wedge from the lantern forward.
  // The cone's far edge sweeps slowly, so the player can time the light.
  coneRange() {
    const swing = Math.sin(this.lanternSwing) * 150;
    return { near: this.vx + 40, far: this.vx + SUSPICION.coneLength + swing };
  }

  turkeyInCone(game) {
    const t = game.turkey;
    if (t.hidden) return false;
    const c = this.coneRange();
    return t.x > c.near && t.x < c.far;
  }

  turkeyInCover(game) {
    // Tall corn, bushes and leaf piles block the lantern's line of sight.
    return game.coverAt(game.turkey.x, game.turkey.lane);
  }

  // Perception runs on the blackboard: sight cone, then hearing. Decisions
  // below read these facts; they never raycast themselves.
  perceive(game, dt) {
    const t = game.turkey;
    const inCone = this.turkeyInCone(game);
    const inCover = this.turkeyInCover(game);
    const now = game.time;

    if (inCone && !t.hidden) {
      this.lastSeenX = t.x;
      this.lastSeenTime = now;
      // Graded awareness: creeping fills slowly, cover slows it fourfold.
      // The first 15 seconds are a grace window: the farmer is still
      // waking up, so the fill runs at a quarter rate while the player
      // learns creep versus run.
      const grace = game.time < TUNING.graceSeconds ? 0.25 : 1;
      let rate = t.creeping ? 1 / SUSPICION.fillOpenCreep : 1 / SUSPICION.fillOpenRun;
      if (inCover) rate *= SUSPICION.coverFactor;
      this.suspicion = Math.min(1, this.suspicion + rate * grace * dt);
      this.quietTime = 0;
    } else {
      this.quietTime = (this.quietTime || 0) + dt;
    }

    // Hearing: running inside the hearing radius fills suspicion slowly,
    // and a loud noise pulse draws the farmer to that spot at once.
    if (!t.hidden && t.isNoisy()) {
      const dist = Math.abs(t.x - this.x);
      if (dist < SUSPICION.hearingRadius) {
        this.suspicion = Math.min(1, this.suspicion + SUSPICION.hearingFill * dt);
        this.quietTime = 0;
      }
    }
    if (game.noisePulseActive) {
      this.suspicion = Math.min(1, this.suspicion + 0.35);
      this.heardX = game.noisePulseX;
      this.lastSeenTime = now;
      this.quietTime = 0;
    }

    // Suspicion decays only after a quiet spell, and then slowly.
    if ((this.quietTime || 0) > SUSPICION.decayDelay) {
      this.suspicion = Math.max(0, this.suspicion - SUSPICION.decayRate * dt);
    }
  }

  changeState(next, game) {
    if (this.state === next) return;
    this.state = next;
    this.stateTime = 0;
    if (next === 'suspicious') {
      game.sound.hmm();
      game.juice.pop('?', this.x + 10, 480, PALETTE.goldBright, true);
    } else if (next === 'chase') {
      game.sound.shout();
      game.sound.setChaseMode(true);
      game.juice.pop('!', this.x + 10, 470, PALETTE.cranberry, true);
      game.juice.addTrauma(0.3);
    } else if (next === 'search') {
      this.searchSpots = this.pickSearchSpots(game);
      this.searchIndex = 0;
      this.searchTimer = 0;
    } else if (next === 'grab') {
      this.windUp = SUSPICION.grabWindUp;
      game.sound.shout();
    }
  }

  pickSearchSpots(game) {
    // He searches the last known position, then two nearby hiding spots.
    const base = this.lastSeenX;
    return [base, base - 140 + Math.random() * 80, base + 120 + Math.random() * 80];
  }

  update(dt, game) {
    this.stateTime += dt;
    this.lanternSwing += dt * 0.7;
    const t = game.turkey;
    const speed = game.speed;

    // The gap is the chase meter: clean running pulls away, stumbles and
    // chase close it. The farmer is never faster than a clean run.
    switch (this.state) {
      case 'patrol': {
        this.gap = Math.min(430, this.gap + 26 * dt);
        this.walkCycle += dt * 5;
        if (this.suspicion >= 0.45) this.changeState('suspicious', game);
        break;
      }
      case 'suspicious': {
        // He stops, turns toward the disturbance, walks to it slowly.
        this.walkCycle += dt * 3;
        this.gap = Math.max(140, this.gap - 30 * dt);
        if (this.suspicion >= 1) this.changeState('chase', game);
        else if (this.suspicion <= 0.05 && this.stateTime > 1.2) this.changeState('patrol', game);
        break;
      }
      case 'chase': {
        this.walkCycle += dt * 13;
        // Chase speed is ~98% of the turkey's: he gains on a creeping or
        // stumbling turkey and loses to a clean run, never catching a
        // clean player — the grab only lands after a mistake.
        const closeRate = t.creeping ? 55 : (t.dashTimer > 0 ? -60 : -28);
        this.gap = Math.max(30, this.gap - closeRate * dt);
        if (this.gap <= SUSPICION.grabRange) this.changeState('grab', game);
        else if (this.gap > SUSPICION.chaseGiveUpGap) {
          // Outrun: the turkey pulled far enough ahead that the farmer
          // loses the trail and drops to searching the last known spot.
          this.changeState('search', game);
          game.sound.setChaseMode(false);
        }
        break;
      }
      case 'search': {
        this.walkCycle += dt * 6;
        this.searchTimer += dt;
        const spot = this.searchSpots[this.searchIndex] || this.lastSeenX;
        const targetGap = TURKEY_X - (spot - game.worldX);
        // He walks to the spot on screen, looks around, then moves on.
        const want = Math.max(120, Math.min(430, TURKEY_X - (spot - game.worldX)));
        this.gap += (want - this.gap) * Math.min(1, dt * 2);
        if (this.searchTimer > 1.6) {
          this.searchTimer = 0;
          this.searchIndex++;
          if (this.searchIndex >= this.searchSpots.length || this.searchTimer > SUSPICION.searchDuration) {
            this.suspicion = 0;
            this.changeState('patrol', game);
            game.sound.setChaseMode(false);
          }
        }
        // Spotted during the search: straight back to the chase.
        if (this.suspicion >= 1) this.changeState('chase', game);
        break;
      }
      case 'grab': {
        this.windUp -= dt;
        if (this.windUp <= 0) {
          // The lunge: if the turkey dashed, jumped or hid during the
          // wind-up, he misses and stumbles for a full second.
          const dodged = t.dashTimer > 0 || !t.grounded || t.hidden || t.y < -40;
          if (dodged) {
            this.stumbleTimer = SUSPICION.grabStumble;
            this.changeState('stumble', game);
            game.sound.groan();
            game.sound.gobble(false);
            game.juice.feedback('medium', this.x, 520, game);
            game.juice.pop('MISSED!', this.x + 20, 460, PALETTE.goldBright, true);
            this.gap = Math.min(430, this.gap + 170);
          } else {
            game.endRun('farmer');
          }
        }
        break;
      }
      case 'stumble': {
        this.stumbleTimer -= dt;
        this.gap = Math.min(430, this.gap + 60 * dt);
        if (this.stumbleTimer <= 0) {
          this.suspicion = 0.3;
          this.changeState('patrol', game);
          game.sound.setChaseMode(false);
        }
        break;
      }
    }

    // A decoy sends him chasing the wrong bird for a few seconds.
    if (game.decoyActive > 0) {
      game.decoyActive -= dt;
      this.gap = Math.min(430, this.gap + 80 * dt);
      if (game.decoyActive <= 0) { this.suspicion = 0; this.changeState('patrol', game); }
    }

    // The turkey's panic is how close the farmer feels: the head flushes,
    // the fan spreads, the wings flap wildly within two body lengths.
    const closeness = Math.max(0, 1 - this.gap / 420);
    t.panic += (closeness - t.panic) * Math.min(1, dt * 4);
    void speed;
  }

  // The lantern cone on the ground: a pool of candle-glow gold that sweeps
  // the track ahead of the farmer. Staying out of the light is the game.
  drawCone(ctx, groundY) {
    const c = this.coneRange();
    const grad = ctx.createLinearGradient(c.near, 0, c.far, 0);
    grad.addColorStop(0, 'rgba(246, 217, 168, 0.34)');
    grad.addColorStop(1, 'rgba(246, 217, 168, 0.05)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(this.vx + 10, groundY - 150);
    ctx.lineTo(c.far, groundY - 6);
    ctx.lineTo(c.far, groundY + 26);
    ctx.lineTo(this.vx + 10, groundY + 10);
    ctx.closePath();
    ctx.fill();
    // The pool's bright edge on the ground.
    ctx.strokeStyle = 'rgba(246, 217, 168, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.near, groundY + 8);
    ctx.lineTo(c.far, groundY + 8);
    ctx.stroke();
  }

  draw(ctx, groundY, time) {
    const x = this.vx;
    const y = groundY;
    const stumbling = this.state === 'stumble';
    const lunging = this.state === 'grab';
    const running = this.state === 'chase';
    const lean = running ? 0.22 : (lunging ? -0.25 : 0.05);
    const bob = Math.sin(this.walkCycle * 2) * (running ? 4 : 2);

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(lean);

    // Mostly a silhouette: dark plum coat, so the lantern and the
    // moustache are what read at a glance.
    ctx.fillStyle = PALETTE.plumDeep;
    // Legs and heavy boots.
    ctx.fillRect(-14, -52, 10, 52);
    ctx.fillRect(4, -52, 10, 52);
    ctx.fillStyle = '#241A12';
    ctx.fillRect(-18, -8, 16, 8);
    ctx.fillRect(2, -8, 16, 8);
    // Overalls and checkered shirt.
    ctx.fillStyle = '#5A3A28';
    ctx.fillRect(-16, -96, 32, 48);
    ctx.fillStyle = PALETTE.barnRed;
    ctx.fillRect(-16, -96, 32, 22);
    ctx.fillStyle = PALETTE.cream;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      ctx.fillRect(-14 + i * 11, -94 + j * 11, 5, 5);
    }
    // Arms: pumping when he runs, wide when he lunges, behind his back
    // when he strolls.
    ctx.strokeStyle = PALETTE.plumDeep;
    ctx.lineWidth = 8;
    const armSwing = running ? Math.sin(this.walkCycle * 2) * 14 : 0;
    ctx.beginPath();
    if (lunging) { ctx.moveTo(-12, -88); ctx.lineTo(-38, -70); }
    else if (stumbling) { ctx.moveTo(-12, -88); ctx.lineTo(-30, -60); }
    else { ctx.moveTo(-12, -88); ctx.lineTo(-16 + armSwing, -58); }
    ctx.stroke();
    ctx.beginPath();
    if (lunging) { ctx.moveTo(12, -88); ctx.lineTo(38, -70); }
    else { ctx.moveTo(12, -88); ctx.lineTo(16 - armSwing, -58); }
    ctx.stroke();

    // Head, heavy eyebrows, moustache.
    ctx.fillStyle = '#C98A6B';
    ctx.beginPath(); ctx.arc(0, -108, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.walnut;
    ctx.fillRect(-11, -116, 9, 3);
    ctx.fillRect(2, -116, 9, 3);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-6, -110, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -110, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1A1210';
    ctx.beginPath(); ctx.arc(-6, -110, 1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -110, 1, 0, Math.PI * 2); ctx.fill();
    // The moustache.
    ctx.strokeStyle = '#3B2A20';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, -100); ctx.quadraticCurveTo(0, -96, 8, -100);
    ctx.stroke();
    // Battered straw hat, wide brim.
    ctx.fillStyle = '#D8B56B';
    ctx.fillRect(-20, -124, 40, 5);
    ctx.beginPath();
    ctx.ellipse(0, -124, 12, 8, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = PALETTE.barnRed;
    ctx.fillRect(-11, -126, 22, 3);

    // The lantern: swung in his hand, its glow the game's light pool.
    const flicker = 0.75 + Math.sin(time * 9) * 0.1 + Math.sin(time * 23) * 0.08;
    const lx = 22, ly = -56;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    glow.addColorStop(0, 'rgba(246, 217, 168, ' + (0.85 * flicker) + ')');
    glow.addColorStop(1, 'rgba(246, 217, 168, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 46, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2E2118';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx - 6, ly - 10, 12, 18);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillRect(lx - 4, ly - 7, 8, 12);
    ctx.restore();

    // State glyphs: "?" suspicious, "!" chase, a sweat drop while searching.
    if (this.state === 'suspicious' || this.state === 'chase') {
      ctx.font = '900 44px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = PALETTE.walnut;
      const glyph = this.state === 'chase' ? '!' : '?';
      const gy = y - 168 + Math.sin(time * 6) * 4;
      ctx.strokeText(glyph, x + 4, gy);
      ctx.fillStyle = this.state === 'chase' ? PALETTE.cranberry : PALETTE.goldBright;
      ctx.fillText(glyph, x + 4, gy);
    } else if (this.state === 'search') {
      ctx.fillStyle = '#9AC8E8';
      ctx.beginPath();
      ctx.ellipse(x + 14, y - 138, 5, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
