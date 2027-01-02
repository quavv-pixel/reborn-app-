// Progress logic for streaks, challenges, the weekly summary and gym hints.
// Plain functions with no React, unit-tested in test/progress.test.js.
//
// Data these read (all inside the routine / gym / budget objects):
//   routine.logs      { 'YYYY-MM-DD': [habitId, ...] }   habits done that day
//   routine.skips     { 'YYYY-MM-DD': [habitId, ...] }   habits skipped that day
//   routine.restDays  ['YYYY-MM-DD', ...]               whole days off
//   routine.challenge { id, name, days, start, habitIds } (or null)
//   budget.goal.history [{ date, amount }]               money added to savings
import { localDateStr, addDays, daysBetween } from './utils.js';

function dayState(habitId, date, routine) {
  if ((routine.logs[date] || []).includes(habitId)) return 'done';
  if ((routine.restDays || []).includes(date)) return 'rest';
  if (((routine.skips || {})[date] || []).includes(habitId)) return 'skip';
  return 'missed';
}

// Current streak. Skipped and rest days don't count, but they don't break the
// streak either. Today only counts once it's done, so an unfinished today
// doesn't wipe yesterday's streak.
export function currentStreak(habitId, routine, today = localDateStr(new Date())) {
  let streak = 0;
  let d = today;
  if (dayState(habitId, today, routine) === 'missed') d = addDays(today, -1);
  for (let i = 0; i < 3650; i++) {
    const st = dayState(habitId, d, routine);
    if (st === 'done') streak++;
    else if (st === 'missed') break;
    d = addDays(d, -1);
  }
  return streak;
}

// Longest streak ever, with the same rules. A missed day ends a run, but the
// best is kept, so missing once never takes your record away.
export function bestStreak(habitId, routine, today = localDateStr(new Date())) {
  const dates = Object.keys(routine.logs).filter(d => routine.logs[d].includes(habitId)).sort();
  if (!dates.length) return 0;
  let best = 0, run = 0;
  for (let d = dates[0]; d <= today; d = addDays(d, 1)) {
    const st = dayState(habitId, d, routine);
    if (st === 'done') { run++; best = Math.max(best, run); }
    else if (st === 'missed' && d !== today) run = 0;
  }
  return best;
}

// ---- weekly targets ("Gym 4 times a week") ----------------------------------
// A habit with `weeklyTarget` (1–6) is done "some days a week" instead of every
// day. Weeks run Monday–Sunday. All date math goes through addDays (calendar
// days), so clock-change weeks still have exactly 7 days.
export const isWeekly = h => !!h && Number.isInteger(h.weeklyTarget) && h.weeklyTarget >= 1 && h.weeklyTarget <= 6;

// Monday of the week a 'YYYY-MM-DD' date falls in.
export function weekStartOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(dateStr, -((dow + 6) % 7));
}

// The target a given week was played under. Changing "How often" starts a new
// target from that week's Monday; weeks before it keep the old one, so a better
// goal never erases weeks already won (or lowers Best). `targets` is a short
// list of { from: 'YYYY-MM-DD' Monday, target: 1–6 }, oldest first. Habits saved
// before this existed have no list and simply use weeklyTarget for every week.
const validTarget = n => Number.isInteger(n) && n >= 1 && n <= 6;
export function targetForWeek(habit, weekStart) {
  let t = null;
  for (const e of Array.isArray(habit.targets) ? habit.targets : []) {
    if (!e || typeof e.from !== 'string' || !validTarget(e.target)) continue;
    if (e.from <= weekStart) t = e.target;
  }
  return t != null ? t : habit.weeklyTarget;
}

