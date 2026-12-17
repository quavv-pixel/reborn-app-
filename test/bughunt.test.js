// Bugs found by the Tester bug hunt. Each check here failed before its fix.
const { savingsPace } = await import('../src/lib/money.js');
const { challengeProgress } = await import('../src/lib/progress.js');

let passed = 0, failed = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); cond ? passed++ : failed++; };
const noThrow = fn => { try { return { value: fn() }; } catch (e) { return { error: e }; } };

console.log('\nsavings pace with silly numbers');
// A typo'd goal ($1 trillion) with a $25 a week plan used to throw
// "Invalid time value", which blanked the whole Budget tab on every visit.
const huge = noThrow(() => savingsPace({ goal: { name: 'Car', target: 1e12, saved: 0 }, weeklyPlan: [{ category: 'Car savings', amount: 25 }] }, '2026-05-14'));
check('a goal that would take millions of years does not crash', !huge.error);
check('... and shows no finish date instead of a nonsense one', huge.value && huge.value.eta === null);
const tiny = noThrow(() => savingsPace({ goal: { name: 'Car', target: 1000, saved: 0 }, weeklyPlan: [{ category: 'Car savings', amount: 0.0000001 }] }, '2026-05-14'));
check('a tiny weekly amount does not crash', !tiny.error);
const normal = savingsPace({ goal: { name: 'Car', target: 1000, saved: 0 }, weeklyPlan: [{ category: 'Car savings', amount: 100 }] }, '2026-05-14');
check('a normal goal still gets a finish date (10 weeks)', normal.weeksLeft === 10 && normal.eta === '2026-07-23');

console.log('\nchallenge after deleting one of its habits');
const mk = (habits, logs) => ({ habits, logs, restDays: [], skips: {}, challenge: { id: 'c', name: 'C', days: 30, start: '2026-05-10', habitIds: ['a', 'b'] } });
// Habit "b" was deleted (and its ticks wiped), "a" is done every day.
const days = ['2026-05-10', '2026-05-11', '2026-05-12', '2026-05-13', '2026-05-14'];
const logs = Object.fromEntries(days.map(d => [d, ['a']]));
const ch = challengeProgress(mk([{ id: 'a' }], logs), '2026-05-14');
check('days count as perfect when the remaining habit is done', ch.perfect === 5);
check('today shows 1 of 1 (the deleted habit is not counted)', ch.doneToday === 1 && ch.totalToday === 1);
const last = challengeProgress({ ...mk([{ id: 'a' }], { '2026-06-08': ['a'] }), challenge: { id: 'c', name: 'C', days: 30, start: '2026-05-10', habitIds: ['a', 'b'] } }, '2026-06-08');
check('the challenge can still be finished on its last day', last.finished === true);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
