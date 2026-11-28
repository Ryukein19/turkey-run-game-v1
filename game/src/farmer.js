// farmer.js — the chase AI: a five-state finite state machine (Patrol,
// Suspicious, Chase, Search, Grab) with a graded suspicion meter, a sight
// cone, hearing, cornering at the kitchen door, and a telegraphed grab.
// The farmer is always on screen at the left edge: the gap between him and
// the turkey is the visible tug-of-war. He is a comic villain, tall and
// angular where the turkey is round — rectangles against circles.
import { FARMER_TUNE, PALETTE, TURKEY_X } from './config.js';

export const FARMER_STATES = ['patrol', 'suspicious', 'chase', 'search', 'grab', 'stumble', 'block'];

export class Farmer {
  constructor() { this.reset(); }

  reset() {
    this.state = 'patrol';
    this.gap = 190; // px behind the turkey; 0 = caught
    this.suspicion = 0; // 0..1 graded awareness
    this.lastSeenAt = 0;
    this.stateTimer = 0;
    this.searchSpots = 0;
    this.walkPhase = 0;
    this.hatPop = 0;
    this.blocking = false; // standing in the kitchen doorway
    this.x = 0;
    this.shoutCooldown = 0;
  }

  get visibleX() { return TURKEY_X - this.gap; }

  // The turkey is "seen" when not hidden and the gap is inside the sight cone.
  _seesTurkey(turkey, now) {
    if (turkey.hidden) return false;
    return this.gap < 235;
  }

  update(dt, now, G) {
    const turkey = G.turkey;
    const safe = G.runTime < 15; // no run-ending threat in the first 15 seconds
    this.walkPhase += dt * (this.state === 'chase' ? 14 : this.state === 'patrol' ? 5 : 8);
    this.hatPop = Math.max(0, this.hatPop - dt * 3);
    this.shoutCooldown -= dt;
    const sees = this._seesTurkey(turkey, now);
    const heard = G.noisePulse && now - G.noisePulse.at < 400 && G.noisePulse.strength > 0.5;

    switch (this.state) {
      case 'patrol': {
        // Drift back toward the patrol gap; suspicion fills slowly on sight.
        this.gap += (FARMER_TUNE.patrolGap - this.gap) * Math.min(1, dt * 0.4);
        this.gap -= FARMER_TUNE.patrolClose * dt;
        if (sees) this.suspicion += dt / FARMER_TUNE.suspicionFill;
        else if (now - this.lastSeenAt > FARMER_TUNE.suspicionDecayDelay * 1000) this.suspicion = Math.max(0, this.suspicion - dt * 0.25);
        if (heard) { this.suspicion = Math.min(1, this.suspicion + 0.35); }
        if (this.suspicion >= 1) this._enter('chase', now, G);
        else if (this.suspicion > 0.35) this._enter('suspicious', now, G);
        break;
      }
      case 'suspicious': {
        // Stops, turns toward the disturbance, "?" overhead. Walks slowly in.
        this.gap -= 8 * dt;
        if (sees) this.suspicion += dt / (FARMER_TUNE.suspicionFill * 0.7);
        else this.suspicion -= dt * 0.2;
        if (this.suspicion >= 1) this._enter('chase', now, G);
        else if (this.suspicion <= 0.1) this._enter('patrol', now, G);
        break;
      }
      case 'chase': {
        // Runs at ~95% of the turkey: gains on a stumbling player, loses to a clean one.
        this.gap -= FARMER_TUNE.chaseClose * dt;
        if (safe) this.gap = Math.max(120, this.gap); // first 15 s: he threatens, never grabs
        if (sees) this.lastSeenAt = now;
        if (this.gap <= FARMER_TUNE.grabRange && !safe) { this._enter('grab', now, G); break; }
        if (this.gap > FARMER_TUNE.giveUpGap || (!sees && now - this.lastSeenAt > 2000)) {
          this._enter('search', now, G);
        }
        break;
      }
      case 'search': {
        // Runs to the last known spot, checks 2-3 hiding places, then gives up.
        this.stateTimer -= dt;
        this.gap += FARMER_TUNE.searchGrow * dt;
        if (sees) { this.suspicion = 1; this._enter('chase', now, G); break; }
        if (this.stateTimer <= 0) {
          this.suspicion = 0;
          this._enter('patrol', now, G);
        }
        break;
      }
      case 'grab': {
        // 0.45 s telegraphed wind-up, then the lunge. Fairness is the wind-up.
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          // Escape windows: dash away, hide, or jump clear during the wind-up.
          if (turkey.dashing || turkey.hidden || this.gap > 110 || turkey.yOff < -60) {
            this._enter('stumble', now, G); // missed: he stumbles, turkey gains
          } else {
            G.endRun('caught', 'Caught by the farmer!');
          }
        }
        break;
      }
      case 'stumble': {
        this.stateTimer -= dt;
        this.gap = Math.min(240, this.gap + 60 * dt);
        if (this.stateTimer <= 0) { this.suspicion = 0; this._enter('patrol', now, G); }
        break;
      }
      case 'block': {
        // Kitchen finale: stands in the doorway, arms wide, waiting.
        break;
      }
    }
    this.gap = Math.max(18, Math.min(260, this.gap));
    turkey._panicTarget = this.gap < 110 ? 1 : this.gap < 170 ? 0.6 : 0;
    this.x = this.visibleX;
  }

  _enter(state, now, G) {
    const prev = this.state;
    this.state = state;
    this.stateTimer = 0;
    if (state === 'chase') {
      this.stateTimer = 0;
      if (G.audio) G.audio.shout();
      if (G.audio) G.audio.chase = true;
      this.hatPop = 1;
      G.addTrauma(0.25);
    }
    if (state === 'suspicious' && prev !== 'suspicious' && G.audio) G.audio.suspicious();
    if (state === 'search') { this.stateTimer = FARMER_TUNE.searchTime; this.searchSpots = 3; }
    if (state === 'grab') { this.stateTimer = FARMER_TUNE.windup; if (G.audio) G.audio.shout(); }
    if (state === 'stumble') { this.stateTimer = FARMER_TUNE.stumble; if (G.audio) G.audio.stumbleGroan(); if (G.particles) G.particles.feathers(this.x + 30, 480, 8); }
    if (state === 'patrol' && G.audio) G.audio.chase = false;
  }

  // Called by the game when the turkey hides, dashes past, or drops a decoy.
  loseTrail(G, now) {
    if (this.state === 'chase' || this.state === 'suspicious' || this.state === 'grab') {
      this._enter('search', now, G);
      this.gap = Math.min(240, this.gap + 70);
    }
  }

  blockDoor(G) {
    this._enter('block', performance.now(), G);
    this.blocking = true;
  }
}
// ---- farmer drawing (appended): tall, angular, comic ----
import { PALETTE as _PF } from './config.js';

