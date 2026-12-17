// Daylight-saving days have 23 or 25 hours, not 24. Date math that adds
// "24 hours" lands on the wrong day there — once it even froze the Routine
// tab in a loop. These checks run in US Eastern time, where the clocks
// change, whatever time zone the test machine is in.
process.env.TZ = 'America/New_York';

const { addDays, daysBetween, getLast7Days } = await import('../src/lib/utils.js');
const { currentStreak, bestStreak, challengeProgress, weekSummary, goalRunProgress } = await import('../src/lib/progress.js');
const money = await import('../src/lib/money.js');

let passed = 0, failed = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); cond ? passed++ : failed++; };
const r = logs => ({ habits: [{ id: 'h' }], logs, restDays: [], skips: {} });

console.log('\ndates across daylight-saving changes');
check('the test really runs in a time zone with clock changes', new Date('2026-11-01T12:00:00').getTimezoneOffset() === 300);
check('day after the fall-back day is Nov 2', addDays('2026-11-01', 1) === '2026-11-02');
check('day before the spring-forward day is Mar 7', addDays('2026-03-08', -1) === '2026-03-07');
check('day after the spring-forward day is Mar 9', addDays('2026-03-08', 1) === '2026-03-09');
check('adding across months and years works', addDays('2026-12-31', 1) === '2027-01-01' && addDays('2026-03-01', -1) === '2026-02-28');
check('days between counts whole calendar days across a change', daysBetween('2026-03-01', '2026-03-20') === 19 && daysBetween('2026-10-25', '2026-11-05') === 11);

// The bug: this used to never finish (the date stopped moving on Nov 1).
check('best streak finishes across the fall-back day', bestStreak('h', r({ '2026-10-30': ['h'], '2026-10-31': ['h'], '2026-11-01': ['h'], '2026-11-02': ['h'] }), '2026-11-03') === 4);
check('current streak counts every day across spring-forward', currentStreak('h', r({ '2026-03-07': ['h'], '2026-03-08': ['h'], '2026-03-09': ['h'] }), '2026-03-09') === 3);
check('a missed day just before spring-forward still breaks the streak', currentStreak('h', r({ '2026-03-06': ['h'], '2026-03-07': ['h'], '2026-03-09': ['h'] }), '2026-03-09') === 1);

const ch = challengeProgress({ ...r({}), challenge: { id: 'c', name: 'C', days: 30, start: '2026-03-01', habitIds: ['h'] } }, '2026-03-20');
check('challenge shows Day 20 on the 20th day, after the clocks change', ch.day === 20);
const run = goalRunProgress({ kind: 'custom', start: '2026-03-01', days: 30, target: 10, log: [] }, {}, '2026-03-10');
check('goal run shows day 10 on the 10th day', run.day === 10);

const all7 = {};
for (let i = 3; i <= 9; i++) all7[`2026-03-0${i}`] = ['h'];
const wk = weekSummary({ routine: r(all7), gym: { workouts: [] }, budget: { goal: { history: [] } } }, '2026-03-09');
check('the week summary counts all 7 days across spring-forward', wk.habitsDone === 7);

check('the last 7 days are 7 different days', new Set(getLast7Days()).size === 7);
check('money weeks still line up', money.weekStart('2026-03-11') === '2026-03-09');
const gym = await import('../src/lib/gymStats.js');
check('gym week starts on Monday across both clock changes',
  gym.weekStart('2026-03-08') === '2026-03-02' && gym.weekStart('2026-03-09') === '2026-03-09' && gym.weekStart('2026-11-01') === '2026-10-26' && gym.weekStart('2027-01-01') === '2026-12-28');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
