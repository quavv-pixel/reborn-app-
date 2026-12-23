// 30/90-day history calendar per habit: the checks from specs/history-calendar.md §6.
// Runs in US Eastern time so the November clock change is really tested.
process.env.TZ = 'America/New_York';
const P = await import('../src/lib/progress.js');
const { addDays } = await import('../src/lib/utils.js');

let passed = 0, failed = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); cond ? passed++ : failed++; };
const count = (list, s) => list.filter(c => c.state === s).length;

const TODAY = '2026-12-20'; // a Sunday
const water = { id: 'w', name: 'Water' };
const daysBack = n => Array.from({ length: n }, (_, i) => addDays(TODAY, -i)); // today and the n-1 days before
const R = (logs = {}, extra = {}) => ({ habits: [water], logs, restDays: [], skips: {}, ...extra });
const logsFor = (dates, id = 'w') => Object.fromEntries(dates.map(d => [d, [id]]));

console.log('\ndaily habit, last 30 days');
const gaps = [addDays(TODAY, -3), addDays(TODAY, -10), addDays(TODAY, -20)];
let routine = R(logsFor(daysBack(30).filter(d => !gaps.includes(d))));
let h = P.habitHistory('w', routine, 30, TODAY);
check('returns exactly 30 days, oldest first, today last', h.length === 30 && h[29].date === TODAY && h[0].date === addDays(TODAY, -29));
check('a habit done every day but 3 → 27 done, 3 missed', count(h, 'done') === 27 && count(h, 'missed') === 3);
check('the 3 gaps are the missed days', h.filter(c => c.state === 'missed').map(c => c.date).sort().join() === [...gaps].sort().join());
let s = P.historySummary(water, routine, 30, TODAY);
check('"done in the last 30 days" matches the done squares (27 of 30)', s.doneIn === 27 && s.outOf === 30 && s.days === 30);
check('summary carries current and best streak in days', s.unit === 'days' && s.current === 3 && s.best === 9);

console.log('\nrest days and skips');
routine = R(logsFor([addDays(TODAY, -5), TODAY]), { restDays: [addDays(TODAY, -3)], skips: { [addDays(TODAY, -2)]: ['w'], [addDays(TODAY, -1)]: ['other'] } });
h = P.habitHistory('w', routine, 30, TODAY);
const at = d => h.find(c => c.date === d).state;
check('a rest day is "rest", not missed', at(addDays(TODAY, -3)) === 'rest');
check('a skip of this habit is "skip", not missed', at(addDays(TODAY, -2)) === 'skip');
check('a skip of ANOTHER habit does not count for this one', at(addDays(TODAY, -1)) === 'missed');
check('only the plain gaps are missed (−4 and −1)', count(h, 'missed') === 2);

console.log('\nbefore the habit started');
check('days before the first tick are "before"', at(addDays(TODAY, -6)) === 'before' && count(h, 'before') === 24);
check('"out of" only counts days since it started (6 of 30 here)', P.historySummary(water, routine, 30, TODAY).outOf === 6);
routine = R({ [TODAY]: ['w'] }, { skips: { [addDays(TODAY, -2)]: ['w'] } });
check('a skip before the first tick also starts the history', P.habitHistory('w', routine, 30, TODAY).find(c => c.date === addDays(TODAY, -2)).state === 'skip');
check('a brand-new habit is all "before" (no ticks)', count(P.habitHistory('w', R(), 30, TODAY), 'before') === 30);
check('missing skips/restDays (old data) does not crash', P.habitHistory('w', { logs: { [TODAY]: ['w'] } }, 30, TODAY)[29].state === 'done');

console.log('\nclock change (Nov 1 2026, US Eastern)');
const nov = P.habitHistory('w', R(logsFor(['2026-10-20'])), 30, '2026-11-15');
check('a 30-day window across Nov 1 has 30 different days', new Set(nov.map(c => c.date)).size === 30);
check('…with no gap or repeat: Oct 17 … Nov 15', nov[0].date === '2026-10-17' && nov[29].date === '2026-11-15' && nov.some(c => c.date === '2026-11-01'));
check('90 days returns 90 different days', new Set(P.habitHistory('w', R(), 90, TODAY).map(c => c.date)).size === 90);
check('silly sizes are capped, never crash', P.habitHistory('w', R(), 1e9, TODAY).length === 366 && P.habitHistory('w', R(), 'x', TODAY).length === 30);

console.log('\ngrid (Monday first)');
const grid = P.historyGrid('w', R(logsFor(daysBack(30))), 30, TODAY);
check('every row has 7 days and starts on a Monday', grid.every(w => w.length === 7 && P.weekStartOf(w[0].date) === w[0].date));
check('the last row ends with today (a Sunday here)', grid[grid.length - 1][6].date === TODAY);
check('30 days fill 5 rows; the extra cells at the start are outside the window', grid.length === 5 && count(grid.flat(), 'done') === 30 && count(grid.flat(), 'before') === 5);
const midWeek = P.historyGrid('w', R(logsFor([TODAY])), 30, '2026-12-16');
check('mid-week, the days after today are "future"', midWeek[midWeek.length - 1].slice(3).every(c => c.state === 'future'));

console.log('\nweekly-target habit: one row per week');
const gym = { id: 'g', name: 'Gym', weeklyTarget: 4 };
// weeks start Mon Nov 16, 23, 30, Dec 7, 14
const glogs = logsFor(['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', // 4 of 4
  '2026-11-23', '2026-11-25', '2026-11-27', // 3 of 4 → missed
  '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', // 5 of 4
  '2026-12-08', '2026-12-10', '2026-12-12', '2026-12-13', // 4 of 4
  '2026-12-15', '2026-12-17'], 'g'); // this week: 2 so far
const gr = { habits: [gym], logs: glogs, restDays: [], skips: {} };
const rows = P.historyWeeks(gym, gr, 5, '2026-12-17');
check('5 rows, oldest first, each starting Monday', rows.length === 5 && rows[0].start === '2026-11-16' && rows[4].start === '2026-12-14');
check('each row has 7 day squares', rows.every(r => r.days.length === 7));
check('done counts per week: 4, 3, 5, 4, 2', rows.map(r => r.done).join() === '4,3,5,4,2');
check('a week that missed the target says "missed" (shown grey)', rows[1].status === 'missed' && rows[1].finished);
for (const r of rows) {
  const same = P.weeklyProgress(gym, gr, '2026-12-17', r.start);
  if (r.status !== same.status || r.done !== same.done) check(`week ${r.start} matches the Routine list`, false);
}
check('every row gives the same answer as the Routine list', rows.every(r => r.status === P.weeklyProgress(gym, gr, '2026-12-17', r.start).status));
check('this week is still open: On track, with future days', rows[4].status === 'on-track' && !rows[4].finished && rows[4].days.slice(4).every(c => c.state === 'future'));
check('weeks before the first tick are marked "before"', P.historyWeeks(gym, gr, 7, '2026-12-17')[0].before === true);
check('13 weeks (90-day view) works', P.historyWeeks(gym, gr, 13, '2026-12-17').length === 13);
const gs = P.historySummary(gym, gr, 30, '2026-12-17');
check('weekly summary uses weeks for streaks', gs.unit === 'weeks' && gs.current === 2 && gs.best === 2);

console.log(`\nhistory: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
