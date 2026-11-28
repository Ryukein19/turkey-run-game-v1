// Dusk Flight Through the Woods — the game itself: loop, states, input,
// collisions, scoring, the oven, the back door, and the render order.
// One file owns the loop; the turkey, the farmer, the animals, the
// patterns, the scenery, the particles, the sound and the HUD each own
// their own job in their own file.

import { VIEW, TUNING, STAGES, stageAt, speedAt, spawnIntervalAt, MISSIONS, CAUGHT_LINES, POWERUPS, DOOR_APPROACH } from './config.js';
import { Turkey } from './turkey.js';
import { Farmer } from './farmer.js';
import { Hawk, Dog } from './animals.js';
import { PatternGenerator, drawObstacle, drawPickup, drawCover } from './obstacles.js';
import { drawStageBackground, drawForegroundProps, drawBackDoor } from './stages.js';
import { ParticlePool, Juice } from './particles.js';
import { SoundBank } from './sound.js';
import { drawHUD, drawTitle, drawEndScreen, drawPaused, drawBigButton } from './hud.js';
import { loadBest, saveRunResult, dailySeed, makeSeededRandom } from './storage.js';
import { applyShotMode, Autopilot } from './shots.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = 'title';        // title | run | caught | escaped | paused
    this.time = 0;
    this.worldX = 0;
    this.distance = 0;
    this.score = 0;
    this.corn = 0;
    this.nearMiss = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.speed = TUNING.baseSpeed;
    this.stage = STAGES[0];
    this.bannerText = '';
    this.bannerHint = '';
    this.bannerTimer = 0;
    this.turkey = new Turkey();
    this.farmer = new Farmer();
    this.hawk = new Hawk();
    this.animals = [];
    this.obstacles = [];
    this.pickups = [];
    this.covers = [];
    this.generator = new PatternGenerator(this);
    this.particles = new ParticlePool();
    this.juice = new Juice();
    this.sound = new SoundBank();
    this.best = loadBest();
    this.missions = MISSIONS;
    this.missionsCompleted = [];
    this.muted = false;
    this.endKind = null;
    this.caughtLine = '';
    this.newBest = false;
    this.ovenTimer = 6;
    this.ovenWarning = null;
    this.ovenBlast = null;
    this.decoyActive = 0;
    this.decoyX = 0;
    this.noisePulseActive = false;
    this.noisePulseX = 0;
    this.nearCover = false;
    this.nearCoverSpot = null;
    this.hoverStart = false;
    this.hoverRestart = false;
    this.pumpkinTimer = 20;
    this.daily = false;
    this.autopilot = null;
    this.lastTime = 0;
    this.fpsGuard = 0;

    const params = new URLSearchParams(location.search);
    this.shotMode = applyShotMode(this, params);
    if (params.get('auto') === '1') {
      this.autopilot = new Autopilot(this);
      this.startRun();
    }
    if (params.get('daily') === '1') {
      this.daily = true;
      this.generator.setSeeded(makeSeededRandom(dailySeed()));
    }
    window.__game = this; // headless self-verification reads this
  }

  get groundY() { return VIEW.GROUND_Y; }

  groundYForLane(lane) {
    return VIEW.GROUND_Y + [0, -64, -128][lane];
  }

  coverAt(x, lane) {
    for (const c of this.covers) {
      if (c.lane === lane && Math.abs(c.x - x) < c.w / 2) return c;
    }
    return null;
  }

  spawnInterval() {
    return spawnIntervalAt(this.distance);
  }

  startRun() {
    this.state = 'run';
    this.time = 0;
    this.worldX = 0;
    this.distance = 0;
    this.score = 0;
    this.corn = 0;
    this.nearMiss = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.speed = TUNING.baseSpeed;
    this.stage = STAGES[0];
    this.turkey.reset();
    this.farmer.reset();
    this.hawk = new Hawk();
    this.animals = [];
    this.obstacles = [];
    this.pickups = [];
    this.covers = [];
    this.ovenTimer = 6;
    this.ovenWarning = null;
    this.ovenBlast = null;
    this.decoyActive = 0;
    this.missionsCompleted = [];
    this.newBest = false;
    this.pumpkinTimer = 20;
    this.showBanner(this.stage);
    this.sound.ensure();
    this.sound.startMusic();
    this.sound.gobble(false);
  }

  showBanner(stage) {
    this.bannerText = stage.banner;
    this.bannerHint = stage.hint;
    this.bannerTimer = 2.2;
    this.sound.stageBanner();
  }

  updateStage(force) {
    const next = stageAt(this.distance);
    if (next !== this.stage || force) {
      this.stage = next;
      if (!force) this.showBanner(next);
    }
  }

  noisePulse(x, strength) {
    this.noisePulseX = x;
    this.noisePulseActive = true;
    setTimeout(() => { this.noisePulseActive = false; }, 120);
    void strength;
  }

  // A feather is lost to the environment: one feather, 1.2 s of
  // invulnerability, a feather burst. A shield absorbs it instead.
  // Every hit is logged with the full context, so the death list tells
  // us which rule to fix.
  hurtTurkey(cause, detail) {
    const t = this.turkey;
    if (t.invulnerable > 0 || t.dashTimer > 0 || this.state !== 'run') return;
    this.hitLog = this.hitLog || [];
    this.hitLog.push({
      cause, detail: detail || '', distance: Math.floor(this.distance),
      time: +this.time.toFixed(2), turkeyY: Math.floor(t.y), lane: t.lane,
      grounded: t.grounded, sliding: t.sliding, speed: Math.floor(this.speed),
      feathersLeft: t.feathers - (t.shield ? 0 : 1),
    });
    if (this.hitLog.length > 20) this.hitLog.shift();
    if (t.shield) {
      t.shield = false;
      t.invulnerable = TUNING.invulnerableAfterHit;
      this.juice.feedback('medium', t.x, 520, this);
      this.juice.pop('SHIELD!', t.x, 460, '#F6D9A8', true);
      this.sound.powerUp();
      return;
    }
    t.feathers--;
    t.invulnerable = TUNING.invulnerableAfterHit;
    this.combo = 1;
    this.juice.feedback('medium', t.x, 520, this);
    this.juice.pop('-1 FEATHER', t.x, 460, '#7B1E2B', true);
    this.sound.caughtSting();
    if (t.feathers <= 0) {
      this.endRun(cause);
    }
  }

  endRun(kind) {
    if (this.state !== 'run') return;
    const escaped = kind === 'escaped';
    this.state = escaped ? 'escaped' : 'caught';
    this.endKind = escaped ? 'escaped' : 'caught';
    if (!escaped) this.caughtLine = CAUGHT_LINES[kind] || 'Caught by the farmer!';
    this.sound.setChaseMode(false);
    this.sound.stopMusic();
    if (escaped) {
      this.sound.fanfare();
      this.juice.feedback('large', this.turkey.x, 520, this);
    } else {
      this.sound.caughtSting();
      this.juice.feedback('large', this.turkey.x, 520, this);
    }
    // Missions: checked against this run's own stats.
    const done = [];
    if (this.corn >= 40) done.push('corn40');
    if (this.nearMiss >= 3) done.push('near3');
    if (this.distance >= 700 && this.turkey.feathers === 3) done.push('cleanForest');
    this.missionsCompleted = done.map(id => MISSIONS.find(m => m.id === id).text);
    const saved = saveRunResult({
      score: this.score,
      distance: Math.floor(this.distance),
      corn: this.corn,
      escaped,
      missionsCompleted: done,
    });
    this.newBest = saved.newBest;
    this.best = saved.best;
  }

  update(dt) {
    this.time += dt;
    this.particles.update(dt);
    this.juice.update(dt * this.juice.timeScale, dt);
    if (this.state === 'title' || this.state === 'caught' || this.state === 'escaped') {
      this.particles.update(dt);
      return;
    }
    if (this.state !== 'run') return;
    const t = this.turkey;
    const scaledDt = dt * this.juice.timeScale;
    if (scaledDt <= 0) return;

    // In a composed screenshot scene the world holds still: the scene is
    // the composition, and the game renders it frozen.
    if (this.shotMode) return;
    this.bannerTimer = Math.max(0, this.bannerTimer - scaledDt);

    // Speed: eased curve, creep and dash multiply the scroll.
    const base = speedAt(this.distance);
    this.speed = base * t.speedFactor();
    this.worldX += this.speed * scaledDt;
    this.distance += this.speed * scaledDt * TUNING.metresPerUnit;
    this.score += Math.floor(this.speed * scaledDt * TUNING.metresPerUnit * 0.1);
    this.updateStage(false);

    // Combo decays if nothing is collected for a while.
    this.comboTimer -= scaledDt;
    if (this.comboTimer <= 0 && this.combo > 1) this.combo = 1;

    t.update(scaledDt, this);
    this.farmer.perceive(this, scaledDt);
    this.farmer.update(scaledDt, this);
    this.hawk.update(scaledDt, this);
    this.generator.update(scaledDt);

    // Scroll everything with the world.
    const scroll = this.speed * scaledDt;
    for (const o of this.obstacles) o.x -= scroll;
    for (const p of this.pickups) p.x -= scroll;
    for (const c of this.covers) c.x -= scroll;
    for (const a of this.animals) a.x -= scroll * 0.4; // animals hold their ground a little
    if (this.ovenWarning) this.ovenWarning.x -= scroll;
    if (this.ovenBlast) this.ovenBlast.x -= scroll;

    // The oven: a glow warning, then a heat blast that ends the run.
    if (this.ovenWarning) {
      this.ovenWarning.timer -= scaledDt;
      if (this.ovenWarning.timer <= 0) {
        this.ovenBlast = { lane: this.ovenWarning.lane, timer: 0.7, x: this.ovenWarning.x };
        this.ovenWarning = null;
        this.sound.ovenBlast();
        this.particles.embers(this.ovenBlast.x, 480, 16);
        this.juice.addTrauma(0.4);
      }
    }
    if (this.ovenBlast) {
      this.ovenBlast.timer -= scaledDt;
      if (this.ovenBlast.timer <= 0) this.ovenBlast = null;
      else if (t.lane === this.ovenBlast.lane && t.y > -50 && !t.hidden && Math.abs(t.x - this.ovenBlast.x) < 90) {
        this.endRun('oven');
        return;
      }
    }

    // Golden pumpkins appear in risky spots on a slow timer.
    this.pumpkinTimer -= scaledDt;
    if (this.pumpkinTimer <= 0) {
      this.pumpkinTimer = 22 + Math.random() * 10;
      this.generator.emitPumpkin();
    }

    // Corn magnet pulls kernels in.
    if (t.magnetTimer > 0) {
      for (const p of this.pickups) {
        if (p.kind !== 'corn' || p.taken) continue;
        if (Math.abs(p.x - t.x) < 220) p.x += (t.x - p.x) * Math.min(1, scaledDt * 8);
      }
    }

    // Cover: are we in it, and can we hide?
    const cover = this.coverAt(t.x, t.lane);
    this.nearCover = !!cover && !t.hidden;
    this.nearCoverSpot = cover;

    // Pickups.
    for (const p of this.pickups) {
      if (p.taken) continue;
      if (Math.abs(p.x - t.x) < 40 && p.lane === t.lane && t.y > -60) {
        p.taken = true;
        this.collectPickup(p);
      }
    }

    // Obstacles: hits, near-misses, and the dog/fox pincer.
    for (const o of this.obstacles) {
      if (o.hitsTurkey(this)) {
        this.hurtTurkey('obstacle', o.kind + '@' + Math.floor(o.x));
        o.passed = true;
      } else if (o.nearMiss(this)) {
        this.nearMiss++;
        this.combo = Math.min(TUNING.comboCap, this.combo + 1);
        this.comboTimer = 4;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.score += TUNING.nearMissBonus * this.combo;
        this.juice.pop('CLOSE! +' + TUNING.nearMissBonus * this.combo, t.x + 40, 460, '#F6D9A8', false);
        this.sound.nearMiss();
        this.particles.featherBurst(t.x, 520, 4);
      }
      if (!o.passed && o.x < t.x - 60) o.passed = true;
    }
    for (const a of this.animals) {
      a.update(scaledDt, this);
      if (a.hitsTurkey && a.hitsTurkey(this)) {
        if (a instanceof Dog) this.endRun('dog');
        else this.hurtTurkey('fox');
      }
    }

    // The back door: at 1500 m the farmer blocks it. Slip through the cat
    // flap in the low lane, or dash past his wind-up.
    if (this.distance >= TUNING.escapeDistance - 60 && this.farmer.state !== 'grab') {
      this.farmer.gap = Math.max(90, this.farmer.gap - 120 * scaledDt);
    }
    if (this.distance >= TUNING.escapeDistance) {
      if (t.lane === 0 || t.dashTimer > 0) {
        this.endRun('escaped');
        return;
      }
      this.endRun('door');
      return;
    }

    // Cull anything far behind.
    this.obstacles = this.obstacles.filter(o => o.x > -160);
    this.pickups = this.pickups.filter(p => !p.taken && p.x > -120);
    this.covers = this.covers.filter(c => c.x > -200);
    this.animals = this.animals.filter(a => a.state !== 'pass' && a.state !== 'done' && a.x > -200);

    if (this.autopilot) this.autopilot.update(scaledDt);
  }

  collectPickup(p) {
    const t = this.turkey;
    if (p.kind === 'corn') {
      this.corn++;
      const pts = TUNING.cornPoints * this.combo;
      this.score += pts;
      this.comboTimer = 4;
      this.sound.corn(this.combo);
      this.particles.sparkle(p.x, this.groundYForLane(p.lane) - 20, '#DA9100');
    } else if (p.kind === 'pumpkin') {
      this.corn += 5;
      this.score += TUNING.pumpkinPoints * this.combo;
      this.combo = Math.min(TUNING.comboCap, this.combo + 2);
      this.comboTimer = 5;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.sound.pumpkin();
      this.juice.pop('GOLDEN PUMPKIN +' + TUNING.pumpkinPoints * this.combo, t.x + 60, 440, '#DA9100', true);
      this.particles.sparkle(p.x, this.groundYForLane(p.lane) - 20, '#E87722');
    } else if (p.kind === 'shield') {
      t.shield = true;
      this.sound.powerUp();
      this.juice.pop('FEATHER SHIELD', t.x, 460, '#F6D9A8', true);
    } else if (p.kind === 'magnet') {
      t.magnetTimer = 6;
      this.sound.powerUp();
      this.juice.pop('CORN MAGNET', t.x, 460, '#DA9100', true);
    } else if (p.kind === 'decoy') {
      t.decoy = true;
      this.sound.powerUp();
      this.juice.pop('SCARECROW DECOY — Q', t.x, 460, '#8A9A73', true);
    } else if (p.kind === 'hide') {
      t.hideCharges = Math.min(3, t.hideCharges + 1);
      this.sound.powerUp();
      this.juice.pop('+1 HIDE', t.x, 460, '#C96F32', true);
    } else if (p.kind === 'dash') {
      t.dashCooldown = 0;
      this.sound.powerUp();
      this.juice.pop('DASH READY', t.x, 460, '#E87722', true);
    }
  }

  dropDecoy() {
    const t = this.turkey;
    if (!t.decoy || this.state !== 'run') return;
    t.decoy = false;
    this.decoyActive = 4.5;
    this.decoyX = t.x + 120;
    this.farmer.suspicion = 0;
    this.farmer.changeState('chase', this);
    this.sound.powerUp();
    this.juice.pop('DECOY!', this.decoyX, 460, '#8A9A73', true);
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    // Camera shake: offset the camera, never the world objects.
    const sh = this.juice.shakeOffset();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.rot);

    if (this.state === 'title') {
      drawTitle(ctx, this, this.time);
      ctx.restore();
      return;
    }
    if (this.state === 'caught' || this.state === 'escaped') {
      drawEndScreen(ctx, this, this.time);
      ctx.restore();
      return;
    }

    drawStageBackground(ctx, this, this.time);
    drawForegroundProps(ctx, this);

    // The lantern cone is drawn on the ground before the characters, so
    // the turkey and the farmer stand inside the light.
    this.farmer.drawCone(ctx, VIEW.GROUND_Y);

    // Cover spots, then the back door when the kitchen ends.
    for (const c of this.covers) drawCover(ctx, c, VIEW.GROUND_Y, [0, -64, -128][c.lane], this.time);
    // The back door: it slides in with the world and meets the turkey at
    // exactly 1500 m, so the door's x is a function of the distance left.
    if (this.distance >= TUNING.escapeDistance - DOOR_APPROACH) {
      drawBackDoor(ctx, this, 300 + (TUNING.escapeDistance - this.distance) / TUNING.metresPerUnit);
    }

    // The oven warning and blast, drawn on the ground in the kitchen.
    if (this.ovenWarning) {
      const gy = this.groundYForLane(this.ovenWarning.lane);
      const pulse = 0.4 + Math.sin(this.time * 14) * 0.25;
      ctx.fillStyle = 'rgba(232, 119, 34, ' + pulse + ')';
      ctx.beginPath(); ctx.ellipse(this.ovenWarning.x, gy + 4, 70, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#E87722';
      ctx.font = '900 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('OVEN!', this.ovenWarning.x, gy - 70);
    }
    if (this.ovenBlast) {
      const gy = this.groundYForLane(this.ovenBlast.lane);
      const grad = ctx.createLinearGradient(0, gy - 180, 0, gy);
      grad.addColorStop(0, 'rgba(255, 180, 60, 0.85)');
      grad.addColorStop(1, 'rgba(232, 119, 34, 0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(this.ovenBlast.x - 60, gy - 180, 120, 180);
    }

    // The scarecrow decoy, if dropped.
    if (this.decoyActive > 0) {
      const gy = this.groundYForLane(this.turkey.lane);
      ctx.save();
      ctx.translate(this.decoyX, gy);
      ctx.fillStyle = '#8A9A73';
      ctx.fillRect(-6, -90, 12, 90);
      ctx.beginPath(); ctx.moveTo(-34, -70); ctx.lineTo(34, -70); ctx.stroke();
      ctx.fillStyle = '#C96F32';
      ctx.beginPath(); ctx.arc(0, -96, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#DA9100';
      ctx.beginPath(); ctx.moveTo(-14, -104); ctx.lineTo(14, -104); ctx.lineTo(0, -116); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Pickups, obstacles, animals, hawk, farmer, turkey — back to front.
    for (const p of this.pickups) drawPickup(ctx, p, VIEW.GROUND_Y, [0, -64, -128][p.lane], this.time);
    for (const o of this.obstacles) drawObstacle(ctx, o, VIEW.GROUND_Y, [0, -64, -128][o.lane]);
    for (const a of this.animals) a.draw(ctx, VIEW.GROUND_Y, [0, -64, -128][a.lane]);
    this.hawk.draw(ctx, this);
    this.farmer.draw(ctx, VIEW.GROUND_Y, this.time);
    this.turkey.draw(ctx, VIEW.GROUND_Y, this.time);
    this.particles.draw(ctx);
    this.juice.drawPops(ctx);

    // A red vignette pulses when the farmer is close behind.
    if (this.farmer.gap < 170 && this.state === 'run') {
      const a = (1 - this.farmer.gap / 170) * 0.22 * (0.7 + Math.sin(this.time * 8) * 0.3);
      const vg = ctx.createRadialGradient(640, 360, 260, 640, 360, 720);
      vg.addColorStop(0, 'rgba(123, 30, 43, 0)');
      vg.addColorStop(1, 'rgba(123, 30, 43, ' + a + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VIEW.W, VIEW.H);
    }

    // Flash overlay for big hits.
    if (this.juice.flash > 0) {
      ctx.fillStyle = this.juice.flashColor;
      ctx.globalAlpha = this.juice.flash * 0.5;
      ctx.fillRect(0, 0, VIEW.W, VIEW.H);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
    drawHUD(ctx, this);
    if (this.state === 'paused') drawPaused(ctx, this);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000 || 0.016);
    this.lastTime = now;
    if (this.state !== 'paused') this.update(dt);
    this.render();
    requestAnimationFrame((n) => this.loop(n));
  }

  // Input: keyboard for play, mouse for buttons. Every action answers at
  // once — jump buffering and the coyote window make the timing fair.
  bindInput() {
    const canvas = this.canvas;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key;
      if (k === 'm' || k === 'M') { this.toggleMute(); return; }
      if (this.state === 'title') {
        if (k === ' ' || k === 'Enter') { e.preventDefault(); this.startRun(); }
        return;
      }
      if (this.state === 'caught' || this.state === 'escaped') {
        if (k === 'r' || k === 'R' || k === ' ') { e.preventDefault(); this.startRun(); }
        return;
      }
      if (k === 'p' || k === 'P' || k === 'Escape') {
        this.state = this.state === 'paused' ? 'run' : 'paused';
        return;
      }
      if (this.state === 'paused') {
        if (k === 'r' || k === 'R') this.startRun();
        return;
      }
      const t = this.turkey;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') t.moveLane(-1);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') t.moveLane(1);
      else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { e.preventDefault(); t.tryJump(); t.flapHeld = true; }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') t.trySlide();
      else if (k === 'Shift') t.creeping = true;
      else if (k === 'x' || k === 'X') {
        if (t.tryDash()) { this.sound.flap(true); this.particles.featherBurst(t.x - 30, 540, 6); }
      } else if (k === 'e' || k === 'E') {
        if (this.nearCoverSpot && t.tryHide(this.nearCoverSpot)) {
          this.sound.hidePoof();
          this.farmer.changeState('search', this);
          this.farmer.suspicion = Math.max(0, this.farmer.suspicion - 0.4);
        }
      } else if (k === 'q' || k === 'Q') this.dropDecoy();
      else if (k === 'r' || k === 'R') this.startRun();
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Shift') this.turkey.creeping = false;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.turkey.flapHeld = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = (e.clientX - r.left) * (VIEW.W / r.width);
      const my = (e.clientY - r.top) * (VIEW.H / r.height);
      this.hoverStart = mx > VIEW.W / 2 - 150 && mx < VIEW.W / 2 + 150 && my > 500 && my < 564;
      this.hoverRestart = mx > VIEW.W / 2 - 150 && mx < VIEW.W / 2 + 150 && my > 440 && my < 504;
    });
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = (e.clientX - r.left) * (VIEW.W / r.width);
      const my = (e.clientY - r.top) * (VIEW.H / r.height);
      this.sound.ensure();
      if (this.state === 'title' && this.hoverStart) { this.sound.click(); this.startRun(); return; }
      if ((this.state === 'caught' || this.state === 'escaped') && this.hoverRestart) { this.sound.click(); this.startRun(); return; }
      // Mute and pause buttons, top centre.
      if (mx > VIEW.W / 2 - 130 && mx < VIEW.W / 2 - 74 && my > 14 && my < 44) { this.toggleMute(); return; }
      if (mx > VIEW.W / 2 - 66 && mx < VIEW.W / 2 - 10 && my > 14 && my < 44) {
        if (this.state === 'run') this.state = 'paused';
        else if (this.state === 'paused') this.state = 'run';
        return;
      }
      if (this.state === 'run') this.turkey.tryJump();
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    this.sound.ensure();
    this.sound.setMuted(this.muted);
  }
}

export function boot() {
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  game.bindInput();
  // Report script errors into the document title so a headless check can
  // see them without a console.
  window.addEventListener('error', (e) => {
    document.title = 'ERR: ' + (e.message || 'unknown');
  });
  requestAnimationFrame((n) => game.loop(n));
  return game;
}
