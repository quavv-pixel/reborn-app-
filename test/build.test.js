/* Tests for src/lib/build.js: the Real-Life Build (stats, OVR, XP, badges).
   Run: node test/build.test.js (part of npm test). */
import assert from 'assert';
import { computeStats, computeXP, computeBadges, playerBuild } from '../src/lib/build.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const TODAY = '2026-12-07';
const days = n => Array.from({ length: n }, (_, i) => {
  const d = new Date(Date.UTC(2026, 11, 7 - i));
  return d.toISOString().slice(0, 10);
});
const empty = () => ({
  routine: { habits: [], logs: {}, restDays: [], skips: {}, moodLog: {} },
  gym: { workouts: [] }, budget: { goal: { saved: 0, target: 10000, history: [] } }, notes: [],
});
const stat = (b, code) => b.stats.find(s => s.code === code).value;

console.log('\nstats');
test('a brand-new user starts at 40 everywhere (room to grow)', () => {
  const b = computeStats(empty(), TODAY);
  assert.ok(b.stats.every(s => s.value === 40)); assert.strictEqual(b.ovr, 40);
});
test('every stat stays within 1–99, even with huge numbers', () => {
  const d = empty();
  d.gym.workouts = days(28).flatMap(date => [{ date, exercise: 'Bench Press', weight: '500', reps: 5, sets: 5 }, { date, exercise: 'Running', muscle: 'Cardio' }]);
  d.budget.goal = { saved: 999999, target: 100, history: days(30).map(date => ({ date, amount: 100 })) };
  const b = computeStats(d, TODAY);
  assert.ok(b.stats.every(s => s.value >= 1 && s.value <= 99));
});
test('lifting raises Strength; cardio raises Endurance more than lifting alone', () => {
  const lift = empty(); lift.gym.workouts = days(8).map(date => ({ date, exercise: 'Squat', weight: '225' }));
  const run = empty(); run.gym.workouts = days(8).map(date => ({ date, exercise: 'Running', muscle: 'Cardio' }));
  assert.ok(stat(computeStats(lift, TODAY), 'STR') > 40);
  assert.ok(stat(computeStats(run, TODAY), 'END') > stat(computeStats(lift, TODAY), 'END'));
});
test('ticking every habit for 2 weeks gives high Discipline', () => {
  const d = empty();
  d.routine.habits = [{ id: 'h', name: 'Read', category: 'personal' }];
  for (const date of days(14)) d.routine.logs[date] = ['h'];
  assert.ok(stat(computeStats(d, TODAY), 'DIS') >= 85);
});
test('Wealth follows progress to the goal', () => {
  const d = empty(); d.budget.goal = { saved: 5000, target: 10000, history: [] };
  assert.strictEqual(stat(computeStats(d, TODAY), 'WLT'), 63); // 40 + 45 × 0.5
});
test('a week ago does not count money added since', () => {
  const d = empty(); d.budget.goal = { saved: 5000, target: 10000, history: [{ date: TODAY, amount: 5000 }] };
  const b = playerBuild(d, TODAY);
  assert.ok(b.change > 0, 'saving today should show the rating going up this week');
});
test('stats fade when you stop (old workouts fall out of the window)', () => {
  const d = empty(); d.gym.workouts = [{ date: '2026-10-01', exercise: 'Squat', weight: '225' }];
  assert.strictEqual(stat(computeStats(d, TODAY), 'STR'), 40);
});
test('archetype comes from your best stat', () => {
  const d = empty(); d.gym.workouts = days(10).map(date => ({ date, exercise: 'Squat', weight: '225' }));
  assert.ok(['Powerhouse', 'Engine', 'Two-Way Powerhouse', 'Two-Way Engine'].includes(computeStats(d, TODAY).archetype));
  assert.strictEqual(computeStats(empty(), TODAY).archetype, 'Rookie', 'a brand-new profile is a Rookie');
});

console.log('\nXP and badges');
test('XP and level grow with what you log', () => {
  const d = empty();
  d.routine.habits = [{ id: 'h', name: 'Read' }];
  d.routine.logs = { [TODAY]: ['h'] };
  d.gym.workouts = [{ date: TODAY, exercise: 'Squat', weight: '100' }];
  const x = computeXP(d);
  assert.strictEqual(x.xp, 25); assert.strictEqual(x.level, 1);
  assert.strictEqual(computeXP(empty()).level, 1);
  const big = empty(); big.notes = Array.from({ length: 100 }, () => ({}));
  assert.strictEqual(computeXP(big).level, 4); // 500 XP → level 4 (needs 450)
});
test('badge tiers: 185 lb lift = Silver Plate Club, next Gold at 225', () => {
  const d = empty(); d.gym.workouts = [{ date: TODAY, exercise: 'Bench Press', weight: '185' }];
  const b = computeBadges(d, TODAY).find(x => x.id === 'plate-club');
  assert.strictEqual(b.tierName, 'Silver'); assert.strictEqual(b.next, 225); assert.strictEqual(b.nextName, 'Gold');
});
test('a badge you have not started is Locked', () => {
  assert.ok(computeBadges(empty(), TODAY).every(b => b.tierName === 'Locked'));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
