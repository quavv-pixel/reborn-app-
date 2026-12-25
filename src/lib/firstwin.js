// Words and rules for a brand-new person's first minute, and for coming back
// after a break. Plain functions, no screen code, so they are easy to test.
// The wording is the team's agreed copy (growth/ui-copy-round2.md).
import { addDays, daysBetween } from './utils.js';

// "Pick 3 easy ones to start": small habits anyone can do today. The person
// chooses; nothing is added behind their back.
export const STARTERS = [
  { name: 'Drink a glass of water', category: 'health' },
  { name: 'Walk for 10 minutes', category: 'health' },
  { name: 'Read 10 pages', category: 'personal' },
  { name: 'Stretch for 5 minutes', category: 'health' },
  { name: 'Make my bed', category: 'personal' },
  { name: 'Phone away 30 min before bed', category: 'sleep' },
  { name: 'Write one line in Notes', category: 'personal' },
];

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// The starter chips are only for a profile with no habits at all.
export function wantsStarters(routine) {
  return (routine.habits || []).length === 0;
}

// For each starter: the habit that was made from it (matched by name, ignoring
// capital letters), or null. A picked chip shows a tick; tapping it again removes that habit.
export function starterPicks(routine) {
  return STARTERS.map(s => ({ ...s, habit: (routine.habits || []).find(h => same(h.name, s.name)) || null }));
}

// "0 of 3 added" … "3 of 3 added", then "4 added". Picking more than 3 is fine.
export function pickedText(n) {
  return n > 3 ? `${n} added` : `${n} of 3 added`;
}

// Has the person ever ticked a habit (on any day)?
export function hasEverTicked(routine) {
  return (routine.shown || []).length > 0 || Object.keys(routine.logs || {}).some(d => (routine.logs[d] || []).length > 0);
}

// How many whole days with nothing done sit between the last day the person
// showed up and today? Rest days don't count as missed. Returns 0 for someone
// who has never ticked anything (that's a new person, not a returning one) and
// when they've already done something today.
// `extraDays` lets other activity (like workouts) count as showing up.
export function missedDaysAway(routine, today, extraDays = []) {
  const days = Object.keys(routine.logs || {}).filter(d => (routine.logs[d] || []).length > 0).concat(routine.shown || [], extraDays);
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

// Show the welcome-back card: away 2 or more full days, and today isn't a rest day.
export function wantsWelcomeBack(routine, today, extraDays = []) {
  if ((routine.restDays || []).includes(today)) return false;
  return missedDaysAway(routine, today, extraDays) >= 2;
}

// Words for the welcome-back card. Kind and true: it only states what is there.
export const welcomeBackTitle = firstName => (firstName ? `Welcome back, ${firstName}.` : 'Welcome back.');
export function welcomeBackText(bestRun) {
  return bestRun >= 3
    ? `Your best run was ${bestRun} days. That’s still yours. Today can be day 1 of the next one.`
    : 'Good to see you. One small habit today is plenty.';
}

// The words beside a flame. `current` and `best` are in `unit` ("days" or
// "weeks"). Returns what to show and what a screen reader says, or nulls.
//  - best 0 or 1: no "Best" label (no tiny numbers)
//  - current equals best and best is 3+: "Your best"
//  - otherwise: "Best 12"
//  - the flame is hidden when current is 0
export function streakWords(current, best, unit = 'days') {
  const one = unit.replace(/s$/, '');
  const u = n => `${n} ${n === 1 ? one : unit}`;
  const showFlame = current > 0;
  const showBest = best >= 2;
  const bestText = !showBest ? '' : current === best && best >= 3 ? 'Your best' : `Best ${best}`;
  const label = current > 0
    ? `Current streak ${u(current)}.${best > 0 ? ` Best streak ${u(best)}.` : ''}`
    : best > 0 ? `No current streak. Best streak ${u(best)}.` : '';
  return { showFlame, bestText, label };
}
