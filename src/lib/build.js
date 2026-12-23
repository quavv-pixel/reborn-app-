// Real-Life Build: turns what you already log (habits, workouts, savings,
// notes, mood) into a game-style player card: six stats, an overall rating
// (OVR), XP, a level and badges. Read-only: it never changes your data.
//
// Stats use recent windows (last 2–4 weeks), so they rise when you show up
// and slowly drift down when you don't, like form in a sports game.
import { localDateStr, addDays } from './utils.js';
import { bounceDays, currentStreak } from './progress.js';
import { recordTimeline } from './gymStats.js';
import { muscleForExercise } from './constants.js';

const clamp = v => Math.max(1, Math.min(99, Math.round(v)));
const num = v => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : 0; };

export const STATS = [
  { code: 'STR', name: 'Strength', how: 'Lift (last 4 weeks) and set personal records.' },
  { code: 'END', name: 'Endurance', how: 'Train often (last 4 weeks); cardio counts extra.' },
  { code: 'DIS', name: 'Discipline', how: 'Tick your habits (last 2 weeks) and keep streaks.' },
  { code: 'WLT', name: 'Wealth', how: 'Get closer to your savings goal and save often.' },
  { code: 'MND', name: 'Mind', how: 'Personal and work habits, notes, and logging your mood.' },
  { code: 'REC', name: 'Recovery', how: 'Sleep habits and planned rest days.' },
];

const ARCHETYPE = {
  STR: 'Powerhouse', END: 'Engine', DIS: 'Grinder', WLT: 'Money Maker', MND: 'Scholar', REC: 'Zen Master',
};

// Days in [from, to] inclusive, as YYYY-MM-DD.
function inWindow(date, from, to) { return date >= from && date <= to; }

export function computeStats({ routine, gym, budget, notes }, today = localDateStr(new Date())) {
  const d14 = addDays(today, -13), d28 = addDays(today, -27), d30 = addDays(today, -29);
  const habits = routine.habits || [];
  const logs = routine.logs || {};
  const rest = new Set(routine.restDays || []);
  const workouts = (gym && gym.workouts) || [];

  // STR: lifting days with weight (4 wks) + records set (4 wks).
  const liftDays = new Set(workouts.filter(w => num(w.weight) && inWindow(w.date, d28, today)).map(w => w.date)).size;
  const recentPRs = recordTimeline(workouts).filter(r => inWindow(r.date, d28, today)).length;
  const STR = 40 + Math.min(36, liftDays * 3) + Math.min(23, recentPRs * 4);

  // END: any training day (4 wks) + cardio days.
  const trainDays = new Set(workouts.filter(w => inWindow(w.date, d28, today)).map(w => w.date)).size;
  const cardioDays = new Set(workouts.filter(w => inWindow(w.date, d28, today)
    && (w.muscle === 'Cardio' || muscleForExercise(w.exercise) === 'Cardio')).map(w => w.date)).size;
  const END = 40 + Math.min(42, trainDays * 3) + Math.min(17, cardioDays * 3);

  // DIS: habit completion over 2 weeks (rest days skipped) + best live streak.
  let done = 0, possible = 0;
  for (let d = d14; d <= today; d = addDays(d, 1)) {
    if (rest.has(d)) continue;
    possible += habits.length;
    done += (logs[d] || []).filter(id => habits.some(h => h.id === id)).length;
  }
  const bestLive = habits.reduce((m, h) => Math.max(m, currentStreak(h.id, routine, today)), 0);
  const DIS = 40 + (possible ? 45 * (done / possible) : 0) + Math.min(14, bestLive / 2);

  // WLT: progress to the savings goal + how many days you saved (30 days).
  const goal = (budget && budget.goal) || {};
  // Saved as of `today` (so "a week ago" doesn't count money added since).
  const addedSince = (goal.history || []).filter(e => e.date > today).reduce((a, e) => a + num(e.amount), 0);
  const ratio = num(goal.target) ? Math.min(1, Math.max(0, num(goal.saved) - addedSince) / num(goal.target)) : 0;
  const saveDays = new Set((goal.history || []).filter(e => num(e.amount) && inWindow(e.date, d30, today)).map(e => e.date)).size;
  const WLT = 40 + 45 * ratio + Math.min(14, saveDays * 2);

  // MND: personal/work habits done, notes written, mood logged (2 weeks).
  const mindIds = new Set(habits.filter(h => ['personal', 'work'].includes(h.category)).map(h => h.id));
  let mindDone = 0;
  for (let d = d14; d <= today; d = addDays(d, 1)) mindDone += (logs[d] || []).filter(id => mindIds.has(id)).length;
  const noteCount = (notes || []).filter(n => n.createdAt && inWindow(n.createdAt, d14, today)).length;
  const moodDays = Object.keys(routine.moodLog || {}).filter(d => inWindow(d, d14, today)).length;
  const MND = 40 + Math.min(25, mindDone * 2) + Math.min(20, noteCount * 4) + Math.min(14, moodDays);

  // REC: sleep habits done + rest days taken (2 weeks).
  const sleepIds = new Set(habits.filter(h => h.category === 'sleep').map(h => h.id));
  let sleepDone = 0;
  for (let d = d14; d <= today; d = addDays(d, 1)) sleepDone += (logs[d] || []).filter(id => sleepIds.has(id)).length;
  const restTaken = [...rest].filter(d => inWindow(d, d14, today)).length;
  const REC = 40 + Math.min(45, sleepDone * 3.2) + Math.min(14, restTaken * 4);

  const values = { STR, END, DIS, WLT, MND, REC };
  const stats = STATS.map(s => ({ ...s, value: clamp(values[s.code]) }));
  const ovr = clamp(stats.reduce((a, s) => a + s.value, 0) / stats.length);
  const top = [...stats].sort((a, b) => b.value - a.value);
  const spread = top[0].value - top[top.length - 1].value;
  const archetype = top[0].value < 50 ? 'Rookie'
    : spread <= 6 ? 'Complete Build'
    : top[1].value >= 70 && top[0].value - top[1].value <= 4 ? `Two-Way ${ARCHETYPE[top[0].code]}`
    : ARCHETYPE[top[0].code];
  return { stats, ovr, archetype };
}

