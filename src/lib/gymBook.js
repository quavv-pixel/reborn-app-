// The Gym book: 302 illustrated exercises (3 frames each) from Workout Guide,
// served from public/workout-guide/ (see scripts/import-workout-guide.mjs).
// Shared by the Gym tab and the Gym Progress app. The catalog is fetched the
// first time it's needed, so it costs nothing until the Gym book is opened.
//
// Illustrations: Bryl Lim, from Everkinetic poses — CC BY-SA 4.0.

const BASE = (() => { try { return import.meta.env.BASE_URL; } catch { return '/'; } })() || '/';   // named in full: see platform.js
export const GUIDE_URL = `${BASE}workout-guide/`;
export const ATTRIBUTION = {
  text: 'Illustrations: Workout Guide by Bryl Lim, from Everkinetic poses',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  sourceUrl: 'https://github.com/bryllim/workout-guide',
};

export function frameUrl(slug, n) {
  return `${GUIDE_URL}${slug}/frame-${n}.svg`;
}

let catalogPromise = null;
export function loadCatalog() {
  if (!catalogPromise) {
    catalogPromise = fetch(`${GUIDE_URL}catalog.json`)
      .then(r => { if (!r.ok) throw new Error(`catalog ${r.status}`); return r.json(); })
      .catch(e => { catalogPromise = null; throw e; });
  }
  return catalogPromise;
}

// Names Trackrise already uses that the book spells differently.
const ALIASES = {
  'chest fly': 'Dumbbell Fly',
  'cable crossover': 'Cable Fly',
  shrugs: 'Barbell Shrug',
  'reverse fly': 'Rear Delt Fly',
  "farmer's carry": 'Farmer Carry',
  crunches: 'Crunch',
  'rowing machine': 'Rowing',
  'incline walk': 'Treadmill Incline Walk',
};

// Loose match: case, punctuation and a trailing plural "s" don't matter, so
// "Pull-ups" finds "Pull-up" and "Dips" finds "Dip".
export function normName(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/s\b/g, '');
}

const indexCache = new WeakMap();
export function findInBook(catalog, name) {
  if (!catalog || !name) return null;
  let idx = indexCache.get(catalog);
  if (!idx) {
    idx = new Map(catalog.map(e => [normName(e.name), e]));
    indexCache.set(catalog, idx);
  }
  const alias = ALIASES[String(name).trim().toLowerCase()];
  return idx.get(normName(alias || name)) || null;
}

// Search + filter for the book's list view.
export function searchBook(catalog, { query = '', group = '', equipment = '' } = {}) {
  const words = normName(query).split(' ').filter(Boolean);
  return (catalog || []).filter(e => {
    if (group && e.group !== group && e.muscle !== group) return false;
    if (equipment && e.equipment !== equipment) return false;
    if (!words.length) return true;
    const hay = normName([e.name, e.muscle, e.equipment, ...(e.also || [])].join(' '));
    return words.every(w => hay.includes(w));
  });
}

export const TYPE_LABEL = {
  weight_reps: 'Weight × reps',
  bodyweight_reps: 'Bodyweight reps',
  duration: 'Hold for time',
  distance_duration: 'Distance / time',
  assisted_bodyweight: 'Assisted',
};
