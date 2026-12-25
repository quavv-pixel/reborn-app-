/* Tests for the Gym book (src/lib/gymBook.js) and the Gym Progress app's
   numbers (src/lib/gymStats.js). Run: node test/gym.test.js (part of npm test). */
import assert from 'assert';
import { readFileSync, existsSync } from 'fs';
import { findInBook, searchBook, normName, frameUrl } from '../src/lib/gymBook.js';
import { readProfiles, est1RM, volumeOf, overview, weeklySeries, heatmap, exerciseHistory, recordTimeline, muscleSplit, toCSV, weekStart } from '../src/lib/gymStats.js';
import { isTimedCardio, workoutLine } from '../src/lib/constants.js';
import { ALL_EXERCISES, EXERCISES_BY_MUSCLE, MUSCLE_GROUPS, muscleForExercise } from '../src/lib/constants.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};

const catalog = JSON.parse(readFileSync(new URL('../public/workout-guide/catalog.json', import.meta.url)));

console.log('\ngym book');
test('302 exercises, each with three frames on disk', () => {
  assert.strictEqual(catalog.length, 302);
  for (const e of catalog) for (const n of [1, 2, 3]) {
    assert.ok(existsSync(new URL(`../public/workout-guide/${e.slug}/frame-${n}.svg`, import.meta.url)), `${e.slug} frame ${n}`);
  }
});
test('every exercise sits in one of the Gym tab muscle groups', () => {
  for (const e of catalog) assert.ok(MUSCLE_GROUPS.includes(e.group), `${e.name}: ${e.group}`);
});
test('Rear Delts: its own group, every exercise has a drawing, the book filter finds them', () => {
  assert.ok(MUSCLE_GROUPS.includes('Rear Delts'));
  for (const n of EXERCISES_BY_MUSCLE['Rear Delts']) assert.ok(findInBook(catalog, n), n);
  assert.strictEqual(muscleForExercise('Rear Delt Fly'), 'Rear Delts');
  const hits = searchBook(catalog, { group: 'Rear Delts' }).map(e => e.name);
  assert.ok(hits.includes('Rear Delt Fly') && hits.includes('Reverse Pec Deck'), hits.join(', '));
});
test('licence and attribution ship with the drawings', () => {
  assert.ok(existsSync(new URL('../public/workout-guide/LICENSE-ASSETS', import.meta.url)));
  assert.ok(existsSync(new URL('../public/workout-guide/ATTRIBUTION.md', import.meta.url)));
});
test('Trackrise names find their drawing despite plurals and punctuation', () => {
  assert.strictEqual(findInBook(catalog, 'Pull-ups').slug, 'pull-up');
  assert.strictEqual(findInBook(catalog, 'Dips').name, 'Dip');
  assert.strictEqual(findInBook(catalog, 'Shrugs').name, 'Barbell Shrug');
  assert.strictEqual(findInBook(catalog, "Farmer's Carry").name, 'Farmer Carry');
  assert.strictEqual(findInBook(catalog, 'Something made up'), null);
});
test('most of Trackrise\'s built-in exercises have a drawing', () => {
  const found = ALL_EXERCISES.filter(n => findInBook(catalog, n)).length;
  assert.ok(found >= 58, `only ${found} of ${ALL_EXERCISES.length}`);
});
test('search matches name, muscle and equipment words', () => {
  assert.ok(searchBook(catalog, { query: 'romanian' }).every(e => /romanian/i.test(e.name)));
  assert.ok(searchBook(catalog, { query: 'chest dumbbell' }).some(e => e.name === 'Dumbbell Bench Press'));
  assert.ok(searchBook(catalog, { group: 'Legs', equipment: 'Barbell' }).every(e => e.group === 'Legs' && e.equipment === 'Barbell'));
  assert.strictEqual(searchBook(catalog, {}).length, 302);
});
test('normName ignores case, dashes and a plural s', () => assert.strictEqual(normName('Push-Ups'), normName('push up')));
test('frame urls point into workout-guide/', () => assert.strictEqual(frameUrl('squat', 2), '/workout-guide/squat/frame-2.svg'));

console.log('\ngym progress');
const W = (date, exercise, sets, reps, weight, muscle = '') => ({ id: date + exercise + weight, date, exercise, sets: String(sets), reps: String(reps), weight: String(weight), muscle });
const workouts = [
  W('2026-12-07', 'Bench Press', 3, 5, 185, 'Chest'),
  W('2026-12-07', 'Pull-ups', 3, 8, '', 'Back'),
  W('2026-12-03', 'Bench Press', 3, 5, 175, 'Chest'),
  W('2026-12-01', 'Squat', 4, 5, 225),
  W('2026-11-24', 'Bench Press', 3, 8, 165, 'Chest'),
  W('2026-11-10', 'Bench Press', 3, 8, 155, 'Chest'),
];
const TODAY = '2026-12-07'; // a Monday

