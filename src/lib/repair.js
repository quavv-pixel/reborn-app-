// Run on every load. Saved data that is incomplete (an odd backup file, an
// interrupted sync, a very old version) must never stop the app from opening.
// Missing parts are filled in and unreadable entries skipped; good data passes
// through unchanged. Pure functions, unit-tested in test/repair.test.js.
import { defaultTargetDate, todayStr } from './utils.js';
import { DEFAULT_SPLIT } from './constants.js';

const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
const words = (v, fallback) => (typeof v === 'string' ? v : fallback);
// { 'YYYY-MM-DD': [ids] }: anything that isn't a list becomes an empty one.
const dayLists = v => Object.fromEntries(Object.entries(obj(v)).filter(([d]) => isDay(d)).map(([d, ids]) => [d, Array.isArray(ids) ? ids : []]));

export function repairGym(data) {
  const g = obj(data);
  return { ...g, workouts: list(g.workouts).filter(w => isDay(w.date)).map(w => ({ ...w, exercise: words(w.exercise, 'Exercise') })),
    split: Array.isArray(g.split) && g.split.length ? g.split.map((s, i) => ({ ...obj(s), day: words(obj(s).day, (DEFAULT_SPLIT[i] || {}).day || ''), type: words(obj(s).type, 'Rest') })) : DEFAULT_SPLIT,
    favorites: Array.isArray(g.favorites) ? g.favorites : [] };
}
export function repairRoutine(data) {
  const r = obj(data);
  const out = { ...r, habits: list(r.habits).map((h, i) => ({ ...h, id: h.id || `habit-${i}`, name: words(h.name, 'Habit') })),
    logs: dayLists(r.logs), skips: dayLists(r.skips), schedule: list(r.schedule), restDays: Array.isArray(r.restDays) ? r.restDays.filter(isDay) : [], runs: list(r.runs),
    moodLog: Object.fromEntries(Object.entries(obj(r.moodLog)).filter(([d, m]) => isDay(d) && Number.isInteger(m) && m >= 0 && m <= 4)),
    challenge: r.challenge && typeof r.challenge === 'object' ? r.challenge : null };
  if ('shown' in r) out.shown = Array.isArray(r.shown) ? r.shown.filter(isDay) : [];
  if ('friend' in r) out.friend = words(r.friend, '');
  return out;
}
export function repairBudget(data, today = todayStr()) {
  const b = obj(data), g = obj(b.goal);
  return { ...b, transactions: list(b.transactions).filter(t => isDay(t.date)).map(t => ({ ...t, category: words(t.category, '') })),
    weeklyPlan: list(b.weeklyPlan).map(l => ({ ...l, category: words(l.category, '') })), bills: list(b.bills), billPayments: obj(b.billPayments), weeklyIncome: Number(b.weeklyIncome) || 0,
    goal: b.goal && typeof b.goal === 'object'
      ? { ...g, name: words(g.name, 'Savings'), targetDate: isDay(g.targetDate) ? g.targetDate : defaultTargetDate(), history: list(g.history).map(e => (isDay(e.date) ? e : { ...e, date: today })) }
      : { name: 'Savings', target: 1000, saved: 0, targetDate: defaultTargetDate(), history: [] } };
}
export function repairNotes(data, today = todayStr()) {
  const n = obj(data);
  return { ...n, notes: list(n.notes).map(x => ({ ...x, text: words(x.text, ''), tag: words(x.tag, 'General'), createdAt: isDay(x.createdAt) ? x.createdAt : today })) };
}
