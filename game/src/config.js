// Dusk Flight Through the Woods — tuning data, palette and stage table.
// Every number here is a design decision taken from the research brief's
// prose tuning data; nothing in this file is copied from any other game.

export const VIEW = { W: 1280, H: 720, GROUND_Y: 600 };

// Autumn palette: dusk plum shadows, candle-glow gold light pools, sage
// foliage, cranberry danger, pumpkin hero orange on cream UI.
export const PALETTE = {
  plum: '#4A2F45',
  plumDeep: '#33202F',
  plumLight: '#6B4A63',
  gold: '#F6D9A8',
  goldBright: '#FFD98A',
  harvestGold: '#DA9100',
  pumpkin: '#E87722',
  rust: '#C96F32',
  cranberry: '#7B1E2B',
  barnRed: '#A83E3B',
  cream: '#F3EBDD',
  walnut: '#3B2A20',
  sage: '#8A9A73',
  sageDark: '#5F7050',
  skyDusk: '#C98A6B',
  moon: '#F2E9D8',
  bronze: '#8C6A3C',
  iridescent: '#3F7A5E',
  featherDark: '#2E2118',
  featherBronze: '#7A5A33',
};

export const TUNING = {
  baseSpeed: 320,        // world scroll units per second at run start
  speedPer100m: 10,      // raw gain per 100 m, eased toward the cap
  speedCap: 700,
  easeHalfPoint: 1500,   // metres where the gain halves (score/(score+k) shape)
  metresPerUnit: 0.045,  // converts scroll units into metres on the HUD
  creepSpeedFactor: 0.55,
  dashSpeedFactor: 1.35,
  dashDuration: 1.6,
  dashCooldown: 8,
  spawnIntervalEarly: 1.6,
  spawnIntervalLate: 0.8,
  jumpVelocity: -1000,
  gravity: 2200,
  flapBoost: -700,        // extra lift while holding jump in the air — a
  // held flap floats the bird down instead of dropping it. The jump keeps
  // the bird above fence height for ~0.8 s, longer than the ~0.6 s a fence
  // takes to cross the hit window even while creeping, so a well-timed
  // jump always clears — creeping must never make jumping impossible.
  slideDuration: 0.8,
  invulnerableAfterHit: 1.2,
  hideDuration: 2.5,
  graceSeconds: 15,      // no run-ending threat in the first 15 seconds
  escapeDistance: 1500,  // metres to the back door
  nearMissBonus: 25,
  cornPoints: 10,
  pumpkinPoints: 100,
  comboCap: 5,
};

// Suspicion: graded awareness. Fills fast in the lantern light while running,
// four times slower in cover; decays only after a quiet spell.
export const SUSPICION = {
  fillOpenRun: 1.0,      // seconds of continuous sight in the open, running
  fillOpenCreep: 3.5,    // creeping in the open
  coverFactor: 0.25,     // cover slows the fill to a quarter
  hearingFill: 0.18,     // per second while running inside hearing radius
  decayDelay: 2.5,       // seconds of no fresh detection before decay starts
  decayRate: 0.22,
  chaseGiveUpGap: 480,   // px ahead before the farmer drops to Search
  searchDuration: 5,
  grabRange: 78,         // px gap at which the farmer tries a grab
  grabWindUp: 0.45,      // telegraphed wind-up before the lunge
  grabStumble: 1.0,      // recovery after a missed lunge
  hearingRadius: 260,
  coneLength: 340,       // lantern light pool reach on the ground; it
  // sweeps, so the light is on the turkey only part of the time
  coneHalfAngle: 0.42,   // radians either side of the beam
};

