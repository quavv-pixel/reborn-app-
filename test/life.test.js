/* The Mended One, habit looks, the muscle map, and the promise that "days shown up"
   never goes down. Run with: node test/life.test.js */
import assert from 'node:assert/strict';
import { CRACK_DAYS, STAGES, balloonSpots, mixHex, trayColumns, healedCracks, homeHeadline, lookFor, muscleWork, musclesFor, nextCrack, nextStage, stageFor, strengthLine } from '../src/lib/life.js';
import { daysShownUp } from '../src/lib/progress.js';
import { dropHabitTicks, putBackHabitTicks } from '../src/lib/habits.js';
import { EXERCISES_BY_MUSCLE, isTimedCardio } from '../src/lib/constants.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message.split('\n').slice(0, 6).join('\n       ')); }
}
const T = '2026-12-25';

test('the Mended One changes at 0, 1, 7, 30 and 100 days', () => {
  assert.deepEqual([0, 1, 6, 7, 29, 30, 99, 100, 900].map(n => stageFor(n).id), ['shards', 'risen', 'risen', 'standing', 'standing', 'crowned', 'crowned', 'golden', 'golden']);
  assert.equal(nextStage(8).at, 30);
  assert.equal(nextStage(100), null);
  assert.equal(STAGES.length, 5);
});
test('ten cracks heal, the first on day 1 and the last on day 100', () => {
  assert.deepEqual([0, 1, 2, 3, 99, 100, 500].map(healedCracks), [0, 1, 2, 2, 9, 10, 10]);
  assert.equal(CRACK_DAYS.length, 10);
  assert.equal(nextCrack(50), 60);
  assert.equal(nextCrack(100), null);
});
test('deleting a habit keeps every day you showed up', () => {
  const r = { logs: { '2026-12-20': ['a'], '2026-12-21': ['a', 'b'], '2026-12-22': ['b'] } };
  const { logs, shown, days, kept } = dropHabitTicks(r, 'a');
  assert.deepEqual(logs, { '2026-12-20': [], '2026-12-21': ['b'], '2026-12-22': ['b'] });
  assert.equal(daysShownUp({ logs, shown }, [], T), 3);
  assert.deepEqual(days, ['2026-12-20', '2026-12-21']);
  assert.deepEqual(kept, ['2026-12-20']);
});
test('Undo puts the ticks back and leaves nothing behind', () => {
  const r = { logs: { '2026-12-20': ['a'], '2026-12-21': ['a', 'b'] }, shown: ['2026-12-01'] };
  const gone = dropHabitTicks(r, 'a');
  const back = putBackHabitTicks({ ...r, logs: gone.logs, shown: gone.shown }, 'a', gone);
  assert.deepEqual(back.logs['2026-12-20'], ['a']);
  assert.deepEqual([...back.logs['2026-12-21']].sort(), ['a', 'b']);
  assert.deepEqual(back.shown, ['2026-12-01']);
});
test('kept days are not counted twice, nor from the future', () => {
  assert.equal(daysShownUp({ logs: { [T]: ['a'] }, shown: [T, '2027-01-01'] }, [T], T), 1);
});
test('icons match whole words, and neighbours differ in colour', () => {
  assert.equal(lookFor('Drink a glass of water', 0).icon, 'water');
  assert.equal(lookFor('Phone away 30 min before bed', 0).icon, 'phone');
  assert.equal(lookFor('Bread baking', 0).icon, 'spark');
  assert.notEqual(lookFor('a', 0).color, lookFor('a', 1).color);
  assert.ok(lookFor('a', 99).color && lookFor('a', -1).color);
});
test('the everyday names people really type get a fitting icon', () => {
  const icon = n => lookFor(n, 0).icon;
  assert.deepEqual(['WORK OUT', 'CARDIO', 'OMAD', 'NO JUNK FOOD', 'WAKE UP EARLY'].map(icon), ['gym', 'walk', 'food', 'food', 'bed']);
  assert.equal(icon('Be steadfast'), 'spark');
});
test('nine habits get nine colours', () => assert.equal(new Set(Array.from({ length: 9 }, (_, i) => lookFor('a', i).color)).size, 9));
test('balloons never leave the drawing, and no two sit on the same spot', () => {
  for (let n = 0; n <= 30; n++) {
    const s = balloonSpots(n);
    assert.equal(s.length, Math.min(n, 15));
    assert.ok(s.every(b => b.x - b.r >= 0 && b.x + b.r <= 320 && b.y - b.r * 1.17 >= 0 && b.y + b.r * 1.17 < 190), `${n} balloons fit`);
    assert.ok(s.every((a, i) => s.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > a.r)), `${n} balloons apart`);
  }
});
test('long words get a wider place in the tray', () => {
  const nine = ['WAKE UP EARLY', 'WORK OUT', 'CARDIO', 'SLEEP EARLY', 'OMAD', 'NO JUNK FOOD', 'Read', 'Water', 'No phone'];
  assert.equal(trayColumns(nine), 5); assert.equal(trayColumns([...nine.slice(1), 'Accountability']), 3);
  assert.equal(trayColumns(nine.slice(0, 4)), 4); assert.equal(trayColumns(['a']), 2); assert.equal(trayColumns([]), 2);
});
test('colours mix', () => { assert.equal(mixHex('#000000', 50), '#808080'); assert.equal(mixHex('#ff8a4c', 100), '#ff8a4c'); });
test('every lift Trackrise offers lights up a muscle', () => {
  const dark = Object.entries(EXERCISES_BY_MUSCLE).filter(([g]) => g !== 'Cardio' && g !== 'Full Body')
    .flatMap(([g, list]) => list.filter(n => !musclesFor(n, g).length));
  assert.deepEqual(dark, []);
});
test('look-alike names go to the right muscle', () => {
  assert.deepEqual(musclesFor('Rear Delt Fly'), ['shoulders']);
  assert.deepEqual(musclesFor('Hanging Leg Raise'), ['core']);
  assert.ok(!musclesFor('Leg Curl').includes('arms'));
  assert.deepEqual(musclesFor('My own move', 'Chest'), ['chest']);
  assert.deepEqual(musclesFor('My own move'), []);
});
test('muscle work adds up sets from the last 7 days, without cardio', () => {
  const w = (date, exercise, sets, muscle) => ({ date, exercise, sets, muscle });
  const out = muscleWork([w(T, 'Squat', '3'), w('2026-12-19', 'Squat', '2'), w('2026-12-18', 'Squat', '9'), w(T, 'Running', '', 'Cardio')], T);
  assert.equal(out.quads, 5);
  assert.ok(isTimedCardio('Running', 'Cardio'));
  assert.deepEqual(Object.keys(out).sort(), ['glutes', 'quads']);
});
test('the strength line is the heaviest set of each day, oldest first', () => {
  const w = (date, weight) => ({ date, exercise: 'Squat', weight });
  assert.deepEqual(strengthLine([w(T, '110'), w('2026-12-20', '100'), w('2026-12-20', '105'), w('2026-12-21', '')], 'squat').map(p => p.weight), [105, 110]);
});
test('the Home headline says one plain thing', () => {
  const h = o => homeHeadline({ habits: 3, due: 3, done: 0, rest: false, ...o });
  assert.equal(h({ habits: 0, due: 0 }), 'Start with one small thing.');
  assert.equal(h({ name: 'Alex' }), 'Let’s go, Alex.');
  assert.equal(h({}), 'Let’s go.');
  assert.equal(h({ done: 1 }), 'One down!');
  assert.equal(h({ done: 2 }), 'One more!');
  assert.equal(h({ due: 4, done: 2 }), 'Halfway there!');
  assert.equal(h({ due: 9, done: 4 }), '4 down!');
  assert.equal(h({ done: 3 }), 'You did it!');
  assert.equal(h({ due: 0 }), 'All clear for today.');
  assert.equal(h({ rest: true }), 'Rest day. Nothing to prove.');
});
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