test('reads every profile from Trackrise\'s storage blob', () => {
  const all = {
    'profiles-list': JSON.stringify([{ name: 'Sam', passHash: 'abc', salt: 's1' }, 'Old']),
    'p:Sam:gym-data': JSON.stringify({ workouts, split: [] }),
    'p:Orphan:gym-data': JSON.stringify({ workouts: [W('2026-12-01', 'Squat', 1, 1, 100)] }),
    'p:Sam:budget-data': '{}',
  };
  const ps = readProfiles(all);
  assert.deepStrictEqual(ps.map(p => p.name), ['Sam', 'Old', 'Orphan']);
  assert.strictEqual(ps[0].workouts.length, 6);
  assert.strictEqual(ps[0].passHash, 'abc');
  assert.strictEqual(ps[1].workouts.length, 0);
});
test('broken data never crashes the reader', () => {
  assert.deepStrictEqual(readProfiles({ 'profiles-list': 'not json', 'p:X:gym-data': '{bad' })[0].workouts, []);
  assert.deepStrictEqual(readProfiles({}), []);
});
test('estimated 1RM (Epley), capped at 12 reps', () => {
  assert.strictEqual(est1RM(200, 1), 200);
  assert.strictEqual(est1RM(200, 5), 233);
  assert.strictEqual(est1RM(100, 30), est1RM(100, 12));
  assert.strictEqual(est1RM('', 10), 0);
});
test('volume is sets × reps × weight', () => assert.strictEqual(volumeOf(W('x', 'y', 3, 5, 100)), 1500));
test('weeks start on Monday', () => {
  assert.strictEqual(weekStart('2026-12-07'), '2026-12-07');
  assert.strictEqual(weekStart('2026-12-06'), '2026-11-30');
});
test('overview counts sessions, this week and the week streak', () => {
  const o = overview(workouts, TODAY);
  assert.strictEqual(o.sessions, 5);
  assert.strictEqual(o.thisWeek, 1);
  assert.strictEqual(o.thisMonth, 3);
  assert.strictEqual(o.weekStreak, 3); // this week, last week, the week before; Nov 17 week is empty
  assert.strictEqual(o.exercises, 3);
  assert.strictEqual(o.first, '2026-11-10');
});
test('weekly series has 12 weeks ending this week', () => {
  const s = weeklySeries(workouts, TODAY, 12);
  assert.strictEqual(s.length, 12);
  assert.strictEqual(s[11].week, '2026-12-07');
  assert.strictEqual(s[11].volume, 3 * 5 * 185);
  assert.strictEqual(s[10].sessions, 2);
});
test('heatmap leaves future days blank', () => {
  const h = heatmap(workouts, TODAY, 4);
  assert.strictEqual(h.length, 4);
  assert.strictEqual(h[3][0].count, 2);
  assert.strictEqual(h[3][1].count, null);
});
test('exercise history: best, change and a point per day', () => {
  const bench = exerciseHistory(workouts).find(e => e.name === 'Bench Press');
  assert.strictEqual(bench.sessions, 4);
  assert.strictEqual(bench.best.weight, 185);
  assert.strictEqual(bench.change, 30);
  assert.deepStrictEqual(bench.points.map(p => p.top), [155, 165, 175, 185]);
  const pull = exerciseHistory(workouts).find(e => e.name === 'Pull-ups');
  assert.strictEqual(pull.maxReps, 8);
});
test('records list each time a weight was beaten, newest first', () => {
  const r = recordTimeline(workouts);
  assert.deepStrictEqual(r.map(x => x.weight), [185, 175, 165]);
  assert.strictEqual(r[0].previous, 175);
});
test('muscle split falls back to the exercise\'s usual group', () => {
  const s = muscleSplit(workouts);
  assert.strictEqual(s[0].group, 'Chest');
  assert.ok(s.some(x => x.group === 'Legs')); // Squat had no tag
});
test('CSV export is oldest first with a header', () => {
  const lines = toCSV(workouts).trim().split('\n');
  assert.strictEqual(lines[0], 'date,exercise,muscle,sets,reps,weight_lb,volume_lb,est_1rm_lb,minutes,miles');
  assert.ok(lines[1].startsWith('2026-11-10,Bench Press,Chest,3,8,155,3720,'));
  assert.strictEqual(lines.length, 7);
});

test('records on the same day count in the order you lifted them (newest-first storage)', () => {
  const t = recordTimeline([
    { date: '2026-12-01', exercise: 'Bench Press', weight: '235' },
    { date: '2026-12-01', exercise: 'Bench Press', weight: '225' },
  ]);
  assert.strictEqual(t.length, 1);
  assert.strictEqual(t[0].previous, 225); assert.strictEqual(t[0].weight, 235);
});

test('cardio done for time is logged as minutes, not weight x reps', () => {
  assert.ok(isTimedCardio('Incline Walk'));
  assert.ok(isTimedCardio('Treadmill Incline Walk'), 'Gym book cardio counts too');
  assert.ok(isTimedCardio('Some Custom Run', 'Cardio'));
  assert.ok(!isTimedCardio('Burpees'), 'burpees are counted in reps');
  assert.ok(!isTimedCardio('Bench Press'));
  assert.strictEqual(workoutLine({ minutes: '25', miles: '1.2' }), '25 min · 1.2 mi');
  assert.strictEqual(workoutLine({ minutes: '30' }), '30 min');
  assert.strictEqual(workoutLine({ sets: '3', reps: '8', weight: '135' }), '3×8 @ 135 lb');
  const h = exerciseHistory([{ date: '2026-12-07', exercise: 'Incline Walk', muscle: 'Cardio', minutes: '25', miles: '1.2' }])[0];
  assert.strictEqual(h.maxMinutes, 25);
  assert.ok(toCSV([{ date: '2026-12-07', exercise: 'Incline Walk', muscle: 'Cardio', minutes: '25', miles: '1.2' }]).includes(',25,1.2'));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