// The four stages: distance bands, new dangers, and the light that defines
// each one. The farmyard is golden hour; the kitchen is warm lamplight.
export const STAGES = [
  {
    id: 'farmyard', name: 'THE FARMYARD', start: 0, end: 300,
    sky: ['#E8A56B', '#C97A5A', '#7B4A63'], ground: '#6B4A33',
    groundLine: '#4A2F45', light: '#F6D9A8', banner: 'THE FARMYARD — GOLDEN HOUR',
    hint: 'Hold SHIFT to CREEP — slow and silent. Run is fast and LOUD.',
  },
  {
    id: 'barn', name: 'THE BARN', start: 300, end: 700,
    sky: ['#5A3A4A', '#46303F', '#33202F'], ground: '#4A3226',
    groundLine: '#2E1E18', light: '#FFD98A', banner: 'THE BARN — DUSK',
    hint: 'The DOG hears running. Creep past him, or dash between his charges.',
  },
  {
    id: 'forest', name: 'THE FOREST', start: 700, end: 1200,
    sky: ['#3A2A44', '#2E2036', '#241A2B'], ground: '#2E2A24',
    groundLine: '#1C1815', light: '#F6D9A8', banner: 'THE FOREST — NIGHTFALL',
    hint: 'Fireflies mark the corn. Watch the ground — the HAWK casts a shadow first.',
  },
  {
    id: 'kitchen', name: 'THE KITCHEN', start: 1200, end: 1500,
    sky: ['#8A4A33', '#6B3A2E', '#4A2A26'], ground: '#7A4A30',
    groundLine: '#3B2A20', light: '#FFB35C', banner: 'THE KITCHEN — THE FINAL DASH',
    hint: 'The farmer blocks the door! Slip through the CAT FLAP, low lane.',
  },
];

export const MISSIONS = [
  { id: 'corn40', text: 'Collect 40 corn in one run', target: 40, stat: 'corn' },
  { id: 'near3', text: 'Score 3 near-misses in one run', target: 3, stat: 'nearMiss' },
  { id: 'cleanForest', text: 'Reach the forest without losing a feather', target: 700, stat: 'cleanDistance' },
];

export const LANES = [0, -64, -128]; // vertical offsets from the ground line
export const TURKEY_X = 300;

export function stageAt(distance) {
  for (const s of STAGES) if (distance < s.end) return s;
  return STAGES[STAGES.length - 1];
}

export function speedAt(distance) {
  const raw = TUNING.baseSpeed + TUNING.speedPer100m * (distance / 100);
  const eased = TUNING.baseSpeed + (raw - TUNING.baseSpeed) * (TUNING.easeHalfPoint / (distance + TUNING.easeHalfPoint));
  return Math.min(TUNING.speedCap, eased);
}

export function spawnIntervalAt(distance) {
  const t = Math.min(1, distance / 1200);
  return TUNING.spawnIntervalEarly + (TUNING.spawnIntervalLate - TUNING.spawnIntervalEarly) * t;
}

// Power-ups: each one changes run strategy without changing the basic rules.
export const POWERUPS = {
  shield:   { name: 'Feather Shield', color: '#F6D9A8', blurb: 'Absorbs one hit' },
  magnet:   { name: 'Corn Magnet',    color: '#DA9100', blurb: 'Corn flies to you — 6s' },
  decoy:    { name: 'Scarecrow Decoy', color: '#8A9A73', blurb: 'Press Q: the farmer chases a fake turkey' },
  hide:     { name: 'Hay Hide',       color: '#C96F32', blurb: '+1 hide in cover' },
  dash:     { name: 'Panic Flap',     color: '#E87722', blurb: 'Dash ready again' },
};

// Causes of a caught end screen, written as the farmer would tell it.
export const CAUGHT_LINES = {
  farmer: 'Caught by the farmer!',
  dog: 'The dog ran you down!',
  oven: 'Roasted by the oven!',
  door: 'Blocked at the back door!',
  fox: 'The fox got you!',
  hawk: 'Snatched by the hawk!',
  obstacle: 'Tripped and tumbled one too many times!',
};

// The door's approach: how many metres out it slides in with the world.
export const DOOR_APPROACH = 58;
