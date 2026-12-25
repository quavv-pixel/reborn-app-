// Pure numbers for the Gym Progress app: everything it shows is worked out
// here from Trackrise's own gym log, so it's unit-tested without a browser.
//
// Trackrise keeps all data in one localStorage blob ("ops-log:__all__"); each
// profile's gym log is the key "p:<profile>:gym-data", a JSON string of
// { workouts: [{ id, date, exercise, muscle, sets, reps, weight }], split }.
import { muscleForExercise } from './constants.js';
import { addDays } from './utils.js';

export const DATA_KEY = 'ops-log:__all__';

function parse(v, fallback) {
  if (v == null) return fallback;
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return fallback; }
}

// Every profile on this device, with its gym log (empty if none yet).
export function readProfiles(all) {
  const list = parse(all && all['profiles-list'], []);
  const names = list.map(p => (typeof p === 'string' ? { name: p, passHash: null, salt: '' } : p));
  // Profiles that have gym data but aren't in the list (shouldn't happen, but
  // never hide someone's lifts because of it).
  for (const key of Object.keys(all || {})) {
    const m = /^p:(.+):gym-data$/.exec(key);
    if (m && !names.some(p => p.name === m[1])) names.push({ name: m[1], passHash: null, salt: '' });
  }
  return names.map(p => {
    const gym = parse(all[`p:${p.name}:gym-data`], null) || {};
    return {
      name: p.name,
      passHash: p.passHash || null,
      salt: p.salt || '',
      workouts: Array.isArray(gym.workouts) ? gym.workouts.filter(w => w && w.date && w.exercise) : [],
      split: Array.isArray(gym.split) ? gym.split : [],
    };
  });
}

const num = v => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : 0; };

// Epley estimate of a one-rep max. Only meaningful up to ~12 reps.
export function est1RM(weight, reps) {
  const w = num(weight), r = num(reps);
  if (!w) return 0;
  if (r <= 1) return w;
  return Math.round(w * (1 + Math.min(r, 12) / 30));
}

// A logged line is "3 sets × 8 reps @ 135"; volume = 3 × 8 × 135.
export function volumeOf(w) {
  return (num(w.sets) || 1) * num(w.reps) * num(w.weight);
}

export function groupFor(w) {
  return w.muscle || muscleForExercise(w.exercise) || 'Other';
}

// Monday of the week a date falls in, as YYYY-MM-DD. Uses the shared
// calendar-day helper (src/lib/utils.js), so clock changes can't shift it.
export function weekStart(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(dateStr, -((dow + 6) % 7));
}

export function overview(workouts, today) {
  const days = new Set(workouts.map(w => w.date));
  const thisWeek = weekStart(today);
  const monthPrefix = today.slice(0, 7);
  // Weeks in a row (ending this week or last) with at least one session.
  const weeks = new Set([...days].map(weekStart));
  let streak = 0;
  let wk = weeks.has(thisWeek) ? thisWeek : addDays(thisWeek, -7);
  while (weeks.has(wk)) { streak++; wk = addDays(wk, -7); }
  return {
    sessions: days.size,
    lifts: workouts.length,
    sets: workouts.reduce((s, w) => s + (num(w.sets) || 1), 0),
    volume: Math.round(workouts.reduce((s, w) => s + volumeOf(w), 0)),
    exercises: new Set(workouts.map(w => w.exercise.trim().toLowerCase())).size,
    thisWeek: new Set(workouts.filter(w => weekStart(w.date) === thisWeek).map(w => w.date)).size,
    thisMonth: new Set(workouts.filter(w => w.date.startsWith(monthPrefix)).map(w => w.date)).size,
    weekStreak: streak,
    first: days.size ? [...days].sort()[0] : null,
    last: days.size ? [...days].sort().slice(-1)[0] : null,
  };
}

// The last `count` weeks (oldest first): sessions and volume per week.
export function weeklySeries(workouts, today, count = 12) {
  const start = addDays(weekStart(today), -7 * (count - 1));
  const out = [];
  for (let i = 0; i < count; i++) out.push({ week: addDays(start, 7 * i), sessions: 0, volume: 0, _days: new Set() });
  const byWeek = new Map(out.map(o => [o.week, o]));
  for (const w of workouts) {
    const o = byWeek.get(weekStart(w.date));
    if (!o) continue;
    o.volume += volumeOf(w);
    o._days.add(w.date);
  }
  return out.map(({ _days, ...o }) => ({ ...o, sessions: _days.size, volume: Math.round(o.volume) }));
}

