/* Tests for src/lib/milestones.js and the "days shown up" numbers in progress.js.
   Run: node test/milestones.test.js (part of npm test). */
import assert from 'assert';
import { MILESTONES, crossedMilestone, milestoneCopy } from '../src/lib/milestones.js';
import { daysShownUp, topStreak, weekSummary } from '../src/lib/progress.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const TODAY = '2026-11-26';
const R = (logs = {}, extra = {}) => ({ habits: [{ id: 'h', name: 'H' }], logs, skips: {}, restDays: [], ...extra });

console.log('\nmilestones');
test('the milestones are 7, 30, 100 and 365 days', () => assert.deepStrictEqual(MILESTONES, [7, 30, 100, 365]));
test('reaching 7 from 6 is a milestone, 7 from 7 or 8 from 7 is not', () => {
  assert.strictEqual(crossedMilestone(6, 7), 7);
  assert.strictEqual(crossedMilestone(7, 7), null);
  assert.strictEqual(crossedMilestone(7, 8), null);
  assert.strictEqual(crossedMilestone(29, 30), 30);
  assert.strictEqual(crossedMilestone(99, 100), 100);
});
test('going down (undo a tick) is never a milestone', () => assert.strictEqual(crossedMilestone(7, 6), null));
test('an already-celebrated milestone does not come back after undo + tick again', () => {
  assert.strictEqual(crossedMilestone(6, 7, 7), null);
  assert.strictEqual(crossedMilestone(6, 7, 0), 7);
  assert.strictEqual(crossedMilestone(29, 30, 7), 30);
});
test('a big jump (cloud sync, import) does not throw a party', () => {
  assert.strictEqual(crossedMilestone(0, 40), null);
  assert.strictEqual(crossedMilestone(5, 9), null);
});
test('every milestone has words, and a name is passed through', () => {
  for (const m of MILESTONES) {
    const c = milestoneCopy(m, 'Alex');
    assert.ok(c.title && c.text && c.kicker, String(m));
    assert.strictEqual(c.label, `Day ${m}`);
    assert.strictEqual(c.name, 'Alex');
  }
  assert.strictEqual(milestoneCopy(500).label, 'Day 500');
});

console.log('\ndays shown up');
test('counts each day with a tick or a workout once', () => {
  const r = R({ '2026-11-20': ['h'], '2026-11-21': ['h'], '2026-11-22': [] });
  assert.strictEqual(daysShownUp(r, [], TODAY), 2);
  assert.strictEqual(daysShownUp(r, ['2026-11-21', '2026-11-23', '2026-11-23'], TODAY), 3);
});
test('a missed day never takes one away', () => {
  const r = R({ '2026-11-20': ['h'], '2026-11-24': ['h'] });
  assert.strictEqual(daysShownUp(r, [], TODAY), 2);
});
test('future days and an empty profile are 0', () => {
  assert.strictEqual(daysShownUp(R({ '2026-12-30': ['h'] }), [], TODAY), 0);
  assert.strictEqual(daysShownUp(R(), [], TODAY), 0);
  assert.strictEqual(daysShownUp({}, undefined, TODAY), 0);
});
test('the week summary counts days shown up (habit or workout) with a dot per day', () => {
  const s = weekSummary({
    routine: R({ '2026-11-20': ['h'], '2026-11-26': ['h'] }),
    gym: { workouts: [{ date: '2026-11-22' }, { date: '2026-11-22' }, { date: '2026-11-01' }] },
    budget: { goal: {} },
  }, TODAY);
  assert.strictEqual(s.daysShown, 3);
  assert.strictEqual(s.shown.length, 7);
  assert.strictEqual(s.shown[0].date, '2026-11-20');
  assert.strictEqual(s.shown[6].date, TODAY);
  assert.deepStrictEqual(s.shown.map(d => d.shown), [true, false, true, false, false, false, true]);
  assert.strictEqual(s.bestCount, 1);
});
test('an empty week shows 0 days and no best moment', () => {
  const s = weekSummary({ routine: R(), gym: { workouts: [] }, budget: { goal: {} } }, TODAY);
  assert.strictEqual(s.daysShown, 0);
  assert.strictEqual(s.bestDay, null);
});

console.log('\ntop streak (Home flame)');
test('the biggest current streak and the best run ever', () => {
  const logs = {};
  for (const d of ['2026-11-26', '2026-11-25', '2026-11-24']) logs[d] = ['a'];
  for (const d of ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05']) logs[d] = ['a'];
  const r = R(logs, { habits: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] });
  assert.deepStrictEqual(topStreak(r, TODAY), { current: 3, best: 5 });
});
test('weekly habits stay out, no habits is 0/0', () => {
  const r = R({ [TODAY]: ['w'] }, { habits: [{ id: 'w', name: 'W', weeklyTarget: 3 }] });
  assert.deepStrictEqual(topStreak(r, TODAY), { current: 0, best: 0 });
  assert.deepStrictEqual(topStreak({ habits: [], logs: {} }, TODAY), { current: 0, best: 0 });
});

console.log(`\nmilestones: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
