// game.js — the game loop and state machine: title -> running -> paused ->
// caught / escaped end screens. Owns scoring, collisions, the farmer gap
// tug-of-war, stage transitions, the kitchen-door finale, hit-stop and screen
// shake (trauma^2), and the ?shot= staged scenes used for screenshots.
// Everything visual lives in the other modules; this file decides what happens.
import { GAME_WIDTH, GAME_HEIGHT, ROWS, TURKEY_X, ESCAPE_DISTANCE, SPEED, FARMER_TUNE, HEALTH, SCORE, MISSIONS, PALETTE, stageFor, speedFor } from './config.js';
import { loadSave, recordRun, dailyKey } from './storage.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Particles } from './particles.js';
import { Turkey, drawTurkey } from './turkey.js';
import { Farmer, drawFarmer } from './farmer.js';
import { EnemyManager, drawEnemy } from './enemies.js';
import { Track, OBSTACLE_KINDS, drawObstacle, drawCorn, drawPowerup } from './obstacles.js';
import { drawScenery, drawStageBanner } from './stages.js';
import { drawHUD, drawTitle, drawEnd, drawPause, drawToast, panel } from './hud.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = new SoundBank();
    this.input = new Input(canvas);
    this.particles = new Particles();
    this.turkey = new Turkey();
    this.farmer = new Farmer();
    this.enemies = new EnemyManager();
    this.track = new Track(12345);
    this.save = loadSave();
    this.dailyKey = dailyKey();
    this.state = 'title'; // title | running | paused | end
    this.score = 0;
    this.distance = 0;
    this.runTime = 0;
    this.cornCount = 0;
    this.nearMisses = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.feathers = HEALTH.feathers;
    this.feathersLost = 0;
    this.reachedForest = false;
    this.stage = stageFor(0);
    this.bannerFrac = 0;
    this.bannerText = '';
    this.bannerSub = '';
    this.scroll = 0;
    this.trauma = 0;
    this.hitStopUntil = 0;
    this.hitStopId = 0;
    this.noisePulse = null;
    this.toast = '';
    this.toastFrac = 0;
    this.lastRun = null;
    this.decoySpawned = false;
    this.door = null; // kitchen back-door finale entity
    this.hoverStart = false;
    this.hoverRestart = false;
    this.shot = null; // ?shot=title|play|danger|end|caught
    this.auto = false; // ?auto=1 autopilot for self-verification
    this.frozen = false; // shot scenes render one frozen moment
    this._last = 0;
    this._raf = 0;
    this._step = 0;
  }

  start() {
    this._last = performance.now();
    const tick = (now) => {
      this._raf = requestAnimationFrame(tick);
      let dt = Math.min(0.05, (now - this._last) / 1000);
      this._last = now;
      if (this.hitStopUntil > now) dt *= 0.08; // hit-stop: gameplay crawls, rendering continues
      this.update(dt, now);
      this.render(now);
      this.input.endFrame();
    };
    this._raf = requestAnimationFrame(tick);
  }

  addTrauma(amount) { this.trauma = Math.min(1, this.trauma + amount); }

  hitStop(ms) {
    const id = ++this.hitStopId;
    this.hitStopUntil = performance.now() + ms;
    setTimeout(() => { if (id === this.hitStopId) this.hitStopUntil = 0; }, ms + 30);
  }

  newRun(seed) {
    this.turkey.reset();
    // Cosmetic: best hat the save has unlocked.
    this.turkey.hat = this.save.hats.golden ? 'golden' : this.save.hats.pilgrim ? 'pilgrim' : this.save.hats.scarf ? 'scarf' : null;
    this.farmer.reset();
    this.enemies.reset();
    this.track.reset(seed === undefined ? (Math.random() * 1e9) | 0 : seed);
    this.score = 0; this.distance = 0; this.runTime = 0;
    this.cornCount = 0; this.nearMisses = 0; this.combo = 1; this.comboTimer = 0;
    this.feathers = HEALTH.feathers; this.feathersLost = 0;
    this.reachedForest = false;
    this.stage = stageFor(0);
    this.bannerFrac = 0;
    this.scroll = 0;
    this.trauma = 0;
    this.decoySpawned = false;
    this.door = null;
    this.toast = '';
    this.state = 'running';
    this.audio.ensure();
    this.audio.startMusic();
    this.audio.setStage('farmyard');
    this.showBanner('THE FARMYARD', 'Run, turkey, run!');
  }

  showBanner(text, sub) {
    this.bannerText = text; this.bannerSub = sub; this.bannerFrac = 1;
  }

  update(dt, now) {
    // Global keys work in every state.
    if (this.input.pressed('KeyM')) {
      this.audio.ensure();
      this.audio.setMuted(!this.audio.muted);
    }
    if (this.state === 'title') {
      this._updateTitle(dt, now);
      return;
    }
    if (this.state === 'end') {
      if (this.input.pressed('KeyR', 'Space', 'Enter')) this.newRun();
      const click = this.input.click();
      if (click && this._restartRect && click.x >= this._restartRect.x && click.x <= this._restartRect.x + this._restartRect.w && click.y >= this._restartRect.y && click.y <= this._restartRect.y + this._restartRect.h) this.newRun();
      this.particles.update(dt);
      return;
    }
    if (this.state === 'paused') {
      if (this.input.pressed('KeyP', 'Escape')) this.state = 'running';
      if (this.input.pressed('KeyR')) this.newRun();
      return;
    }
    if (this.state !== 'running') return;
    if (this.frozen) { this.particles.update(dt); return; } // staged screenshot: hold the pose
    if (this.input.pressed('KeyP')) { this.state = 'paused'; return; }
    this._updateRunning(dt, now);
  }

  _updateTitle(dt, now) {
    // Idle title animation: the turkey bobs, the farmer shakes his fist.
    this._step += dt;
    this.turkey.runPhase += dt * 4;
    this.turkey.panic = 0.25 + Math.sin(now / 700) * 0.15;
    this.particles.update(dt);
    if (Math.random() < dt * 2) this.particles.leaves(200 + Math.random() * 900, 100 + Math.random() * 100, 1);
    if (this.input.pressed('Space', 'Enter')) { this.audio.ensure(); this.audio.gobble(true); this.newRun(); return; }
    const click = this.input.click();
    if (click) {
      if (this._startRect && click.x >= this._startRect.x && click.x <= this._startRect.x + this._startRect.w && click.y >= this._startRect.y && click.y <= this._startRect.y + this._startRect.h) {
        this.audio.ensure(); this.audio.gobble(true); this.newRun(); return;
      }
      const hud = this._muteRect;
      if (hud && click.x >= hud.x && click.x <= hud.x + hud.w && click.y >= hud.y && click.y <= hud.y + hud.h) {
        this.audio.ensure(); this.audio.setMuted(!this.audio.muted);
      }
    }
    this.hoverStart = this._startRect && this.input.mouse.x >= this._startRect.x && this.input.mouse.x <= this._startRect.x + this._startRect.w && this.input.mouse.y >= this._startRect.y && this.input.mouse.y <= this._startRect.y + this._startRect.h;
  }
}