// A copy of the habit with a new "How often" (0 = every day), recording when it
// changed. Returns the same object when nothing changes.
export function withWeeklyTarget(habit, target, today = localDateStr(new Date())) {
  if (!validTarget(target)) {
    if (!('weeklyTarget' in habit) && !('targets' in habit)) return habit;
    const { weeklyTarget, targets, ...rest } = habit;
    return rest;
  }
  if (habit.weeklyTarget === target) return habit;
  const from = weekStartOf(today);
  const old = (Array.isArray(habit.targets) ? habit.targets : []).filter(e => e && typeof e.from === 'string' && validTarget(e.target));
  let targets;
  if (!isWeekly(habit)) targets = [{ from: '0000-01-01', target }];        // was daily: one target for all of it
  else {
    targets = old.length ? old : [{ from: '0000-01-01', target: habit.weeklyTarget }];
    targets = [...targets.filter(e => e.from < from), { from, target }];  // same week twice: last one wins
  }
  return { ...habit, weeklyTarget: target, targets };
}

// How one week is going for a weekly habit.
//   need: the target, lowered by rest days and skips in that week (never below
//         0, never more than the days still available)
//   left: days still possible this week (today onward, not done/rest/skipped)
//   status: 'done' | 'on-track' | 'needs-today' | 'missed'
// `today` decides which days are "still to come"; for a past week pass any
// date after it and nothing is left.
export function weeklyProgress(habit, routine, today = localDateStr(new Date()), weekOf = today) {
  const start = weekStartOf(weekOf);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const states = days.map(d => dayState(habit.id, d, routine));
  const done = states.filter(s => s === 'done').length;
  const off = states.filter(s => s === 'rest' || s === 'skip').length;
  const target = targetForWeek(habit, start);
  const need = Math.max(0, Math.min(target, 7 - off));
  const left = days.filter((d, i) => d >= today && states[i] === 'missed').length;
  const doneToday = states[days.indexOf(today)] === 'done';
  let status;
  if (done >= need) status = 'done';
  else if (left < need - done) status = 'missed';
  else if (left === need - done) status = 'needs-today';
  else status = 'on-track';
  return { start, days, states, done, need, target, left, status, doneToday, finished: addDays(start, 6) < today };
}

// The one-line label shown on the Routine list.
export function weeklyStatusLabel(p) {
  if (p.status === 'done') return 'Done';
  if (p.status === 'missed') return 'Fresh start Monday';
  if (p.status === 'needs-today') return p.doneToday ? 'Every day left' : 'Needs today';
  return 'On track';
}

// Weeks in a row where the target was hit. The current week only counts once
// it's hit; while it's still open it never breaks the streak. A week made up
// only of rest days (need 0) is skipped over, like a rest day.
export function currentWeekStreak(habit, routine, today = localDateStr(new Date())) {
  const first = firstLog(habit.id, routine);
  if (!first) return 0;
  let streak = 0;
  let wk = weekStartOf(today);
  const now = weeklyProgress(habit, routine, today, wk);
  if (now.status === 'done' && now.need > 0) streak++;
  wk = addDays(wk, -7);
  for (let i = 0; i < 520 && addDays(wk, 6) >= first; i++, wk = addDays(wk, -7)) {
    const p = weeklyProgress(habit, routine, today, wk);
    if (p.need === 0) continue;
    if (p.done >= p.need) streak++;
    else break;
  }
  return streak;
}

export function bestWeekStreak(habit, routine, today = localDateStr(new Date())) {
  const first = firstLog(habit.id, routine);
  if (!first) return 0;
  let best = 0, run = 0;
  const thisWeek = weekStartOf(today);
  for (let wk = weekStartOf(first), i = 0; wk <= thisWeek && i < 520; wk = addDays(wk, 7), i++) {
    const p = weeklyProgress(habit, routine, today, wk);
    if (p.need === 0) continue;
    if (p.done >= p.need) { run++; best = Math.max(best, run); }
    else if (wk !== thisWeek) run = 0;
  }
  return best;
}

function firstLog(habitId, routine) {
  let first = null;
  for (const d of Object.keys(routine.logs || {})) if ((first === null || d < first) && (routine.logs[d] || []).includes(habitId)) first = d;
  return first;
}

