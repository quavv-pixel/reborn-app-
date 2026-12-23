/* Changing a weekly target must not re-judge the weeks already played (Tester's bug A).
   A habit "3 days a week" done 3 days in each of the last 5 weeks has a 5-week
   streak. Raising the goal to 4 used to wipe streak AND Best to 0. Now each week
   keeps the target it was played under (habit.targets = [{ from: Monday, target }]). */
import assert from 'node:assert/strict';
import { currentWeekStreak, bestWeekStreak, weekStartOf, weeklyProgress, targetForWeek, withWeeklyTarget } from '../src/lib/progress.js';
import { addDays } from '../src/lib/utils.js';

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); } };

const today = '2026-02-12';                 // a Thursday
const mon = weekStartOf(today);
const logs = {};
for (let w = 5; w >= 1; w--) for (let i = 0; i < 3; i++) logs[addDays(mon, -7 * w + i)] = ['h'];
const routine = { habits: [], logs, restDays: [], skips: {} };
const three = { id: 'h', weeklyTarget: 3 };

test('baseline: 3 a week, 5 finished weeks in a row', () => {
  assert.equal(currentWeekStreak(three, routine, today), 5);
  assert.equal(bestWeekStreak(three, routine, today), 5);
});

const four = withWeeklyTarget(three, 4, today);
test('raising the target to 4 keeps the 5 weeks already won', () => {
  assert.equal(four.weeklyTarget, 4);
  assert.equal(currentWeekStreak(four, routine, today), 5);
  assert.equal(bestWeekStreak(four, routine, today), 5);
});
test('old weeks keep 3, this week (and later) needs 4', () => {
  assert.equal(targetForWeek(four, addDays(mon, -7)), 3);
  assert.equal(targetForWeek(four, mon), 4);
  assert.equal(targetForWeek(four, addDays(mon, 14)), 4);
  assert.equal(weeklyProgress(four, routine, today, addDays(mon, -7)).need, 3);
  assert.equal(weeklyProgress(four, routine, today, today).need, 4);
});
test('changing twice in the same week: only the last value counts for that week', () => {
  const twice = withWeeklyTarget(withWeeklyTarget(three, 5, today), 4, today);
  assert.equal(targetForWeek(twice, mon), 4);
  assert.equal(targetForWeek(twice, addDays(mon, -7)), 3);
  assert.equal(twice.targets.filter(t => t.from === mon).length, 1);
});
test('a habit that never had a history still works (old saved data)', () => {
  assert.equal(targetForWeek({ id: 'h', weeklyTarget: 2 }, '2020-01-06'), 2);
});
test('switching to every day removes the weekly target and its history', () => {
  const daily = withWeeklyTarget(four, 0, today);
  assert.equal('weeklyTarget' in daily, false);
  assert.equal('targets' in daily, false);
});
test('daily -> weekly starts a fresh history from this week', () => {
  const w = withWeeklyTarget({ id: 'x' }, 2, today);
  assert.equal(w.weeklyTarget, 2);
  assert.equal(targetForWeek(w, mon), 2);
  assert.equal(targetForWeek(w, addDays(mon, -70)), 2);
});
test('setting the same target again changes nothing', () => {
  assert.equal(withWeeklyTarget(three, 3, today), three);
});
test('a broken history entry is ignored, never crashes', () => {
  const bad = { id: 'h', weeklyTarget: 4, targets: [null, { from: 7, target: 'x' }, { from: mon, target: 4 }] };
  assert.equal(targetForWeek(bad, addDays(mon, -7)), 4);
});

console.log(`weekly target change: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
