// Weekly targets ("Gym 4 times a week"): the checks from specs/weekly-targets.md §6.
// Runs in US Eastern time so the clock-change weeks are really tested.
process.env.TZ = 'America/New_York';
const P = await import('../src/lib/progress.js');

let passed = 0, failed = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); cond ? passed++ : failed++; };
const gym = { id: 'g', name: 'Gym', weeklyTarget: 4 };
const R = (logs = {}, extra = {}) => ({ habits: [gym], logs, restDays: [], skips: {}, ...extra });
const L = (...dates) => Object.fromEntries(dates.map(d => [d, ['g']]));
// 2026-12-14 is a Monday.
const MON = '2026-12-14', TUE = '2026-12-15', WED = '2026-12-16', THU = '2026-12-17', FRI = '2026-12-18', SAT = '2026-12-19', SUN = '2026-12-20';

console.log('\nweeks start on Monday');
check('Monday of a Sunday is the Monday before', P.weekStartOf(SUN) === MON);
check('Monday of a Monday is itself', P.weekStartOf(MON) === MON);
check('week across the Nov 1 clock change still starts Monday Oct 26', P.weekStartOf('2026-11-01') === '2026-10-26');
check('week across the Nov 1 clock change has exactly 7 different days',
  new Set(P.weeklyProgress(gym, R(), '2026-11-02', '2026-10-28').days).size === 7);
check('only habits with a whole number 1–6 are weekly', P.isWeekly(gym) && !P.isWeekly({ id: 'x' }) && !P.isWeekly({ id: 'x', weeklyTarget: 7 }) && !P.isWeekly({ id: 'x', weeklyTarget: 0 }));

console.log('\nstatus');
let p = P.weeklyProgress(gym, R(L(MON, WED, FRI, SAT)), SUN);
check('done Mon/Wed/Fri/Sat, target 4 → Done', p.status === 'done' && p.done === 4 && P.weeklyStatusLabel(p) === 'Done');
p = P.weeklyProgress(gym, R(L(MON, TUE, WED, FRI, SAT)), SUN);
check('extra days are fine and counted (5 of 4)', p.status === 'done' && p.done === 5);
p = P.weeklyProgress(gym, R(L(TUE, WED)), SAT);
check('done 2, 2 days left (Sat+Sun), target 4 → Needs today', p.status === 'needs-today' && p.left === 2 && P.weeklyStatusLabel(p) === 'Needs today');
p = P.weeklyProgress(gym, R(L(TUE)), SUN);
check('done 1, 1 day left, target 4 → Missed this week ("Fresh start Monday")', p.status === 'missed' && P.weeklyStatusLabel(p) === 'Fresh start Monday');
p = P.weeklyProgress(gym, R(L(MON)), TUE);
check('done 1 by Tuesday with 6 days left → On track', p.status === 'on-track');
p = P.weeklyProgress(gym, R(L(TUE, WED, SAT)), SAT);
check('ticked today and every remaining day is needed → "Every day left"', p.status === 'needs-today' && p.doneToday && P.weeklyStatusLabel(p) === 'Every day left');

console.log('\nrest days and skips');
p = P.weeklyProgress(gym, R(L(), { restDays: [MON, TUE] }), MON);
check('target 4 with 2 rest days still needs 4 (5 days are left)', p.need === 4);
const six = { id: 'g', weeklyTarget: 6 };
p = P.weeklyProgress(six, R(L(), { restDays: [MON, TUE, WED] }), WED);
check('target 6 with 3 rest days needs 4', p.need === 4);
p = P.weeklyProgress(gym, R(L(FRI, SAT), { restDays: [MON, TUE, WED, THU] }), SUN);
check('4 rest days lower a target of 4 to the 3 days left', p.need === 3);
p = P.weeklyProgress(gym, R(L(FRI, SAT, SUN), { restDays: [MON, TUE, WED, THU] }), SUN);
check('rest-heavy week: 3 of the 3 available days done → Done', p.status === 'done');
p = P.weeklyProgress(gym, R(L(), { skips: { [MON]: ['g'] } }), MON);
check('a skip removes that day for this habit only', p.need === 4 && p.left === 6);
p = P.weeklyProgress(gym, R(L(), { restDays: [MON, TUE, WED, THU, FRI, SAT, SUN] }), SUN);
check('a whole week of rest needs 0 and counts as done', p.need === 0 && p.status === 'done');

