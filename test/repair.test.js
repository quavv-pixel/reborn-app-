/* Incomplete saved data must never lock someone out, and good data must pass through untouched.
   Run with: node test/repair.test.js */
import assert from 'node:assert/strict';
import { repairBudget, repairGym, repairNotes, repairRoutine } from '../src/lib/repair.js';
import { daysShownUp, weekSummary } from '../src/lib/progress.js';
import { hasEverTicked, wantsWelcomeBack } from '../src/lib/firstwin.js';
import { GUIDE_SECTIONS } from '../src/components/guideContent.js';
import { playerCardAlt, playerCardText } from '../src/lib/shareData.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message.split('\n').slice(0, 5).join('\n       ')); }
}
const T = '2026-12-25';

test('good data comes back exactly the same', () => {
  const gym = { workouts: [{ id: '1', date: T, exercise: 'Squat', sets: '3', reps: '5', weight: '185' }], split: [{ day: 'Mon', type: 'Push' }], favorites: ['Squat'] };
  const routine = { habits: [{ id: 'a', name: 'Walk', category: 'health', weeklyTarget: 3 }], logs: { [T]: ['a'] }, schedule: [], skips: { [T]: ['a'] }, restDays: [T], moodLog: { [T]: 4 }, runs: [{ id: 'r' }], challenge: null, shown: [T], friend: 'Koa' };
  const budget = { transactions: [{ id: 't', date: T, type: 'expense', amount: 5, category: 'x' }], weeklyPlan: [{ id: 'l', category: 'Food', amount: 5 }], bills: [], billPayments: {}, weeklyIncome: 10, goal: { name: 'Car', target: 5, saved: 1, targetDate: T, history: [{ id: 'h', date: T, amount: 1 }] } };
  const notes = { notes: [{ id: 'n', text: 'hi', tag: 'Idea', pinned: true, createdAt: T }] };
  for (const [fn, d] of [[repairGym, gym], [repairRoutine, routine], [repairBudget, budget], [repairNotes, notes]]) assert.deepEqual(fn(structuredClone(d), T), d);
});
test('nothing, null and the wrong kind of thing all become something usable', () => {
  for (const bad of [undefined, null, 'x', 7, [], {}]) {
    assert.deepEqual(repairGym(bad, T).workouts, []);
    assert.deepEqual(repairRoutine(bad, T).logs, {});
    assert.deepEqual(repairBudget(bad, T).transactions, []);
    assert.ok(repairBudget(bad, T).goal.targetDate);
    assert.deepEqual(repairNotes(bad, T).notes, []);
  }
});
test('broken entries are mended or skipped, the good ones beside them stay', () => {
  assert.deepEqual(repairRoutine({ logs: { [T]: ['a'], '2026-12-24': null, junk: ['a'] } }, T).logs, { [T]: ['a'], '2026-12-24': [] });
  assert.deepEqual(repairRoutine({ moodLog: { [T]: 9, '2026-12-24': 2 } }, T).moodLog, { '2026-12-24': 2 });
  assert.deepEqual(repairRoutine({ habits: [null, { id: 'a' }] }, T).habits, [{ id: 'a', name: 'Habit' }]);
  assert.deepEqual(repairGym({ workouts: [null, { id: '1', date: T, sets: '3' }, { id: '2', exercise: 'Row' }] }, T).workouts, [{ id: '1', date: T, sets: '3', exercise: 'Exercise' }]);
  assert.deepEqual(repairNotes({ notes: [{ id: '1' }, null] }, T).notes, [{ id: '1', text: '', tag: 'General', createdAt: T }]);
});
const kept = { habits: [], logs: { '2026-12-23': [], '2026-12-24': [] }, shown: ['2026-12-23', '2026-12-24'], restDays: [] };
test('after deleting a habit, the last 7 days still show the days you showed up', () => {
  assert.equal(weekSummary({ routine: kept, gym: { workouts: [] }, budget: {} }, T).daysShown, 2);
  assert.equal(daysShownUp(kept, [], T), 2);
});
test('deleting a habit does not turn you into a beginner, or into someone who was away', () => {
  assert.equal(hasEverTicked(kept), true);
  assert.equal(wantsWelcomeBack(kept, T), false);
});
test('no "OVR" in the Guide or on the share card, and the goal answer names a button that exists', () => {
  const words = GUIDE_SECTIONS.flatMap(s => s.items).map(i => i.q + ' ' + i.a).join(' ');
  assert.ok(!/OVR/.test(words)); assert.ok(!/“Edit goal”/.test(words)); assert.ok(/Mended One/.test(words));
  const d = { archetype: 'Rookie', ovr: 41, level: 2, label: '3 days' };
  assert.ok(!/OVR/.test(playerCardAlt(d) + playerCardText(d)));
});
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
