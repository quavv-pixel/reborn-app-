/* Tests for "Bounced back" (src/lib/progress.js isBounceTick / bounceDays, the badge in
   build.js, the words in comeback.js) and the shown-up rail in milestones.js.
   The cases are the list in specs/bounced-back.md. Run: node test/comeback.test.js (part of npm test). */
import assert from 'assert';
import { isBounceTick, bounceDays } from '../src/lib/progress.js';
import { BOUNCE_TEXT, BOUNCE_TITLE, bounceKey } from '../src/lib/comeback.js';
import { MILESTONES, milestoneProgress } from '../src/lib/milestones.js';
import { computeBadges } from '../src/lib/build.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
// Mon 2026-11-23 .. Sun 2026-11-29
const MON = '2026-11-23', TUE = '2026-11-24', WED = '2026-11-25', THU = '2026-11-26', FRI = '2026-11-27';
const H = { id: 'h', name: 'Read' };
const R = (logs, extra = {}) => ({ habits: [H], logs, skips: {}, restDays: [], ...extra });
const bounce = (r, date, habit = H) => isBounceTick(habit, r, date);

console.log('\nwhat counts as a bounce (the spec list)');
test('done Mon, missed Tue, done Wed = a bounce on Wed', () => assert.strictEqual(bounce(R({ [MON]: ['h'], [WED]: ['h'] }), WED), true));
test('done Mon, missed Tue and Wed, done Thu = not a bounce (that is the Welcome-back card)', () =>
  assert.strictEqual(bounce(R({ [MON]: ['h'], [THU]: ['h'] }), THU), false));
test('done Mon, REST day Tue, done Wed = not a bounce (a rest day is not a miss)', () =>
  assert.strictEqual(bounce(R({ [MON]: ['h'], [WED]: ['h'] }, { restDays: [TUE] }), WED), false));
test('done Mon, SKIP Tue, done Wed = not a bounce', () =>
  assert.strictEqual(bounce(R({ [MON]: ['h'], [WED]: ['h'] }, { skips: { [TUE]: ['h'] } }), WED), false));
test('done Mon, missed Tue, skip Wed, done Thu = not a bounce (the day right before was a skip)', () =>
  assert.strictEqual(bounce(R({ [MON]: ['h'], [THU]: ['h'] }, { skips: { [WED]: ['h'] } }), THU), false));
test('a brand-new habit (first done Wed) cannot bounce', () => assert.strictEqual(bounce(R({ [WED]: ['h'] }), WED), false));
test('looks past a rest day to the real run: done Mon, rest Tue, missed Wed, done Thu = a bounce', () =>
  assert.strictEqual(bounce(R({ [MON]: ['h'], [THU]: ['h'] }, { restDays: [TUE] }), THU), true));
test('a weekly-target habit never bounces', () => {
  const w = { id: 'w', name: 'Gym', weeklyTarget: 3 };
  assert.strictEqual(bounce(R({ [MON]: ['w'], [WED]: ['w'] }, { habits: [w] }), WED, w), false);
});
test('a normal next day is not a bounce', () => assert.strictEqual(bounce(R({ [MON]: ['h'], [TUE]: ['h'] }), TUE), false));
test('works across the November clock change', () =>
  assert.strictEqual(bounce(R({ '2026-10-31': ['h'], '2026-11-02': ['h'] }), '2026-11-02'), true));

console.log('\nbounce days (the badge number)');
test('two habits bouncing on the same day is one bounce day', () => {
  const a = { id: 'a', name: 'A' }, b = { id: 'b', name: 'B' };
  const r = R({ [MON]: ['a', 'b'], [WED]: ['a', 'b'] }, { habits: [a, b] });
  assert.deepStrictEqual(bounceDays(r, FRI), [WED]);
});
test('every bounce is listed, oldest first; deleted habits and future days are ignored', () => {
  const r = R({ [MON]: ['h'], [WED]: ['h'], [FRI]: ['h'], '2026-12-30': ['h'] });
  assert.deepStrictEqual(bounceDays(r, FRI), [WED, FRI]);
  assert.deepStrictEqual(bounceDays(R({ [MON]: ['gone'], [WED]: ['gone'] }), FRI), []);
});
test('a profile with no history has none', () => assert.deepStrictEqual(bounceDays({ habits: [], logs: {} }, FRI), []));
test('the badge: Locked, Bronze at 1, Silver at 5; old profiles still load', () => {
  const mk = logs => ({ routine: R(logs), gym: { workouts: [] }, budget: {}, notes: [] });
  const find = d => computeBadges(d, '2026-12-31').find(b => b.id === 'bounced-back');
  assert.strictEqual(find(mk({})).tierName, 'Locked');
  assert.deepStrictEqual(find(mk({})).steps, [1, 5, 15, 30]);
  assert.strictEqual(find(mk({ [MON]: ['h'], [WED]: ['h'] })).tierName, 'Bronze');
  // five bounces: done, miss, done, miss, done ... (alternate days)
  const logs = {};
  for (let i = 0; i < 6; i++) logs[`2026-11-${String(1 + i * 2).padStart(2, '0')}`] = ['h'];
  const b = find(mk(logs));
  assert.strictEqual(b.value, 5); assert.strictEqual(b.tierName, 'Silver');
  assert.strictEqual(computeBadges({ routine: { habits: [], logs: {} }, gym: { workouts: [] }, budget: {}, notes: [] }, '2026-12-31').length, 7);
});

console.log('\nthe toast words and once-a-day memory');
test('the title and line are the agreed words', () => {
  assert.strictEqual(BOUNCE_TITLE, 'Bounced back');
  assert.strictEqual(BOUNCE_TEXT, 'One miss is noise. You’re back.');
});
test('the memory key is per profile', () => assert.notStrictEqual(bounceKey('Alex'), bounceKey('Sam')));

console.log('\nshown-up rail');
test('milestones are 7, 30, 100 and 365', () => assert.deepStrictEqual(MILESTONES, [7, 30, 100, 365]));
test('the rail fills toward the next milestone', () => {
  assert.deepStrictEqual(milestoneProgress(0), { next: 7, prev: 0, pct: 0, toGo: 7 });
  assert.deepStrictEqual(milestoneProgress(3), { next: 7, prev: 0, pct: 43, toGo: 4 });
  assert.deepStrictEqual(milestoneProgress(7), { next: 30, prev: 7, pct: 0, toGo: 23 });
  assert.deepStrictEqual(milestoneProgress(27), { next: 30, prev: 7, pct: 87, toGo: 3 });
  assert.deepStrictEqual(milestoneProgress(100), { next: 365, prev: 100, pct: 0, toGo: 265 });
});
test('past the last milestone the rail stays full; bad input is 0', () => {
  assert.deepStrictEqual(milestoneProgress(400), { next: null, prev: 365, pct: 100, toGo: 0 });
  assert.strictEqual(milestoneProgress(undefined).pct, 0);
  assert.strictEqual(milestoneProgress(-5).next, 7);
});

console.log(`\ncomeback: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