// One streak number for any habit: days for daily habits, weeks for weekly ones.
export function habitStreak(habit, routine, today = localDateStr(new Date())) {
  return isWeekly(habit)
    ? { unit: 'weeks', current: currentWeekStreak(habit, routine, today), best: bestWeekStreak(habit, routine, today) }
    : { unit: 'days', current: currentStreak(habit.id, routine, today), best: bestStreak(habit.id, routine, today) };
}

// ---- history calendar (30 / 90 days per habit) ------------------------------
// Read-only views of logs / skips / restDays for the History sheet.
// Day states: 'done' | 'rest' | 'skip' | 'missed' | 'before' | 'future'.
// 'before' = before the habit's first tick or skip (habits have no "created"
// date), 'future' = after today. A miss is just 'missed': no red, no "failed".
function firstActivity(habitId, routine) {
  const skipDays = Object.keys(routine.skips || {}).filter(d => (routine.skips[d] || []).includes(habitId));
  return [firstLog(habitId, routine), ...skipDays].filter(Boolean).sort()[0] || null;
}

function stateOn(habitId, date, routine, first, today) {
  if (date > today) return 'future';
  if (!first || date < first) return 'before';
  return dayState(habitId, date, routine);
}

// The last `days` days, oldest first, today last.
export function habitHistory(habitId, routine, days = 30, today = localDateStr(new Date())) {
  const n = Math.max(1, Math.min(366, Math.floor(Number(days)) || 30));
  const first = firstActivity(habitId, routine);
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - (n - 1));
    return { date, state: stateOn(habitId, date, routine, first, today) };
  });
}

// The same days laid out as Monday-first weeks for the grid. Cells outside
// the window are 'before' (older) or 'future' (later this week).
export function historyGrid(habitId, routine, days = 30, today = localDateStr(new Date())) {
  const list = habitHistory(habitId, routine, days, today);
  const inWindow = new Map(list.map(c => [c.date, c.state]));
  const weeks = [];
  for (let wk = weekStartOf(list[0].date); wk <= today; wk = addDays(wk, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => {
      const date = addDays(wk, i);
      return { date, state: inWindow.get(date) || (date > today ? 'future' : 'before') };
    }));
  }
  return weeks;
}

// Weekly-target habits: one row per week (newest last), each with its 7 day
// states and the same numbers/status as the Routine list's weekly line.
export function historyWeeks(habit, routine, weeks = 5, today = localDateStr(new Date())) {
  const n = Math.max(1, Math.min(53, Math.floor(Number(weeks)) || 5));
  const first = firstActivity(habit.id, routine);
  const thisWeek = weekStartOf(today);
  return Array.from({ length: n }, (_, i) => {
    const wk = addDays(thisWeek, -7 * (n - 1 - i));
    const p = weeklyProgress(habit, routine, today, wk);
    const days = p.days.map(date => ({ date, state: stateOn(habit.id, date, routine, first, today) }));
    const before = days.every(c => c.state === 'before' || c.state === 'future');
    return { start: wk, days, done: p.done, need: p.need, target: p.target, status: p.status, finished: p.finished, before };
  });
}

// The three numbers at the top of the sheet. `doneIn` counts 'done' days in
// the window; `outOf` is the days the habit existed in that window.
export function historySummary(habit, routine, days = 30, today = localDateStr(new Date())) {
  const list = habitHistory(habit.id, routine, days, today);
  const s = habitStreak(habit, routine, today);
  return {
    ...s,
    doneIn: list.filter(c => c.state === 'done').length,
    outOf: list.filter(c => c.state !== 'before' && c.state !== 'future').length,
    days: list.length,
  };
}