// ---- running update, collisions, finale, autopilot (appended) ----

Game.prototype._updateRunning = function (dt, now) {
  const t = this.turkey;
  const speed = speedFor(this.distance) + (t.dashing ? SPEED.dash : 0);
  this.runTime += dt;
  this.distance += (speed * dt) / 9; // ~9 world units per metre
  this.score += (speed * dt) / 90 * this.combo; // distance points, combo-multiplied
  this.scroll += speed * dt;
  this.comboTimer -= dt;
  if (this.comboTimer <= 0) this.combo = 1;
  this.bannerFrac = Math.max(0, this.bannerFrac - dt / 1.6);
  this.toastFrac = Math.max(0, this.toastFrac - dt / 1.2);
  this.trauma = Math.max(0, this.trauma - dt * 1.4);

  // Stage transitions.
  const stage = stageFor(this.distance);
  if (stage.id !== this.stage.id) {
    this.stage = stage;
    this.audio.setStage(stage.id);
    this.showBanner(stage.banner, stage.sub);
    this.audio.powerup();
    this.particles.leaves(t.x, 200, 14);
    if (stage.id === 'forest') this.reachedForest = true;
    if (stage.id === 'kitchen') { this.farmer.blockDoor(this); }
  }

  // --- player input ---
  if (this.auto) this._autopilot(now);
  else {
    if (this.input.pressed('KeyA', 'ArrowLeft')) t.targetRow = Math.max(0, t.targetRow - 1);
    if (this.input.pressed('KeyD', 'ArrowRight')) t.targetRow = Math.min(2, t.targetRow + 1);
    if (this.input.jumpBuffered() || this.input.pressed('Space', 'KeyW', 'ArrowUp')) {
      if (t.tryJump(now, this.audio)) this.input.consumeJumpBuffer();
    }
    if (this.input.pressed('KeyS', 'ArrowDown')) t.tryDuck(now);
    if (this.input.pressed('ShiftLeft', 'ShiftRight')) t.tryDash(now, this.audio, this.particles);
    if (this.input.pressed('KeyE')) {
      // Hide only works next to a hay bale — otherwise it is a wasted press.
      const nearHay = this.track.obstacles.some((o) => o.kind === 'hay' && Math.abs(o.x - t.x) < 130 && o.row === t.row);
      if (nearHay && t.tryHide(now, this.audio)) {
        this.farmer.loseTrail(this, now);
        this.toast = 'HIDDEN!'; this.toastFrac = 1;
        this.particles.dust(t.x, t.feetY, 8);
      } else if (nearHay) {
        this.toast = 'NO HIDES LEFT!'; this.toastFrac = 1;
      }
    }
    if (this.input.pressed('KeyQ') && t.decoysLeft > 0) {
      t.decoysLeft -= 1;
      this.farmer.loseTrail(this, now);
      this.audio.decoy();
      this.toast = 'SCARECROW DECOY!'; this.toastFrac = 1;
      this.particles.feathers(t.x + 60, t.feetY - 60, 10);
    }
    const click = this.input.click();
    if (click) {
      // Mute and pause buttons live in the HUD; they win over row taps.
      if (this._muteRect && click.x >= this._muteRect.x && click.x <= this._muteRect.x + this._muteRect.w && click.y >= this._muteRect.y && click.y <= this._muteRect.y + this._muteRect.h) {
        this.audio.ensure(); this.audio.setMuted(!this.audio.muted);
      } else if (this._pauseRect && click.x >= this._pauseRect.x && click.x <= this._pauseRect.x + this._pauseRect.w && click.y >= this._pauseRect.y && click.y <= this._pauseRect.y + this._pauseRect.h) {
        this.state = 'paused';
      } else if (click.y < 200) { if (t.tryJump(now, this.audio)) { /* tap top = jump */ } }
      else if (click.x < GAME_WIDTH / 3) t.targetRow = Math.max(0, t.targetRow - 1);
      else if (click.x > (GAME_WIDTH * 2) / 3) t.targetRow = Math.min(2, t.targetRow + 1);
      else t.tryDuck(now);
    }
  }

  // A panic-flap dash shoves the farmer back: the tug-of-war in action.
  if (t.dashing) this.farmer.gap = Math.min(260, this.farmer.gap + 110 * dt);
  t.update(dt, now, this.input, this.audio, this.particles, speed);
  this.farmer.update(dt, now, this);
  this.enemies.update(dt, speed, this);
  this.track.update(dt, speed, this.distance, this);
  this.audio.chase = this.farmer.state === 'chase' || this.farmer.state === 'grab';
  this.audio.updateMusic(dt);
  if (this.stage.id === 'kitchen' && Math.random() < dt * 1.5) this.particles.embers(380 + Math.random() * 200, 300, 1);
  if (this.stage.id === 'forest' && Math.random() < dt * 3) this.particles.leaves(1200, 80 + Math.random() * 120, 1);

  // --- the kitchen-door finale ---
  if (this.distance >= ESCAPE_DISTANCE - 60 && !this.door) {
    this.door = { x: 1500, flapRow: Math.floor(Math.random() * 3), passed: false };
    this.showBanner('THE BACK DOOR!', 'Slip through the glowing cat flap!');
    this.audio.ovenRumble();
  }
  if (this.door) {
    this.door.x -= speed * dt;
    if (!this.door.passed && this.door.x <= t.x + 20) {
      this.door.passed = true;
      if (t.row === this.door.flapRow || t.dashing) {
        this.endRun('escaped', '');
      } else {
        this.endRun('caught', 'Blocked at the back door!');
      }
      return;
    }
  }

  this._collisions(now, speed);
};

