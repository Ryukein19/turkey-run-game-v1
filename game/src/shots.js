// Screenshot and autopilot hooks: a ?shot= parameter composes a real
// scene from the game's own code — title, mid-run, danger moment, or an
// end screen — so the screenshots are renders of the game itself, never
// mock-ups. ?auto=1 runs a simple model player for self-verification.

import { Obstacle, Pickup, CoverSpot } from './obstacles.js';
import { Dog, Fox } from './animals.js';

export function applyShotMode(game, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  game.sound.setMuted(true);
  if (shot === 'title') {
    game.state = 'title';
    return true;
  }
  if (shot === 'play') {
    startComposedRun(game, 452);
    // Creeping through tall corn at dusk, lantern cone sweeping ahead,
    // suspicion half-full.
    game.turkey.creeping = true;
    game.turkey.panic = 0.45;
    game.farmer.suspicion = 0.52;
    game.farmer.gap = 240;
    game.farmer.state = 'suspicious';
    game.covers.push(new CoverSpot('cornrow', 260, 0));
    game.covers.push(new CoverSpot('cornrow', 430, 0));
    game.covers.push(new CoverSpot('cornrow', 600, 0));
    game.obstacles.push(new Obstacle('fence', 900, 1));
    game.obstacles.push(new Obstacle('bale', 1050, 2));
    for (let i = 0; i < 6; i++) game.pickups.push(new Pickup('corn', 620 + i * 32, 0));
    game.pickups.push(new Pickup('pumpkin', 980, 2));
    game.score = 1240;
    game.corn = 23;
    game.combo = 3;
    return true;
  }
  if (shot === 'danger') {
    startComposedRun(game, 1250);
    // The kitchen at full danger: the farmer in chase behind the turkey,
    // a carving knife standing mid-screen in the turkey's lane, and the
    // oven open — its warning ellipse and OVEN! label on the floor ahead,
    // a heat-blast column rising beside the glowing oven prop.
    game.turkey.dashTimer = 1.0;
    game.turkey.dashCooldown = 4;
    game.turkey.panic = 0.9;
    game.farmer.suspicion = 1;
    game.farmer.state = 'chase';
    game.farmer.gap = 150;
    game.obstacles.push(new Obstacle('knife', 660, 0));
    game.obstacles.push(new Obstacle('pin', 980, 1));
    game.obstacles.push(new Obstacle('pot', 1150, 2));
    // Staged together on purpose: in live play a warning converts into a
    // blast when its timer expires, but shotMode freezes the world, so
    // both stay visible here — the warning in the middle lane, the blast
    // column in the back lane beside the glowing oven prop.
    game.ovenWarning = { lane: 1, timer: 0.8, x: 850 };
    game.ovenBlast = { lane: 2, timer: 0.7, x: 1010 };
    for (let i = 0; i < 5; i++) game.pickups.push(new Pickup('corn', 480 + i * 32, 1));
    game.score = 3120;
    game.corn = 47;
    game.combo = 4;
    game.particles.featherBurst(300, 540, 12);
    return true;
  }
  if (shot === 'escaped') {
    startComposedRun(game, 1500);
    game.endRun('escaped');
    game.score = 5120;
    game.corn = 58;
    game.nearMiss = 5;
    game.bestCombo = 5;
    game.distance = 1500;
    game.newBest = true;
    return true;
  }
  if (shot === 'caught') {
    startComposedRun(game, 640);
    game.turkey.feathers = 0;
    game.endRun('farmer');
    game.score = 1870;
    game.corn = 19;
    game.nearMiss = 2;
    game.bestCombo = 3;
    game.distance = 640;
    return true;
  }
  return false;
}

function startComposedRun(game, distance) {
  game.startRun();
  game.distance = distance;
  game.worldX = distance / 0.045;
  game.updateStage(true);
  game.showBanner(game.stage);
  game.obstacles = [];
  game.pickups = [];
  game.covers = [];
  game.animals = [];
}

