// Persistence: best score, best distance, missions and the daily seeded
// run. Everything lives in localStorage under one key so a fresh browser
// still remembers yesterday's best escape.

const KEY = 'dusk-flight-turkey-v1';

function readStore() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch (e) {
    return {};
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch (e) {
    // Storage may be unavailable (private mode, hosted sandbox); the game
    // keeps playing and just forgets the best between sessions.
  }
}

export function loadBest() {
  const s = readStore();
  return {
    score: s.bestScore || 0,
    distance: s.bestDistance || 0,
    escapes: s.escapes || 0,
    totalCorn: s.totalCorn || 0,
    missionsDone: s.missionsDone || {},
    dailyBest: (s.daily || {})[todayKey()] || 0,
    streak: s.streak || 0,
    lastEscapeDay: s.lastEscapeDay || '',
  };
}

export function saveRunResult(result) {
  const s = readStore();
  let newBest = false;
  if (result.score > (s.bestScore || 0)) { s.bestScore = result.score; newBest = true; }
  if (result.distance > (s.bestDistance || 0)) { s.bestDistance = result.distance; newBest = true; }
  s.escapes = (s.escapes || 0) + (result.escaped ? 1 : 0);
  s.totalCorn = (s.totalCorn || 0) + (result.corn || 0);
  if (result.escaped) {
    const today = todayKey();
    const yesterday = dayKeyOffset(-1);
    s.streak = (s.lastEscapeDay === yesterday) ? (s.streak || 0) + 1 : 1;
    s.lastEscapeDay = today;
  }
  const day = todayKey();
  s.daily = s.daily || {};
  if (result.score > (s.daily[day] || 0)) s.daily[day] = result.score;
  // Prune daily entries older than two weeks so the store never grows.
  const cutoff = dayKeyOffset(-14);
  for (const k of Object.keys(s.daily)) if (k < cutoff) delete s.daily[k];
  s.missionsDone = s.missionsDone || {};
  for (const m of result.missionsCompleted || []) s.missionsDone[m] = true;
  writeStore(s);
  return { newBest, best: loadBest() };
}

export function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function dayKeyOffset(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// A fresh start: clears the stored bests, missions and streak. The game
// never calls this on its own; it is here so a player can wipe the slate.
export function resetProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {
    // Nothing to clear if storage is unavailable.
  }
}

// Daily seeded run: the same obstacle seed for everyone on a given day, so
// the daily best on the title screen is a fair comparison.
export function dailySeed() {
  const key = todayKey();
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

// A tiny mulberry32 generator so the daily run is reproducible from its seed.
export function makeSeededRandom(seed01) {
  let a = Math.floor(seed01 * 4294967296) >>> 0;
  return function seededRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