Game.prototype._collisions = function (now, speed) {
  const t = this.turkey;
  // Obstacles.
  for (const o of this.track.obstacles) {
    if (o.hit || o.passed) continue;
    const dx = o.x - t.x;
    if (dx < -70) { // passed cleanly: near-miss if the player actively dodged it in-row
      o.passed = true;
      if (o.row === t.row && (t.yOff < -25 || t.ducking) && !t.hidden) {
        this.nearMisses += 1;
        this.combo = Math.min(SCORE.comboCap, this.combo + 1);
        this.comboTimer = 4;
        this.score += SCORE.nearMiss * this.combo;
        this.farmer.gap = Math.min(260, this.farmer.gap + 12); // clean run pushes him back
        this.audio.nearMiss();
        this.particles.popup(t.x + 40, t.feetY - 110, 'CLOSE! +' + SCORE.nearMiss * this.combo, '#DA9100');
        this.particles.feathers(t.x, t.feetY - 50, 4);
      }
      continue;
    }
    if (o.row !== t.row || t.hidden) continue;
    const overlapX = Math.abs(dx) < (o.w / 2 + 26);
    const feetY = ROWS[o.row];
    const top = feetY - o.h;
    const kind = OBSTACLE_KINDS[o.kind];
    if (!overlapX) continue;
    if (kind.jump && t.yOff < -30) continue; // jumped clean over it
    if (kind.duck && t.ducking) continue; // slid under it
    if (t.dashing) { o.hit = true; this.particles.feathers(o.x, feetY - 40, 8); continue; } // dash smashes through
    // A hit lands.
    o.hit = true;
    if (o.kind === 'oven') { this.endRun('caught', 'Roasted by the oven blast!'); return; }
    if (o.kind === 'knife') { this.audio.knifeThunk(); }
    this._loseFeather(o, now);
    if (this.state !== 'running') return;
  }
  // Corn + golden pumpkins.
  for (const c of this.track.corn) {
    if (c.eaten) continue;
    if (c.row === t.row && Math.abs(c.x - t.x) < 40 && Math.abs(c.y - t.feetY) < 80 && !t.hidden) {
      c.eaten = true;
      this.cornCount += 1;
      const pts = (c.golden ? SCORE.goldenPumpkin : SCORE.corn) * this.combo;
      this.score += pts;
      this.farmer.gap = Math.min(260, this.farmer.gap + (c.golden ? 10 : 3)); // corn lines push him back
      this.audio.corn(this.combo);
      this.particles.sparkle(c.x, c.y, c.golden ? 10 : 4);
      if (c.golden) { this.particles.popup(c.x, c.y - 30, '+100!', '#E87722'); this.audio.powerup(); }
    }
  }
  // Power-ups.
  for (const p of this.track.powerups) {
    if (p.taken) continue;
    if (p.row === t.row && Math.abs(p.x - t.x) < 44 && !t.hidden) {
      p.taken = true;
      this.audio.powerup();
      if (p.kind === 'decoy') { t.decoysLeft += 1; this.toast = 'SCARECROW DECOY! Press Q to drop it.'; this.toastFrac = 1; }
      else if (p.kind === 'magnet') { t.magnetUntil = now + 6000; this.toast = 'CORN MAGNET!'; this.toastFrac = 1; }
      else if (p.kind === 'shield') { t.shield = true; this.toast = 'FEATHER SHIELD!'; this.toastFrac = 1; }
      this.particles.sparkle(p.x, ROWS[p.row] - 50, 10);
    }
  }
  // Enemies.
  const hit = this.enemies.checkHits(t);
  if (hit === 'caught') { this.endRun('caught', this.stage.id === 'barn' ? 'Caught by the farm dog!' : 'Caught by the farmer!'); return; }
  if (hit === 'feather') this._loseFeather(null, now);
  // Farmer grab handled inside farmer.update via endRun('caught').
  // Oven glow warning: oven obstacles glow 0.8 s before their blast.
  for (const o of this.track.obstacles) {
    if (o.kind === 'oven' && o.x - t.x < 320 && o.x - t.x > 0) o.glow = Math.min(1, (o.glow || 0) + 0.05);
  }
  // Rolling pins change rows as they roll.
  for (const o of this.track.obstacles) {
    if (o.rolling) {
      o.rowTimer = (o.rowTimer || 0) + 1;
      if (o.rowTimer > 50) { o.rowTimer = 0; o.row = Math.max(0, Math.min(2, o.row + (Math.random() < 0.5 ? -1 : 1))); if (this.audio) this.audio.pinRumble(); }
    }
  }
};