// XP from everything you've ever logged. Level n needs 50·(n-1)² XP.
export function computeXP({ routine, gym, budget, notes }) {
  const habitTicks = Object.values(routine.logs || {}).reduce((a, l) => a + l.length, 0);
  const workouts = ((gym && gym.workouts) || []).length;
  const prs = recordTimeline((gym && gym.workouts) || []).length;
  const saved = ((budget && budget.goal && budget.goal.history) || []).reduce((a, e) => a + num(e.amount), 0);
  const noteCount = (notes || []).length;
  const moods = Object.keys(routine.moodLog || {}).length;
  const xp = Math.round(habitTicks * 10 + workouts * 15 + prs * 50 + saved / 10 + noteCount * 5 + moods * 2);
  const level = Math.floor(Math.sqrt(xp / 50)) + 1;
  const floor = 50 * (level - 1) ** 2, next = 50 * level ** 2;
  return { xp, level, toNext: next - xp, levelPct: Math.round(((xp - floor) / (next - floor)) * 100) };
}

// Badges: each has four tiers; your best number decides the tier.
const TIER_NAMES = ['Bronze', 'Silver', 'Gold', 'Legend'];
export function computeBadges({ routine, gym, budget, notes }, today = localDateStr(new Date())) {
  const workouts = (gym && gym.workouts) || [];
  const habits = routine.habits || [];
  const bestStreakNow = habits.reduce((m, h) => Math.max(m, currentStreak(h.id, routine, today)), 0);
  const heaviest = workouts.reduce((m, w) => Math.max(m, num(w.weight)), 0);
  const saved = num(budget && budget.goal && budget.goal.saved);
  const gymDays = new Set(workouts.map(w => w.date)).size;
  const list = [
    { id: 'iron-will', name: 'Iron Will', group: 'Streaks', what: 'days in a row on one habit', value: bestStreakNow, steps: [7, 30, 75, 150] },
    { id: 'plate-club', name: 'Plate Club', group: 'Body', what: 'lb on your heaviest lift', value: heaviest, steps: [135, 185, 225, 315] },
    { id: 'gym-rat', name: 'Gym Rat', group: 'Body', what: 'days trained', value: gymDays, steps: [10, 50, 150, 365] },
    { id: 'bank-builder', name: 'Bank Builder', group: 'Money', what: 'dollars saved', value: saved, steps: [500, 1000, 5000, 10000] },
    { id: 'journal', name: 'Journal Keeper', group: 'Mind', what: 'notes written', value: (notes || []).length, steps: [5, 25, 100, 250] },
    { id: 'self-aware', name: 'Self-Aware', group: 'Mind', what: 'days you logged your mood', value: Object.keys(routine.moodLog || {}).length, steps: [7, 30, 90, 365] },
    { id: 'bounced-back', name: 'Bounced Back', group: 'Streaks', what: 'comebacks after a missed day', value: bounceDays(routine, today).length, steps: [1, 5, 15, 30] },
  ];
  return list.map(b => {
    const tier = b.steps.filter(s => b.value >= s).length; // 0 = locked
    const next = b.steps[tier];
    return { ...b, tier, tierName: tier ? TIER_NAMES[tier - 1] : 'Locked', next, nextName: next ? TIER_NAMES[tier] : null };
  });
}

// Everything the Build screen and the header badge need, in one call.
// `change` = OVR now minus OVR a week ago.
export function playerBuild(data, today = localDateStr(new Date())) {
  const now = computeStats(data, today);
  const weekAgo = computeStats(data, addDays(today, -7));
  const stats = now.stats.map((st, i) => ({ ...st, change: st.value - weekAgo.stats[i].value }));
  return { ...now, stats, change: now.ovr - weekAgo.ovr, ...computeXP(data), badges: computeBadges(data, today) };
}
