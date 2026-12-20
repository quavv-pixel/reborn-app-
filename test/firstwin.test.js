/* Tests for src/lib/firstwin.js: the starter habits and the welcome-back rule.
   Run: node test/firstwin.test.js (part of npm test). */
import assert from 'assert';
import { STARTERS, wantsStarters, freeStarters, missedDaysAway, welcomeBackText } from '../src/lib/firstwin.js';
import { CATEGORIES } from '../src/lib/constants.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const TODAY = '2026-11-26';
const R = (logs = {}, extra = {}) => ({ habits: [], logs, skips: {}, restDays: [], ...extra });

console.log('\nstarter habits');
test('there are 6 to 8 starters, all in a real category, no repeats', () => {
  assert.ok(STARTERS.length >= 6 && STARTERS.length <= 8);
  const cats = new Set(CATEGORIES.map(c => c.id));
  for (const s of STARTERS) assert.ok(cats.has(s.category), s.name);
  assert.strictEqual(new Set(STARTERS.map(s => s.name)).size, STARTERS.length);
});
test('a brand-new profile is offered the starters', () => assert.strictEqual(wantsStarters(R(), TODAY), true));
test('3 habits already: no starters', () =>
  assert.strictEqual(wantsStarters(R({}, { habits: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }] }), TODAY), false));
test('ticks from an earlier day: not new any more', () =>
  assert.strictEqual(wantsStarters(R({ '2026-11-20': ['a'] }, { habits: [{ id: 'a', name: 'A' }] }), TODAY), false));
test('a tick today only still counts as new', () =>
  assert.strictEqual(wantsStarters(R({ [TODAY]: ['a'] }, { habits: [{ id: 'a', name: 'A' }] }), TODAY), true));
test('a starter already added is not offered again (any capital letters)', () => {
  const names = freeStarters(R({}, { habits: [{ id: 'a', name: 'drink WATER ' }] })).map(s => s.name);
  assert.ok(!names.includes('Drink water') && names.length === STARTERS.length - 1);
});

console.log('\nwelcome back');
test('never ticked anything = a new person, not a returning one', () => assert.strictEqual(missedDaysAway(R(), TODAY), 0));
test('done today = 0', () => assert.strictEqual(missedDaysAway(R({ [TODAY]: ['a'] }), TODAY), 0));
test('last tick yesterday = 0 missed', () => assert.strictEqual(missedDaysAway(R({ '2026-11-25': ['a'] }), TODAY), 0));
test('last tick 2 days ago = 1 missed (not enough yet)', () => assert.strictEqual(missedDaysAway(R({ '2026-11-24': ['a'] }), TODAY), 1));
test('last tick 3 days ago = 2 missed days', () => assert.strictEqual(missedDaysAway(R({ '2026-11-23': ['a'] }), TODAY), 2));
test('rest days are not missed days', () =>
  assert.strictEqual(missedDaysAway(R({ '2026-11-23': ['a'] }, { restDays: ['2026-11-24', '2026-11-25'] }), TODAY), 0));
test('a workout counts as showing up', () =>
  assert.strictEqual(missedDaysAway(R({ '2026-11-20': ['a'] }), TODAY, ['2026-11-25']), 0));
test('counts across the November clock change', () =>
  assert.strictEqual(missedDaysAway(R({ '2026-10-30': ['a'] }), '2026-11-03'), 3));
test('the words are kind and name the best run only when there is one', () => {
  assert.ok(/best run is 12 days/.test(welcomeBackText(12)));
  assert.ok(!/best run/.test(welcomeBackText(1)));
  assert.ok(!/lost|broke|miss/i.test(welcomeBackText(12) + welcomeBackText(0)));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