// ---- challenges -------------------------------------------------------------
// Ready-made resets. Starting one adds its habits (or reuses ones with the
// same name) and shows "Day N of X".
export const CHALLENGES = [
  {
    id: 'winter-arc', name: 'Winter Arc', days: 90, emoji: '❄️',
    blurb: '90 days to finish the year stronger than you started it.',
    habits: [['Move your body (30+ min)', 'gym'], ['Wake up on time', 'sleep'], ['No junk food', 'health'], ['Read or learn for 20 min', 'personal'], ['Plan tomorrow tonight', 'work']],
  },
  {
    id: '75-soft', name: '75 Soft', days: 75, emoji: '🌱',
    blurb: 'The kinder 75: daily movement, water, reading and eating well.',
    habits: [['Workout 45 min', 'gym'], ['Drink 3 liters of water', 'health'], ['Read 10 pages', 'personal'], ['Eat well, no junk', 'health']],
  },
  {
    id: '75-hard', name: '75 Hard', days: 75, emoji: '🔥',
    blurb: 'The strict one. Two workouts, a diet, a gallon of water, every day.',
    habits: [['Workout #1 (45 min)', 'gym'], ['Workout #2 outdoors (45 min)', 'gym'], ['Follow your diet, no alcohol', 'health'], ['Drink 1 gallon of water', 'health'], ['Read 10 pages', 'personal'], ['Take a progress photo', 'personal']],
  },
  {
    id: 'monk-mode', name: 'Monk Mode', days: 30, emoji: '🧘',
    blurb: 'Cut distractions and go deep on one big goal.',
    habits: [['2 hours of deep work', 'work'], ['No social media', 'personal'], ['Workout', 'gym'], ['Meditate 10 min', 'health'], ['In bed by 11pm', 'sleep']],
  },
  {
    id: 'glow-up', name: '30-Day Glow Up', days: 30, emoji: '✨',
    blurb: 'Skin, sleep, water and movement: small daily care that adds up.',
    habits: [['Skincare routine', 'health'], ['8 hours of sleep', 'sleep'], ['Drink 2 liters of water', 'health'], ['Move 30 min', 'gym'], ['1 hour less phone time', 'personal']],
  },
];

// Where a challenge stands today.
export function challengeProgress(routine, today = localDateStr(new Date())) {
  const ch = routine.challenge;
  if (!ch) return null;
  const dayNum = daysBetween(ch.start, today) + 1;
  const day = Math.min(Math.max(dayNum, 1), ch.days);
  // A habit you deleted can never be ticked again, so it must not count: otherwise one
  // deleted habit makes every day "missed" and the challenge can never be finished.
  const alive = new Set((routine.habits || []).map(h => h.id));
  const habitIds = ch.habitIds.filter(id => alive.has(id));
  let perfect = 0;
  for (let d = ch.start; d <= today && d < addDays(ch.start, ch.days); d = addDays(d, 1)) {
    if (habitIds.length && habitIds.every(id => dayState(id, d, routine) !== 'missed')) perfect++;
  }
  const doneToday = habitIds.filter(id => (routine.logs[today] || []).includes(id)).length;
  return {
    ...ch, habitIds, day, perfect, doneToday, totalToday: habitIds.length,
    finished: dayNum > ch.days || (dayNum === ch.days && doneToday === habitIds.length),
  };
}

// ---- the week at a glance --------------------------------------------------
export function weekSummary({ routine, gym, budget }, today = localDateStr(new Date())) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  // Daily habits get one chance per day. A weekly habit ("4 times a week")
  // gets its target as chances for the week, not 7, so the % isn't unfairly low.
  const daily = routine.habits.filter(h => !isWeekly(h));
  const weekly = routine.habits.filter(isWeekly);
  const dailyIds = new Set(daily.map(h => h.id));
  // Only count days since you started tracking, so a new user doesn't see
  // "3% this week" on day one.
  const firstLog = Object.keys(routine.logs).filter(d => (routine.logs[d] || []).length).sort()[0] || today;
  let done = 0, possible = 0, bestDay = null, bestCount = -1;
  let tracked = 0;
  for (const d of days) {
    const ids = (routine.logs[d] || []).filter(id => routine.habits.some(h => h.id === id));
    done += ids.filter(id => dailyIds.has(id)).length;
    if (d >= firstLog && !(routine.restDays || []).includes(d)) { possible += daily.length; tracked++; }
    if (ids.length > bestCount) { bestCount = ids.length; bestDay = d; }
  }
  for (const h of weekly) {
    const chances = Math.round(h.weeklyTarget * (tracked / 7));
    const ticks = days.filter(d => (routine.logs[d] || []).includes(h.id)).length;
    possible += chances;
    done += Math.min(ticks, chances);
  }
  const habitsDone = days.reduce((s, d) => s + (routine.logs[d] || []).filter(id => routine.habits.some(h => h.id === id)).length, 0);
  const workouts = new Set(gym.workouts.filter(w => days.includes(w.date)).map(w => w.date)).size;
  const saved = ((budget.goal && budget.goal.history) || [])
    .filter(e => days.includes(e.date)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  // "Showed up" = ticked a habit or logged a workout that day. One entry per day, oldest first.
  const workoutDates = new Set(gym.workouts.map(w => w.date));
  const shown = days.map(date => ({ date, shown: (routine.logs[date] || []).length > 0 || workoutDates.has(date) || (routine.shown || []).includes(date) }));
  return {
    habitPct: possible ? Math.min(100, Math.round((done / possible) * 100)) : 0,
    habitsDone, workouts, saved,
    daysShown: shown.filter(d => d.shown).length, shown,
    bestDay: bestCount > 0 ? bestDay : null,
    bestCount: Math.max(bestCount, 0),
  };
}