// A frozen model player for self-verification: fixed reaction time, fixed
// input error. It records where runs die rather than just the score, so
// the death list tells us which rule to fix.
export class Autopilot {
  constructor(game) {
    this.game = game;
    this.reactTimer = 0;
    this.deaths = [];
    this.runs = 0;
  }

  update(dt) {
    const game = this.game;
    if (game.state !== 'run') return;
    this.reactTimer -= dt;
    const t = game.turkey;
    // Find the nearest threat in the turkey's lane ahead. Threats in
    // other lanes are not threats — reacting to them wastes the jump.
    let threat = null;
    let threatDist = 1e9;
    for (const o of game.obstacles) {
      if (o.lane !== t.lane) continue;
      const d = o.x - t.x;
      if (d > 0 && d < threatDist) { threat = o; threatDist = d; }
    }
    for (const a of game.animals) {
      if (a.lane !== t.lane) continue;
      const d = a.x - t.x;
      if (a.state !== 'pass' && d > 0 && d < threatDist) { threat = a; threatDist = d; }
    }
    // Creep when the lantern is close and the farmer is suspicious; run
    // when the gap is wide and the light is far.
    const cone = game.farmer.coneRange();
    t.creeping = game.farmer.suspicion > 0.4 && cone.far - t.x < 320;
    // Release the flap once the bird is back on the ground.
    if (t.grounded) t.flapHeld = false;
    if (this.reactTimer > 0) return;
    // Reaction is timed, not distanced: creeping halves the scroll speed,
    // so a 280 px reaction that is right at full speed lands the bird on
    // the fence while creeping. The jump keeps the bird above fence height
    // for ~0.8 s and a fence takes ~0.6 s to cross the hit window even
    // while creeping, so jumping at 0.45 s to impact always clears; a
    // slide lasts 0.8 s, so it starts at 0.4 s.
    const jumpable = threat && (threat.kind === 'fence' || threat.kind === 'log' || threat.kind === 'stone' || threat.kind === 'knife');
    const slideable = threat && (threat.kind === 'barrow' || threat.kind === 'crate' || threat.kind === 'bramble');
    const reactTime = jumpable ? 0.45 : slideable ? 0.4 : 0.45;
    const timeToImpact = threatDist / Math.max(1, game.speed);
    if (threat && timeToImpact < reactTime) {
      this.reactTimer = 0.12; // fixed reaction time
      if (jumpable) {
        t.tryJump();
        t.flapHeld = true;
      } else if (slideable) {
        t.trySlide();
      } else if (threat instanceof Dog || threat instanceof Fox) {
        // Sidestep to a free lane, or jump if none is free.
        const free = [0, 1, 2].find(l => l !== t.lane && !game.obstacles.some(o => o.lane === l && Math.abs(o.x - t.x) < 200));
        if (free !== undefined) t.moveLane(free - t.lane);
        else { t.tryJump(); t.flapHeld = true; }
      } else {
        const free = [0, 1, 2].find(l => l !== t.lane && !game.obstacles.some(o => o.lane === l && Math.abs(o.x - t.x) < 200));
        if (free !== undefined) t.moveLane(free - t.lane);
      }
    }
    // Hide when cover is near and the farmer is closing in.
    if (game.nearCover && game.farmer.gap < 200 && t.hideCharges > 0) {
      t.tryHide(game.nearCoverSpot);
    }
    // Dash when the farmer is about to grab.
    if (game.farmer.state === 'grab' && t.dashCooldown <= 0) t.tryDash();
    // Collect corn in the turkey's lane by drifting toward it — but never
    // chase corn when a threat is close; the dodge always wins.
    const corn = game.pickups.find(p => p.kind === 'corn' && Math.abs(p.x - t.x) < 300);
    if (corn && (!threat || threatDist > 500) && corn.lane !== t.lane) t.moveLane(corn.lane - t.lane);
  }
}