// Day-by-day counts for a calendar heatmap: `weeks` columns ending this week.
export function heatmap(workouts, today, weeks = 16) {
  const counts = {};
  for (const w of workouts) counts[w.date] = (counts[w.date] || 0) + 1;
  const start = addDays(weekStart(today), -7 * (weeks - 1));
  const cols = [];
  for (let c = 0; c < weeks; c++) {
    const col = [];
    for (let r = 0; r < 7; r++) {
      const date = addDays(start, c * 7 + r);
      col.push({ date, count: date > today ? null : (counts[date] || 0) });
    }
    cols.push(col);
  }
  return cols;
}

// Per exercise: one point per day (best set that day), plus records.
export function exerciseHistory(workouts) {
  const map = new Map();
  for (const w of workouts) {
    const key = w.exercise.trim().toLowerCase();
    if (!map.has(key)) map.set(key, { name: w.exercise.trim(), group: groupFor(w), days: new Map() });
    const ex = map.get(key);
    const d = ex.days.get(w.date) || { date: w.date, top: 0, topReps: 0, e1rm: 0, volume: 0, reps: 0, sets: 0, minutes: 0, miles: 0 };
    const wt = num(w.weight);
    if (wt > d.top || (wt === d.top && num(w.reps) > d.topReps)) { d.top = wt; d.topReps = num(w.reps); }
    d.e1rm = Math.max(d.e1rm, est1RM(w.weight, w.reps));
    d.volume += volumeOf(w);
    d.reps = Math.max(d.reps, num(w.reps));
    d.sets += num(w.sets) || 1;
    d.minutes += num(w.minutes);
    d.miles += num(w.miles);
    ex.days.set(w.date, d);
  }
  return [...map.values()].map(ex => {
    const points = [...ex.days.values()].sort((a, b) => a.date.localeCompare(b.date));
    const best = points.reduce((b, p) => (p.top > b.top ? p : b), points[0]);
    const first = points[0], last = points[points.length - 1];
    return {
      name: ex.name,
      group: ex.group,
      sessions: points.length,
      points,
      best: { weight: best.top, reps: best.topReps, date: best.date },
      bestE1rm: Math.max(...points.map(p => p.e1rm)),
      maxReps: Math.max(...points.map(p => p.reps)),
      maxMinutes: Math.max(...points.map(p => p.minutes)),
      change: first.top && last.top ? last.top - first.top : 0,
      lastDate: last.date,
    };
  }).sort((a, b) => b.lastDate.localeCompare(a.lastDate) || b.sessions - a.sessions);
}

// Every time a lift beat its own previous best weight, newest first.
// Trackrise stores workouts newest first, so on the same day a later array
// position means an earlier set: break date ties by reversing that order.
export function recordTimeline(workouts) {
  const sorted = workouts.map((w, i) => [w, i])
    .sort((a, b) => a[0].date.localeCompare(b[0].date) || b[1] - a[1])
    .map(([w]) => w);
  const best = new Map();
  const out = [];
  for (const w of sorted) {
    const key = w.exercise.trim().toLowerCase();
    const wt = num(w.weight);
    if (!wt) continue;
    const prev = best.get(key) || 0;
    if (wt > prev) {
      if (prev) out.push({ date: w.date, exercise: w.exercise.trim(), weight: wt, previous: prev });
      best.set(key, wt);
    }
  }
  return out.reverse();
}

// Share of logged sets per muscle group, largest first.
export function muscleSplit(workouts) {
  const map = {};
  for (const w of workouts) {
    const g = groupFor(w);
    map[g] = (map[g] || 0) + (num(w.sets) || 1);
  }
  const total = Object.values(map).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(map).map(([group, sets]) => ({ group, sets, share: sets / total }))
    .sort((a, b) => b.sets - a.sets);
}

export function toCSV(workouts) {
  const esc = v => {
    const s = String(v == null ? '' : v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [['date', 'exercise', 'muscle', 'sets', 'reps', 'weight_lb', 'volume_lb', 'est_1rm_lb', 'minutes', 'miles']];
  for (const w of [...workouts].sort((a, b) => a.date.localeCompare(b.date))) {
    rows.push([w.date, w.exercise, groupFor(w), w.sets || '', w.reps || '', w.weight || '', Math.round(volumeOf(w)), est1RM(w.weight, w.reps) || '', w.minutes || '', w.miles || '']);
  }
  return rows.map(r => r.map(esc).join(',')).join('\n') + '\n';
}