// ---- days shown up (a number that only goes up) -----------------------------
// Every day you ticked a habit or logged a workout counts, in a row or not.
// A missed day never takes one away, so this is the "I keep showing up" number.
// `workoutDays` is a list of 'YYYY-MM-DD' dates from the Gym log.
export function daysShownUp(routine, workoutDays = [], today = localDateStr(new Date())) {
  const days = new Set();
  const logs = (routine && routine.logs) || {};
  for (const d of Object.keys(logs)) if (d <= today && (logs[d] || []).length) days.add(d);
  for (const d of (routine && routine.shown) || []) if (d <= today) days.add(d);   // days kept when a habit was deleted
  for (const d of workoutDays) if (d && d <= today) days.add(d);
  return days.size;
}

// The biggest current streak across daily habits, and the best run ever on any
// of them (weekly habits are counted in weeks, so they stay out of this).
export function topStreak(routine, today = localDateStr(new Date())) {
  let current = 0, best = 0;
  for (const h of (routine.habits || []).filter(h => !isWeekly(h))) {
    current = Math.max(current, currentStreak(h.id, routine, today));
    best = Math.max(best, bestStreak(h.id, routine, today));
  }
  return { current, best: Math.max(best, current) };
}

// ---- bounced back ("never miss twice") ---------------------------------------
// A bounce: you tick a DAILY habit on `date`, the day before was a plain miss
// (not done, not skipped, not a rest day), and the last real day before that miss
// was done. So one miss between two days of showing up. Two or more misses in a
// row is not a bounce (that is the Welcome-back card's job). Weekly habits and
// brand-new habits (nothing done before the miss) never bounce.
// `firstDay` is the habit's first tick, for a caller that already knows it.
export function isBounceTick(habit, routine, date, firstDay) {
  if (!habit || isWeekly(habit)) return false;
  if (dayState(habit.id, addDays(date, -1), routine) !== 'missed') return false;
  const first = firstDay || firstLog(habit.id, routine);
  if (!first) return false;
  let d = addDays(date, -2);
  for (let i = 0; i < 400 && d >= first; i++, d = addDays(d, -1)) {
    const st = dayState(habit.id, d, routine);
    if (st === 'done') return true;
    if (st === 'missed') return false;               // rest and skip days are looked past
  }
  return false;
}

// Every date on which at least one daily habit bounced, oldest first.
// Worked out from the logs each time, so nothing extra is saved. It runs on every
// tick over the whole history, so each date and first day is looked up only once.
export function bounceDays(routine, today = localDateStr(new Date())) {
  const out = new Set();
  const logs = routine.logs || {};
  const days = Object.keys(logs).filter(d => d <= today && (logs[d] || []).length).map(d => [d, addDays(d, -1)]);
  for (const h of (routine.habits || []).filter(h => !isWeekly(h))) {
    const first = firstLog(h.id, routine);
    for (const [d, before] of days) {
      if (!out.has(d) && logs[d].includes(h.id) && dayState(h.id, before, routine) === 'missed' && isBounceTick(h, routine, d, first)) out.add(d);
    }
  }
  return [...out].sort();
}