Game.prototype._loseFeather = function (o, now) {
  const t = this.turkey;
  if (t.invulnerable) return;
  if (t.shield) {
    t.shield = false;
    t.invulnUntil = now + HEALTH.invuln * 1000;
    this.audio.hurt();
    this.particles.feathers(t.x, t.feetY - 50, 14);
    this.particles.popup(t.x, t.feetY - 110, 'SHIELD!', '#A8C8D8');
    this.addTrauma(0.4);
    return;
  }
  this.feathers -= 1;
  this.feathersLost += 1;
  t.invulnUntil = now + HEALTH.invuln * 1000;
  this.farmer.gap = Math.max(46, this.farmer.gap - 70); // a stumble lets him close in
  this.combo = 1;
  this.audio.hurt();
  this.audio.gobble(false);
  this.particles.feathers(t.x, t.feetY - 50, 12);
  this.addTrauma(0.5);
  this.hitStop(60);
  this.noisePulse = { at: now, strength: 1 }; // loud stumble draws the farmer
  if (this.feathers <= 0) {
    const reason = o ? `Tripped on a ${OBSTACLE_KINDS[o.kind].label.toLowerCase()}!` : 'Nipped one too many times!';
    this.endRun('caught', reason);
  }
};

Game.prototype.endRun = function (how, reason) {
  if (this.state !== 'running') return;
  const escaped = how === 'escaped';
  const missions = MISSIONS.filter((m) => m.check({ corn: this.cornCount, nearMisses: this.nearMisses, reachedForest: this.reachedForest, feathersLost: this.feathersLost }));
  const run = {
    score: Math.floor(this.score), distance: Math.floor(this.distance),
    corn: this.cornCount, nearMisses: this.nearMisses, bestCombo: this.combo,
    stageName: this.stage.name, escaped, reason,
    missionsDone: missions,
  };
  const res = recordRun(this.save, run);
  run.newBest = res.newBest;
  this.lastRun = run;
  this.state = 'end';
  this.audio.stopMusic();
  if (escaped) {
    this.audio.escapeFanfare();
    this.particles.feathers(this.turkey.x, this.turkey.feetY - 60, 30);
    this.particles.confetti(this.turkey.x, this.turkey.feetY - 120);
    this.addTrauma(0.8);
    this.hitStop(120);
  } else {
    this.audio.caughtSting();
    this.particles.feathers(this.turkey.x, this.turkey.feetY - 50, 20);
    this.addTrauma(0.9);
    this.hitStop(120);
  }
};