console.log('\nweekly streak');
// Three past weeks hit, current week open with 1 tick.
const hit = d => [d, addDaysLocal(d, 1), addDaysLocal(d, 2), addDaysLocal(d, 3)];
function addDaysLocal(s, n) { const [y, m, dd] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10); }
const threeWeeks = L(...hit('2026-11-23'), ...hit('2026-11-30'), ...hit('2026-12-07'), MON);
check('3 hit weeks + an open week in progress → 🔥 3 weeks', P.currentWeekStreak(gym, R(threeWeeks), WED) === 3);
check('the open week counts as soon as the target is hit', P.currentWeekStreak(gym, R({ ...threeWeeks, ...L(TUE, WED, THU) }), THU) === 4);
const missedOne = L(...hit('2026-11-23'), '2026-12-01', ...hit('2026-12-07'));
check('a finished missed week breaks the streak', P.currentWeekStreak(gym, R(missedOne), WED) === 1);
check('best streak keeps the record (2 weeks before a miss)', P.bestWeekStreak(gym, R(L(...hit('2026-11-16'), ...hit('2026-11-23'), '2026-12-01', ...hit('2026-12-07'))), WED) === 2);
const restWeek = L(...hit('2026-11-23'), ...hit('2026-12-07'));
const allRest = Array.from({ length: 7 }, (_, i) => addDaysLocal('2026-11-30', i));
check('a week that was all rest days does not break the streak', P.currentWeekStreak(gym, R(restWeek, { restDays: allRest }), WED) === 2);
check('no ticks ever → 0', P.currentWeekStreak(gym, R(), WED) === 0 && P.bestWeekStreak(gym, R(), WED) === 0);
const s = P.habitStreak(gym, R(threeWeeks), WED);
check('habitStreak gives weeks for a weekly habit', s.unit === 'weeks' && s.current === 3 && s.best === 3);
const daily = { id: 'd', name: 'Water' };
const ds = P.habitStreak(daily, { habits: [daily], logs: { [TUE]: ['d'], [WED]: ['d'] }, restDays: [], skips: {} }, WED);
check('a habit without weeklyTarget behaves exactly as before (days)', ds.unit === 'days' && ds.current === 2);

console.log('\nweek summary on Home');
const routine = { habits: [gym, daily], logs: { ...L(MON, WED), [MON]: ['g', 'd'], [TUE]: ['d'], [WED]: ['g', 'd'], [THU]: ['d'], [FRI]: ['d'], [SAT]: ['d'], [SUN]: ['d'] }, restDays: [], skips: {} };
const wk = P.weekSummary({ routine, gym: { workouts: [] }, budget: { goal: { history: [] } } }, SUN);
// daily: 7 of 7; weekly: 2 of 4 → 9 of 11 = 82%
check('a weekly habit counts as its target (4), not 7 chances', wk.habitPct === 82);
check('ticks are still counted in full', wk.habitsDone === 9);
const extra = P.weekSummary({ routine: { ...routine, logs: { ...routine.logs, [TUE]: ['d', 'g'], [THU]: ['d', 'g'], [FRI]: ['d', 'g'] } }, gym: { workouts: [] }, budget: { goal: { history: [] } } }, SUN);
check('extra weekly ticks never push the week over 100%', extra.habitPct === 100);

console.log('\nold data');
const old = { habits: [{ id: 'a', name: 'Read' }], logs: { [MON]: ['a'] }, restDays: [], skips: {} };
check('an old routine with no weeklyTarget still summarises the same way', P.weekSummary({ routine: old, gym: { workouts: [] }, budget: {} }, MON).habitPct === 100);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