// ---- gym: beat last time ---------------------------------------------------
// The most recent log of an exercise, plus a simple next step: add 5 lb, or
// one more rep for bodyweight moves.
export function nextTarget(workouts, exercise) {
  const last = workouts.find(w => w.exercise.toLowerCase() === (exercise || '').toLowerCase());
  if (!last) return null;
  const minutes = parseFloat(last.minutes) || 0;
  // Timed cardio: go 2 minutes longer than last time.
  if (minutes > 0) return { last, suggestion: { weight: 0, reps: 0, minutes: minutes + 2 } };
  const weight = parseFloat(last.weight) || 0;
  const reps = parseInt(last.reps, 10) || 0;
  return {
    last,
    suggestion: weight > 0 ? { weight: weight + 5, reps } : { weight: 0, reps: reps + 1 },
  };
}

// True when this weight beats every earlier log of the exercise.
export function isPersonalRecord(workouts, exercise, weight) {
  const w = parseFloat(weight) || 0;
  if (w <= 0) return false;
  const prior = workouts.filter(x => x.exercise.toLowerCase() === exercise.toLowerCase()).map(x => parseFloat(x.weight) || 0);
  return prior.length > 0 && w > Math.max(...prior);
}

// Every set from the most recent workout day, to repeat in one tap.
export function lastWorkoutDay(workouts, today = localDateStr(new Date())) {
  const past = workouts.filter(w => w.date < today);
  if (!past.length) return null;
  const date = past.map(w => w.date).sort().pop();
  return { date, sets: past.filter(w => w.date === date).slice().reverse() };
}

// ---- goal runs: "hit $10,000 in 90 days" -----------------------------------
// A run is a target to reach by a date. It counts itself from what you already
// log, so nothing is entered twice:
//   money  -> money added to Budget savings since the run started
//   gym    -> days you logged a workout since the run started
//   custom -> the amounts you add to the run itself ("books read", "miles run")
export const RUN_KINDS = [
  { id: 'money', emoji: '💰', label: 'Save money', unit: '$', hint: 'Counts money you add to savings.' },
  { id: 'gym', emoji: '🏋️', label: 'Hit the gym', unit: 'workouts', hint: 'Counts each day you log a workout.' },
  { id: 'custom', emoji: '🎯', label: 'Anything', unit: '', hint: 'You add to it yourself: miles, books, pounds lost…' },
];

export function goalRunProgress(run, { budget, gym }, today = localDateStr(new Date())) {
  const end = addDays(run.start, run.days); // first day after the run
  const inRun = d => d >= run.start && d < end && d <= today;
  let value = 0;
  if (run.kind === 'money') {
    value = ((budget && budget.goal && budget.goal.history) || [])
      .filter(e => inRun(e.date)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  } else if (run.kind === 'gym') {
    value = new Set(((gym && gym.workouts) || []).filter(w => inRun(w.date)).map(w => w.date)).size;
  } else {
    value = (run.log || []).filter(e => inRun(e.date)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  }
  const target = Math.max(Number(run.target) || 0, 0);
  const dayNum = daysBetween(run.start, today) + 1;
  const day = Math.min(Math.max(dayNum, 1), run.days);
  const daysLeft = Math.max(run.days - day, 0); // full days after today
  const left = Math.max(target - value, 0);
  const reached = target > 0 && value >= target;
  // Where you'd be if you went at an even pace, counting today as done.
  const expected = target * (day / run.days);
  const perDay = left / Math.max(daysLeft + 1, 1);
  return {
    ...run, value, target, day, daysLeft, left, reached,
    pct: target ? Math.min(100, Math.round((value / target) * 100)) : 0,
    onTrack: reached || value >= expected,
    perDay, perWeek: perDay * 7,
    over: dayNum > run.days,
  };
}