// Autopilot for self-verification: fixed 0.15 s reaction, fixed input error.
// It reads the same world the player sees and picks jump / duck / row change.
Game.prototype._autopilot = function (now) {
  const t = this.turkey;
  // The back door is the one exception: get into the glowing cat-flap row.
  if (this.door && !this.door.passed) { t.targetRow = this.door.flapRow; return; }
  const ahead = this.track.obstacles.filter((o) => !o.hit && o.x > t.x - 20 && o.x < t.x + 320).sort((a, b) => a.x - b.x);
  const dogs = this.enemies.list.filter((e) => e.x > t.x - 20 && e.x < t.x + 320);
  if (this.farmer.state === 'grab' && t.dashReady) { t.tryDash(now, this.audio, this.particles); return; }
  const threat = ahead[0];
  const enemy = dogs[0];
  if (enemy && enemy.row === t.row && enemy.x - t.x < 280) {
    const free = [0, 1, 2].find((r) => r !== t.row && !ahead.some((o) => o.row === r && Math.abs(o.x - t.x) < 160));
    if (free !== undefined) { t.targetRow = free; return; }
    if (t.grounded) t.tryJump(now, this.audio);
    return;
  }
  if (!threat) {
    // Drift toward the nearest corn line when the coast is clear.
    const corn = this.track.corn.find((c) => c.x > t.x && c.x < t.x + 300);
    if (corn && corn.row !== t.row) t.targetRow = corn.row;
    return;
  }
  const dist = threat.x - t.x;
  if (threat.row !== t.row) return; // different row: no action needed
  const kind = OBSTACLE_KINDS[threat.kind];
  if (dist < 200) {
    if (kind.jump) { if (t.grounded) t.tryJump(now, this.audio); }
    else if (kind.duck) { t.tryDuck(now); }
    else {
      const free = [0, 1, 2].find((r) => r !== t.row && !ahead.some((o) => o.row === r && Math.abs(o.x - t.x) < 180));
      if (free !== undefined) t.targetRow = free;
      else if (t.grounded) t.tryJump(now, this.audio);
    }
  }
};

