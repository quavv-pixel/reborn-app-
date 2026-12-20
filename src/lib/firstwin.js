// Words and rules for a brand-new person's first minute, and for coming back
// after a break. Plain functions, no screen code, so they are easy to test.
import { addDays, daysBetween } from './utils.js';

// "Pick 3 easy ones to start": small habits anyone can do today. The person
// chooses; nothing is added behind their back.
export const STARTERS = [
  { name: 'Drink water', category: 'health' },
  { name: '10-minute walk', category: 'health' },
  { name: 'Read 10 pages', category: 'personal' },
  { name: 'Stretch', category: 'health' },
  { name: 'Make my bed', category: 'personal' },
  { name: 'No phone after 11pm', category: 'sleep' },
  { name: 'Plan tomorrow', category: 'work' },
  { name: 'Tidy up for 5 minutes', category: 'personal' },
];

// The starter chips are for people just beginning: fewer than 3 habits, and no
// ticks from any earlier day yet.
export function wantsStarters(routine, today) {
  if ((routine.habits || []).length >= 3) return false;
  return !Object.keys(routine.logs || {}).some(d => d < today && (routine.logs[d] || []).length > 0);
}

// Starters not already in the list (same name, ignoring capital letters).
export function freeStarters(routine) {
  const have = new Set((routine.habits || []).map(h => h.name.trim().toLowerCase()));
  return STARTERS.filter(s => !have.has(s.name.toLowerCase()));
}

// How many whole days with nothing done sit between the last day the person
// showed up and today? Rest days don't count as missed. Returns 0 for someone
// who has never ticked anything (that's a new person, not a returning one) and
// when they've already done something today.
// `extraDays` lets other activity (like workouts) count as showing up.
export function missedDaysAway(routine, today, extraDays = []) {
  const days = Object.keys(routine.logs || {}).filter(d => (routine.logs[d] || []).length > 0).concat(extraDays);
  const past = days.filter(d => d <= today).sort();
  if (!past.length) return 0;
  const last = past[past.length - 1];
  if (last === today) return 0;
  const rest = new Set(routine.restDays || []);
  let missed = 0;
  for (let n = daysBetween(last, today) - 1, d = addDays(last, 1); n > 0; n--, d = addDays(d, 1)) {
    if (!rest.has(d)) missed++;
  }
  return missed;
}

// Words for the welcome-back card. Kind and true: it only states what is there.
export function welcomeBackText(bestRun) {
  return bestRun >= 2
    ? `Your best run is ${bestRun} days, and it's still yours. Start a new one today?`
    : 'It’s good to see you. One small tick today is a fresh start.';
}
