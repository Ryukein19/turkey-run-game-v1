// config.js — every tuning number, colour and stage definition for the game.
// One place to tune the whole escape: speeds, distances, farmer AI timings,
// the autumn palette from the research brief, and the three title-screen missions.
// Nothing in here draws or updates; other modules read these constants.
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const GROUND_TOP = 430; // top running row (feet line)
export const ROWS = [452, 540, 628]; // three running rows, feet y
export const ROW_SCALE = [0.86, 0.95, 1.05]; // nearer rows draw slightly bigger
export const TURKEY_X = 300; // turkey's fixed screen x while the world scrolls
export const ESCAPE_DISTANCE = 1500; // metres to the back door

export const PALETTE = {
  pumpkin: '#E87722',
  rust: '#C96F32',
  cranberry: '#7B1E2B',
  gold: '#DA9100',
  cream: '#F3EBDD',
  walnut: '#3B2A20',
  sage: '#8A9A73',
  barnRed: '#A83E3B',
  sky: '#A8C8D8',
  dusk: '#4A2F45',
  candle: '#F6D9A8',
  featherDark: '#2E2019',
  featherBronze: '#7A4A22',
  featherGold: '#C98A2E',
  wattle: '#C1272D',
  beak: '#E8C97A',
};

export const SPEED = {
  base: 320, // units per second at the start of a run
  gainPer100m: 10, // eased speed gain, halved by ~1500 m
  cap: 700, // above this a human cannot react
  dash: 620, // extra speed while dashing
  dashTime: 1.6, // seconds of dash (and of dash invulnerability)
  dashCooldown: 8, // seconds before the next dash
  firstSafeSeconds: 15, // no run-ending threat before this
};

export const FARMER_TUNE = {
  patrolGap: 190, // gap (px) the farmer drifts back to while patrolling
  grabRange: 46, // gap at which the grab wind-up starts
  windup: 0.45, // telegraphed seconds before the lunge
  stumble: 1.0, // recovery seconds after a missed lunge
  chaseClose: 26, // px per second the gap closes while chasing
  patrolClose: 5, // px per second the gap closes while patrolling
  searchGrow: 30, // px per second the gap grows while searching
  suspicionFill: 1.0, // seconds of clear sight to fill the meter
  suspicionDecayDelay: 2.5, // seconds quiet before the meter drains
  searchTime: 4.5, // seconds the farmer searches before giving up
  giveUpGap: 240, // gap beyond which chase collapses to search
};

export const HEALTH = {
  feathers: 3, // starting feather health
  invuln: 1.2, // seconds of invulnerability after a feather is lost
};

export const SCORE = {
  corn: 10,
  goldenPumpkin: 100,
  nearMiss: 25,
  distancePer10m: 1,
  comboCap: 5,
};

// Power-up tuning: durations in milliseconds (hide) or seconds (magnet).
export const POWERUPS = {
  magnetTime: 6000,
  hideTime: 2600,
  decoySearchTime: 4.5,
};

// Stages in run order. Each stage adds a hazard family and its own light.
export const STAGES = [
  {
    id: 'farmyard', name: 'THE FARMYARD', from: 0, to: 300,
    sky: '#A8C8D8', skyLow: '#F6D9A8', ground: '#C99B5F', groundDark: '#A87B45',
    banner: 'THE FARMYARD', sub: 'Run, turkey, run!',
    hazards: ['fence', 'hay', 'wheelbarrow', 'bucket'],
  },
  {
    id: 'barn', name: 'THE BARN', from: 300, to: 700,
    sky: '#6B4A35', skyLow: '#8A6A4A', ground: '#7A5A38', groundDark: '#5E4429',
    banner: 'THE BARN!', sub: 'The dog is loose!',
    hazards: ['crate', 'rope', 'pitchfork', 'hay'],
  },
  {
    id: 'forest', name: 'THE WOODS', from: 700, to: 1200,
    sky: '#4A2F45', skyLow: '#C96F32', ground: '#5E6B45', groundDark: '#46523A',
    banner: 'THE WOODS!', sub: 'Foxes, hawks and falling leaves',
    hazards: ['log', 'bramble', 'stone', 'branch'],
  },
  {
    id: 'kitchen', name: 'THE KITCHEN', from: 1200, to: 1500,
    sky: '#8A5A3A', skyLow: '#F6D9A8', ground: '#B98A5A', groundDark: '#9A6E42',
    banner: 'THE KITCHEN!', sub: 'Past the oven — out the back door!',
    hazards: ['oven', 'knife', 'pin', 'pot'],
  },
];

export function stageFor(distance) {
  for (const s of STAGES) if (distance >= s.from && distance < s.to) return s;
  return STAGES[STAGES.length - 1];
}

export function speedFor(distance) {
  // Eased curve: gain halves by ~1500 m, then caps. Never a wall, never endless.
  const eased = SPEED.gainPer100m * (distance / 100) / (1 + distance / 1500);
  return Math.min(SPEED.cap, SPEED.base + eased);
}

// The three missions shown on the title screen.
export const MISSIONS = [
  { id: 'corn40', short: '40 corn', text: 'Collect 40 corn in one run', check: (r) => r.corn >= 40 },
  { id: 'near3', short: '3 near-misses', text: 'Score 3 near-misses in one run', check: (r) => r.nearMisses >= 3 },
  { id: 'cleanForest', short: 'clean to the woods', text: 'Reach the woods without losing a feather', check: (r) => r.reachedForest && r.feathersLost === 0 },
];

export const CONTROLS_TEXT = [
  'A / D or ← / →  switch row',
  'SPACE / W  jump  ·  S / ↓  duck',
  'SHIFT  panic-flap dash  ·  E  hide in hay',
  'P  pause  ·  M  mute  ·  R  instant restart',
];