// Draw the farmer at screen x with feet at feetY. state drives the pose:
// patrol stroll, suspicious stop, chase lean, search peer, grab wind-up lunge,
// stumble squash, block arms-wide at the door. mark is '?' | '!' | null.
export function drawFarmer(ctx, x, feetY, state, walkPhase, hatPop, mark, suspicion) {
  ctx.save();
  ctx.translate(x, feetY);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = _PF.walnut;
  ctx.lineJoin = 'round';
  const lean = state === 'chase' ? 0.28 : state === 'grab' ? 0.42 : state === 'stumble' ? -0.25 : 0.06;
  const bob = Math.sin(walkPhase) * (state === 'chase' ? 5 : 2);
  const squash = state === 'stumble' ? 0.82 : state === 'grab' ? 1.12 : 1;
  ctx.scale(1, squash);
  ctx.translate(0, -bob * 0.3);

  // Legs: heavy boots kicking up dust when chasing.
  const lp = Math.sin(walkPhase);
  ctx.strokeStyle = '#5E3A1E'; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-6, -58); ctx.lineTo(-12 + lp * 14, 0);
  ctx.moveTo(6, -58); ctx.lineTo(12 - lp * 14, 0);
  ctx.stroke();
  ctx.fillStyle = '#3B2A20';
  ctx.beginPath(); ctx.ellipse(-12 + lp * 14, -2, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(12 - lp * 14, -2, 10, 5, 0, 0, Math.PI * 2); ctx.fill();

  // Body: red-and-cream checkered shirt, brown overalls — rectangles, not circles.
  ctx.save();
  ctx.rotate(lean);
  ctx.fillStyle = _PF.barnRed;
  ctx.fillRect(-20, -118, 40, 62);
  ctx.strokeRect(-20, -118, 40, 62);
  ctx.fillStyle = _PFCream();
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
    ctx.fillRect(-20 + c * 20, -118 + r * 21, 10, 10);
  }
  ctx.fillStyle = '#6B4A2E';
  ctx.fillRect(-18, -62, 36, 8);
  ctx.fillStyle = '#8A6A4A';
  ctx.fillRect(-14, -118, 6, 56); ctx.fillRect(8, -118, 6, 56);
  // Arms: behind the back patrolling, pumping in a chase, wide in a grab/block.
  ctx.strokeStyle = _PF.barnRed; ctx.lineWidth = 8;
  if (state === 'grab' || state === 'block') {
    ctx.beginPath(); ctx.moveTo(-18, -104); ctx.lineTo(-44, -128); ctx.moveTo(18, -104); ctx.lineTo(44, -128); ctx.stroke();
    ctx.fillStyle = '#E8B88A';
    ctx.beginPath(); ctx.arc(-46, -130, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(46, -130, 6, 0, Math.PI * 2); ctx.fill();
  } else if (state === 'chase') {
    const ap = Math.sin(walkPhase) * 12;
    ctx.beginPath(); ctx.moveTo(-18, -104); ctx.lineTo(-30, -84 + ap); ctx.moveTo(18, -104); ctx.lineTo(30, -84 - ap); ctx.stroke();
  } else if (state === 'search') {
    ctx.beginPath(); ctx.moveTo(18, -104); ctx.lineTo(34, -128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-18, -104); ctx.lineTo(-26, -84); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-16, -100); ctx.lineTo(-8, -70); ctx.moveTo(16, -100); ctx.lineTo(8, -70); ctx.stroke();
  }
  // Head: heavy eyebrows, moustache, eyes that narrow on the chase.
  ctx.fillStyle = '#E8B88A';
  ctx.beginPath(); ctx.arc(0, -134, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = _PF.walnut; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-10, -140); ctx.lineTo(-3, -138); ctx.moveTo(3, -138); ctx.lineTo(10, -140); ctx.stroke();
  const eyeNarrow = state === 'chase' || state === 'grab' ? 1.5 : 3;
  ctx.fillStyle = _PF.walnut;
  ctx.beginPath(); ctx.arc(-6, -134, eyeNarrow, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -134, eyeNarrow, 0, Math.PI * 2); ctx.fill();
  // Moustache.
  ctx.strokeStyle = '#5E3A1E'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-8, -124); ctx.quadraticCurveTo(0, -120, 8, -124); ctx.stroke();
  // Straw hat, wide brim; it pops up a touch on the double-take.
  ctx.save();
  ctx.translate(0, -146 - hatPop * 6);
  ctx.fillStyle = '#D8B45A';
  ctx.beginPath(); ctx.ellipse(0, 0, 24, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -8, 13, 9, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = _PF.barnRed; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(13, -4); ctx.stroke();
  ctx.restore();
  // Carving knife tucked in his belt — never waved, the knife is a kitchen hazard.
  ctx.strokeStyle = '#C0C0C0'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(14, -64); ctx.lineTo(22, -52); ctx.stroke();
  ctx.restore();

  // Comic glyph above the head: "?" suspicious/search, "!" chase/grab.
  if (mark) {
    const pop = 1 + Math.sin(performance.now() / 130) * 0.08;
    ctx.save();
    ctx.translate(0, -196);
    ctx.scale(pop, pop);
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 7; ctx.strokeStyle = '#fff';
    ctx.strokeText(mark, 0, 0);
    ctx.fillStyle = mark === '!' ? '#C1272D' : '#DA9100';
    ctx.fillText(mark, 0, 0);
    ctx.restore();
  }
  // Suspicion meter: a thin bar above the farmer while he is unsure.
  if ((state === 'suspicious' || state === 'patrol') && suspicion > 0.05 && suspicion < 1) {
    ctx.fillStyle = 'rgba(59,42,32,0.55)';
    ctx.fillRect(-26, -206, 52, 7);
    ctx.fillStyle = '#DA9100';
    ctx.fillRect(-25, -205, 50 * suspicion, 5);
  }
  ctx.restore();
}

function _PFCream() { return '#F3EBDD'; }
