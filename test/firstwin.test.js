/* Tests for src/lib/firstwin.js: the starter habits, the welcome-back rule and the
   Best-streak words. Run: node test/firstwin.test.js (part of npm test). */
import assert from 'assert';
import { STARTERS, wantsStarters, starterPicks, pickedText, hasEverTicked, missedDaysAway, wantsWelcomeBack, welcomeBackTitle, welcomeBackText, streakWords } from '../src/lib/firstwin.js';
import { CATEGORIES } from '../src/lib/constants.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const TODAY = '2026-11-26';
const R = (logs = {}, extra = {}) => ({ habits: [], logs, skips: {}, restDays: [], ...extra });

console.log('\nstarter habits (pick 3 easy ones)');
test('the 7 starters use the agreed words and real categories, no repeats', () => {
  assert.deepStrictEqual(STARTERS.map(s => s.name), [
    'Drink a glass of water', 'Walk for 10 minutes', 'Read 10 pages', 'Stretch for 5 minutes',
    'Make my bed', 'Phone away 30 min before bed', 'Write one line in Notes']);
  const cats = new Set(CATEGORIES.map(c => c.id));
  for (const s of STARTERS) assert.ok(cats.has(s.category), s.name);
});
test('only a profile with no habits is offered the starters', () => {
  assert.strictEqual(wantsStarters(R()), true);
  assert.strictEqual(wantsStarters(R({}, { habits: [{ id: 'a', name: 'A' }] })), false);
});
test('a picked starter is matched by name (any capital letters) and can be found to remove it', () => {
  const picks = starterPicks(R({}, { habits: [{ id: 'a', name: ' drink A glass OF water ' }] }));
  assert.strictEqual(picks.length, STARTERS.length);
  assert.strictEqual(picks[0].habit.id, 'a');
  assert.ok(picks.slice(1).every(p => p.habit === null));
});
test('the counter reads 0 of 3 … 3 of 3, then "4 picked"', () => {
  assert.deepStrictEqual([0, 1, 2, 3].map(pickedText), ['0 of 3 picked', '1 of 3 picked', '2 of 3 picked', '3 of 3 picked']);
  assert.strictEqual(pickedText(4), '4 picked');
});
test('hasEverTicked sees a tick on any day', () => {
  assert.strictEqual(hasEverTicked(R()), false);
  assert.strictEqual(hasEverTicked(R({ '2026-11-01': [] })), false);
  assert.strictEqual(hasEverTicked(R({ '2026-11-01': ['a'] })), true);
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
test('the card shows after 2+ days away, not on a rest day, not for a new profile', () => {
  assert.strictEqual(wantsWelcomeBack(R({ '2026-11-23': ['a'] }), TODAY), true);
  assert.strictEqual(wantsWelcomeBack(R({ '2026-11-23': ['a'] }, { restDays: [TODAY] }), TODAY), false);
  assert.strictEqual(wantsWelcomeBack(R({ '2026-11-24': ['a'] }), TODAY), false);
  assert.strictEqual(wantsWelcomeBack(R(), TODAY), false);
});
test('the words are the agreed ones, kind, and name the best run only from 3 days', () => {
  assert.strictEqual(welcomeBackTitle('Sam'), 'Welcome back, Sam.');
  assert.strictEqual(welcomeBackText(12), 'Your best run was 12 days. That’s still yours. Today can be day 1 of the next one.');
  assert.strictEqual(welcomeBackText(3).startsWith('Your best run was 3 days.'), true);
  assert.strictEqual(welcomeBackText(2), 'Good to see you. One small habit today is plenty.');
  assert.ok(!/lost|broke|fail|miss|behind/i.test(welcomeBackText(12) + welcomeBackText(0)));
});

console.log('\nBest streak next to the flame');
test('normal: flame and "Best 12"', () => {
  const w = streakWords(5, 12);
  assert.deepStrictEqual([w.showFlame, w.bestText], [true, 'Best 12']);
  assert.strictEqual(w.label, 'Current streak 5 days. Best streak 12 days.');
});
test('current equals best (3 or more): "Your best"', () => {
  assert.strictEqual(streakWords(5, 5).bestText, 'Your best');
  assert.strictEqual(streakWords(2, 2).bestText, 'Best 2');   // under 3: plain label
});
test('current 0 and best 2+: no flame, only "Best 12"', () => {
  const w = streakWords(0, 12);
  assert.deepStrictEqual([w.showFlame, w.bestText], [false, 'Best 12']);
  assert.strictEqual(w.label, 'No current streak. Best streak 12 days.');
});
test('best 0 or 1: no Best label at all', () => {
  assert.strictEqual(streakWords(0, 0).bestText, '');
  assert.strictEqual(streakWords(1, 1).bestText, '');
  assert.strictEqual(streakWords(0, 1).bestText, '');
  assert.strictEqual(streakWords(0, 0).label, '');
});
test('singular and weeks in the screen-reader text', () => {
  assert.strictEqual(streakWords(0, 1).label, 'No current streak. Best streak 1 day.');
  assert.strictEqual(streakWords(2, 4, 'weeks').label, 'Current streak 2 weeks. Best streak 4 weeks.');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