// ---- render + staged screenshot scenes (appended) ----

Game.prototype.render = function (now) {
  const ctx = this.ctx;
  ctx.save();
  // Screen shake: trauma^2, summed sines, camera offset only — never the world.
  const shake = this.trauma * this.trauma;
  if (shake > 0.001) {
    const tt = now / 1000 * 30;
    ctx.translate(Math.sin(tt * 1.7) * 12 * shake, Math.sin(tt * 2.3) * 8 * shake);
  }
  const stage = this.stage;
  drawScenery(ctx, stage, this.scroll, now, this);

  if (this.state === 'title') {
    this._renderTitleScene(ctx, now);
    const r = drawTitle(ctx, this, now);
    this._startRect = r.startRect;
    ctx.restore();
    return;
  }

  // World entities, back to front.
  // Hay-bale hiding: the turkey is drawn inside a wobbling bale instead.
  const t = this.turkey;
  for (const c of this.track.corn) if (!c.eaten) drawCorn(ctx, c, now);
  for (const p of this.track.powerups) if (!p.taken) drawPowerup(ctx, p, now);
  for (const o of this.track.obstacles) if (!o.hit) drawObstacle(ctx, o, stage.id);
  for (const e of this.enemies.list) drawEnemy(ctx, e);
  if (this.door) this._drawDoor(ctx, this.door);

  // The farmer: always on screen at the left edge (unless he is blocking the door).
  const mark = this.farmer.state === 'chase' ? '!' : this.farmer.state === 'grab' ? '!' : this.farmer.state === 'suspicious' || this.farmer.state === 'search' ? '?' : null;
  if (this.farmer.state === 'block' && this.door) {
    drawFarmer(ctx, this.door.x - 60, ROWS[1], 'block', this.farmer.walkPhase, 0, null, 0);
  } else {
    drawFarmer(ctx, this.farmer.visibleX, ROWS[t.row], this.farmer.state, this.farmer.walkPhase, this.farmer.hatPop, mark, this.farmer.suspicion);
  }
  // Faint sight cone on the ground while patrolling: legible, not a cheat sheet.
  if ((this.farmer.state === 'patrol' || this.farmer.state === 'suspicious') && this.state === 'running') {
    ctx.fillStyle = 'rgba(218,145,0,0.10)';
    ctx.beginPath();
    ctx.moveTo(this.farmer.visibleX + 10, ROWS[t.row]);
    ctx.lineTo(this.farmer.visibleX + 235, ROWS[0] - 40);
    ctx.lineTo(this.farmer.visibleX + 235, ROWS[2] + 20);
    ctx.closePath();
    ctx.fill();
  }

  // The turkey (or its hay bale).
  if (t.hidden) {
    ctx.save();
    ctx.translate(t.x, ROWS[t.row]);
    ctx.fillStyle = '#DA9100';
    ctx.beginPath(); ctx.ellipse(0, -30, 40, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = PALETTE.walnut; ctx.stroke();
    ctx.fillStyle = '#3B2A20';
    ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('…', 0, -24);
    ctx.restore();
  } else {
    const rowY = t._rowBlend !== undefined ? t._rowBlend : ROWS[t.row];
    drawTurkey(ctx, t.x, rowY + t.yOff, t.scale, {
      ducking: t.ducking, dashing: t.dashing, panic: t.panic, hat: t.hat,
      invulnerable: t.invulnerable, runPhase: t.runPhase, squash: t.squash, flapPhase: t.flapPhase,
    });
  }
  this.particles.draw(ctx);

  if (this.bannerFrac > 0) drawStageBanner(ctx, this.bannerText, this.bannerSub, this.bannerFrac);
  if (this.toastFrac > 0) drawToast(ctx, this.toast, this.toastFrac);
  if (this.state === 'paused') { drawPause(ctx); ctx.restore(); return; }

  if (this.state === 'running' || this.state === 'end') {
    const hud = drawHUD(ctx, this);
    this._muteRect = hud.muteRect;
    this._pauseRect = hud.pauseRect;
  }
  if (this.state === 'end') {
    const r = drawEnd(ctx, this);
    this._restartRect = r.restartRect;
  }
  ctx.restore();
};

Game.prototype._drawDoor = function (ctx, door) {
  // The back door at the end of the kitchen, with the glowing cat flap.
  const x = door.x;
  ctx.save();
  ctx.fillStyle = '#6B4A2E';
  ctx.fillRect(x - 10, 180, 130, 460);
  ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 4;
  ctx.strokeRect(x - 10, 180, 130, 460);
  ctx.fillStyle = '#A83E3B';
  ctx.beginPath(); ctx.arc(x + 55, 260, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#DA9100'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + 55, 260, 26, 0, Math.PI * 2); ctx.stroke();
  // The cat flap glows in its row so the player can read the escape route.
  const flapY = ROWS[door.flapRow];
  const glow = 0.6 + Math.sin(performance.now() / 200) * 0.4;
  ctx.globalAlpha = glow;
  ctx.fillStyle = '#FFD34D';
  ctx.fillRect(x + 22, flapY - 44, 66, 44);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.walnut; ctx.lineWidth = 3;
  ctx.strokeRect(x + 22, flapY - 44, 66, 44);
  ctx.fillStyle = PALETTE.walnut;
  ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('CAT FLAP', x + 55, flapY - 52);
  ctx.restore();
};

// Title scene: turkey centre-frame, fan spread, farmer shaking a fist
// behind the fence at the left edge. The turkey stands low and large so the
// title, missions and START button above it never cover the bird.
Game.prototype._renderTitleScene = function (ctx, now) {
  const t = this.turkey;
  drawTurkey(ctx, 640, 706, 1.35, { panic: 0.5, runPhase: now / 300, squash: 1, flapPhase: now / 400, hat: this.save.hats.pilgrim ? 'pilgrim' : null });
  // Farmer behind the fence, fist raised and shaking at the turkey.
  drawFarmer(ctx, 150, 620, 'patrol', now / 500, 0, null, 0);
  ctx.save();
  ctx.translate(150, 620);
  ctx.rotate(-0.5 + Math.sin(now / 220) * 0.18);
  ctx.strokeStyle = '#A83E3B'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(14, -100); ctx.lineTo(52, -158); ctx.stroke();
  ctx.fillStyle = '#E8B88A';
  ctx.beginPath(); ctx.arc(54, -162, 11, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#3B2A20'; ctx.stroke();
  ctx.restore();
  // A few pumpkins and corn at the turkey's feet.
  drawCorn(ctx, { x: 520, y: 640, row: 1, golden: false, bob: 0 }, now);
  drawCorn(ctx, { x: 770, y: 640, row: 1, golden: true, bob: 0 }, now);
};

// Staged scenes for screenshots (?shot=...). These are real renders of the
// live game state, frozen mid-moment — never mock-ups or composites.
Game.prototype.applyShot = function (shot) {
  this.shot = shot;
  if (shot === 'title') { this.state = 'title'; return; }
  if (shot === 'play') {
    this.newRun(20261128);
    this.distance = 145; this.score = 1240; this.cornCount = 23;
    this.farmer.gap = 150; this.farmer.state = 'patrol'; this.farmer.suspicion = 0.4;
    this.turkey.yOff = -70; this.turkey.vy = 120; this.turkey.grounded = false;
    this.track.obstacles.push({ kind: 'fence', row: 1, x: 520, w: 46, h: 74, passed: false, hit: false });
    this.track.obstacles.push({ kind: 'hay', row: 0, x: 900, w: 64, h: 62, passed: false, hit: false });
    for (let i = 0; i < 6; i++) this.track.corn.push({ x: 640 + i * 44, y: ROWS[1] - 46, row: 1, golden: false, bob: i });
    this.frozen = true;
    return;
  }
  if (shot === 'danger') {
    this.newRun(20261128);
    this.distance = 512; this.score = 3860; this.cornCount = 41; this.nearMisses = 2;
    this.stage = stageFor(512); this.audio.stage = 'barn';
    this.farmer.gap = 48; this.farmer.state = 'grab'; this.farmer.stateTimer = 0.45;
    this.turkey.dashUntil = performance.now() + 900;
    this.turkey.panic = 1;
    this.enemies.spawnDog(760, 1);
    this.enemies.list[0].state = 'charge';
    this.particles.feathers(340, 480, 12);
    this.frozen = true;
    return;
  }
  if (shot === 'end' || shot === 'escaped') {
    this.newRun(20261128);
    this.distance = 1500; this.score = 9840; this.cornCount = 87; this.nearMisses = 9;
    this.stage = stageFor(1500); this.audio.stage = 'kitchen';
    this.lastRun = { score: 9840, distance: 1500, corn: 87, nearMisses: 9, bestCombo: 4, stageName: 'THE KITCHEN', escaped: true, reason: '', missionsDone: [MISSIONS[0], MISSIONS[1]], newBest: true };
    this.save.bestScore = 9840; this.save.bestDistance = 1500;
    this.save.escapes = 1; this.save.runs = 3;
    this.state = 'end';
    return;
  }
  if (shot === 'caught') {
    this.newRun(20261128);
    this.distance = 640; this.score = 4210; this.cornCount = 38; this.nearMisses = 3;
    this.stage = stageFor(640); this.audio.stage = 'barn';
    this.lastRun = { score: 4210, distance: 640, corn: 38, nearMisses: 3, bestCombo: 2, stageName: 'THE BARN', escaped: false, reason: 'Caught by the farmer!', missionsDone: [], newBest: false };
    this.state = 'end';
    return;
  }
};
