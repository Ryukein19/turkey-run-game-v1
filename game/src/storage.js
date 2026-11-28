// storage.js — persistence: best score and distance, lifetime corn,
// completed missions, cosmetic unlocks and the daily seeded run.
// All localStorage access is guarded so a blocked store never breaks the game.
const KEY = 'great-farmyard-dash-save-v1';

export function blankSave() {
  return {
    bestScore: 0,
    bestDistance: 0,
    bestEscape: false,
    lifetimeCorn: 0,
    escapes: 0,
    runs: 0,
    missionsDone: {},
    hats: { pilgrim: false, scarf: false, golden: false },
    dailyBest: {}, // 'YYYY-MM-DD' -> best score on that day's seed
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blankSave();
    const parsed = JSON.parse(raw);
    const merged = { ...blankSave(), ...parsed };
    merged.hats = { ...blankSave().hats, ...(parsed.hats || {}) };
    merged.missionsDone = { ...(parsed.missionsDone || {}) };
    merged.dailyBest = { ...(parsed.dailyBest || {}) };
    return merged;
  } catch (e) {
    return blankSave();
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch (e) {
    // storage full or blocked: the run still counts, it just is not kept.
  }
}

// Start over from scratch (used by the title screen's reset, if offered).
export function clearSave() {
  try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ }
  return blankSave();
}

// Fold one finished run into the save. Returns { newBest, newBestDistance, missionsNewlyDone }.
export function recordRun(save, run) {
  const out = { newBest: false, newBestDistance: false, missionsNewlyDone: [] };
  save.runs += 1;
  save.lifetimeCorn += run.corn;
  if (run.score > save.bestScore) { save.bestScore = run.score; out.newBest = true; }
  if (run.distance > save.bestDistance) { save.bestDistance = run.distance; out.newBestDistance = true; }
  if (run.escaped) { save.escapes += 1; save.bestEscape = true; }
  for (const m of run.missions || []) {
    if (!save.missionsDone[m.id]) { save.missionsDone[m.id] = true; out.missionsNewlyDone.push(m); }
  }
  // Cosmetic unlocks, bought with lifetime corn, never power.
  if (!save.hats.scarf && save.lifetimeCorn >= 200) save.hats.scarf = true;
  if (!save.hats.pilgrim && save.lifetimeCorn >= 500) save.hats.pilgrim = true;
  if (!save.hats.golden && save.lifetimeCorn >= 1200) save.hats.golden = true;
  const day = dailyKey();
  if (!save.dailyBest[day] || run.score > save.dailyBest[day]) save.dailyBest[day] = run.score;
  writeSave(save);
  return out;
}

export function dailyKey(date) {
  const d = date || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Deterministic daily seed: the same obstacle order for everyone, every day.
export function dailySeed(date) {
  const key = dailyKey(date);
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Small deterministic RNG (mulberry32) so the daily run is reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
