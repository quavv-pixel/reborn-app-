// Budget math, kept separate from the screen so it can be tested:
// which plan line is "savings", what's paid this week, how fast you're
// saving and when you'll reach the goal.
import { addDays, daysBetween } from './utils.js';
import { weekStart } from './gymStats.js';


const MAX_WEEKS_AHEAD = 52 * 100; // no finish date more than 100 years away
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };

export { weekStart };

// Has the person made a savings goal? A new profile starts with a placeholder
// ("Savings", $1,000, $0 saved) that they never typed, so it doesn't count
// until they change it or save something.
export function goalIsSet(goal) {
  if (!goal) return false;
  const g = goal;
  if (g.userSet) return true; // they pressed Save on the goal form
  const untouched = (g.name || 'Savings') === 'Savings' && num(g.target) === 1000 && num(g.saved) === 0 && !(g.history || []).length;
  return !untouched;
}

// A plan line counts as savings if it says "saving" or names your goal.
export function isSavingsLine(line, goalName) {
  const c = (line.category || '').toLowerCase();
  const g = (goalName || '').trim().toLowerCase();
  return c.includes('saving') || (g.length > 0 && c.includes(g));
}

// Plan ticks are for THIS week only: a line ticked last week shows unticked
// again on Monday without anyone having to clear it.
export function paidThisWeek(line, today) {
  return line.doneWeek === weekStart(today);
}

// "Mon Dec 7 – Sun Dec 13"
export function weekRange(today) {
  const start = weekStart(today), end = addDays(start, 6);
  const f = s => new Date(s + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${f(start)} – ${f(end)}`;
}

// Money put into savings in each of the last `weeks` weeks, oldest first.
export function savingsByWeek(history, today, weeks = 8) {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const out = Array.from({ length: weeks }, (_, i) => ({ week: addDays(first, 7 * i), total: 0 }));
  for (const e of history || []) {
    if (!e || !e.date || e.date < first) continue;
    const i = Math.round(daysBetween(first, weekStart(e.date)) / 7);
    if (i >= 0 && i < weeks) out[i].total += num(e.amount);
  }
  return out;
}

// How fast you're saving per week and when you'll get there.
// Uses the plan's savings line if you have one; otherwise your real average
// over the last 4 weeks.
export function savingsPace({ goal, weeklyPlan }, today) {
  const saved = num(goal.saved), target = num(goal.target);
  const left = Math.max(0, target - saved);
  const planned = (weeklyPlan || []).filter(l => isSavingsLine(l, goal.name)).reduce((a, l) => a + num(l.amount), 0);
  const recent = savingsByWeek(goal.history, today, 4).reduce((a, w) => a + w.total, 0) / 4;
  const perWeek = planned > 0 ? planned : recent;
  const source = planned > 0 ? 'plan' : recent > 0 ? 'average' : 'none';
  if (left === 0) return { perWeek, source, left, weeksLeft: 0, eta: today, done: target > 0 };
  if (perWeek <= 0) return { perWeek: 0, source, left, weeksLeft: null, eta: null, done: false };
  const weeksLeft = Math.ceil(left / perWeek);
  // A typo'd goal (or a tiny weekly amount) can mean millions of years. A date that far
  // out doesn't exist, and addDays would throw and blank the whole Budget tab.
  if (weeksLeft > MAX_WEEKS_AHEAD) return { perWeek, source, left, weeksLeft: null, eta: null, done: false };
  return { perWeek, source, left, weeksLeft, eta: addDays(today, weeksLeft * 7), done: false };
}

// Where each week's income goes, for the stacked bar: plan lines plus
// whatever is left over (or how far over you are).
export function weekBreakdown(income, weeklyPlan) {
  const inc = Math.max(0, num(income));
  const spent = (weeklyPlan || []).reduce((a, l) => a + Math.max(0, num(l.amount)), 0);
  return { income: inc, planned: spent, left: inc - spent };
}
