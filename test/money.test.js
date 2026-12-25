/* Tests for src/lib/money.js: the Budget tab's math.
   Run: node test/money.test.js (part of npm test). */
import assert from 'assert';
import { goalIsSet, isSavingsLine, paidThisWeek, savingsByWeek, savingsPace, weekBreakdown, weekRange, weekStart } from '../src/lib/money.js';
import { fmtMoney, toMoney } from '../src/lib/utils.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const TODAY = '2026-12-09'; // a Wednesday; the week starts Mon Dec 7

test('a brand-new profile has no savings goal until something changes', () => {
  const fresh = { name: 'Savings', target: 1000, saved: 0, history: [] };
  assert.strictEqual(goalIsSet(fresh), false);
  assert.strictEqual(goalIsSet({ ...fresh, target: 500 }), true);
  assert.strictEqual(goalIsSet({ ...fresh, name: 'Car' }), true);
  assert.strictEqual(goalIsSet({ ...fresh, saved: 20 }), true);
  assert.strictEqual(goalIsSet({ ...fresh, history: [{ amount: 5 }] }), true);
  assert.strictEqual(goalIsSet({ ...fresh, userSet: true }), true); // saved the form with the same numbers
  assert.strictEqual(goalIsSet(undefined), false);
});

test('a line is savings if it says "saving" or names the goal', () => {
  assert.ok(isSavingsLine({ category: 'Car savings' }, 'Car'));
  assert.ok(isSavingsLine({ category: 'Car fund' }, 'Car'));
  assert.ok(!isSavingsLine({ category: 'Rent' }, 'Car'));
  assert.ok(!isSavingsLine({ category: 'Rent' }, ''), 'an empty goal name must not match everything');
});

test('ticks only count for the week they were made in', () => {
  assert.strictEqual(weekStart(TODAY), '2026-12-07');
  assert.ok(paidThisWeek({ doneWeek: '2026-12-07' }, TODAY));
  assert.ok(!paidThisWeek({ doneWeek: '2026-11-30' }, TODAY), "last week's tick is gone on Monday");
  assert.ok(!paidThisWeek({ done: true }, TODAY), 'old ticks without a week start unticked');
});

test('week range reads Monday to Sunday', () => {
  assert.strictEqual(weekRange(TODAY), 'Dec 7 – Dec 13');
});

test('savings are grouped by week, oldest first', () => {
  const h = [{ date: '2026-12-08', amount: 50 }, { date: '2026-12-07', amount: 25 }, { date: '2026-11-30', amount: 100 }, { date: '2025-01-01', amount: 999 }];
  const w = savingsByWeek(h, TODAY, 3);
  assert.deepStrictEqual(w.map(x => x.total), [0, 100, 75]);
  assert.strictEqual(w[2].week, '2026-12-07');
});

test('pace uses the savings line in your plan', () => {
  const p = savingsPace({ goal: { name: 'Car', saved: 650, target: 1000, history: [] }, weeklyPlan: [{ category: 'Savings', amount: 150 }, { category: 'Rent', amount: 300 }] }, TODAY);
  assert.strictEqual(p.left, 350);
  assert.strictEqual(p.perWeek, 150);
  assert.strictEqual(p.source, 'plan');
  assert.strictEqual(p.weeksLeft, 3);
  assert.strictEqual(p.eta, '2026-12-30');
});

test('with no savings line, pace is your real 4-week average', () => {
  const p = savingsPace({ goal: { name: 'Car', saved: 200, target: 1000, history: [{ date: '2026-12-08', amount: 200 }] }, weeklyPlan: [] }, TODAY);
  assert.strictEqual(p.source, 'average');
  assert.strictEqual(p.perWeek, 50);
  assert.strictEqual(p.weeksLeft, 16);
});

test('no saving yet means no finish date, and a reached goal is done', () => {
  assert.strictEqual(savingsPace({ goal: { saved: 0, target: 500 }, weeklyPlan: [] }, TODAY).eta, null);
  assert.ok(savingsPace({ goal: { saved: 600, target: 500 }, weeklyPlan: [] }, TODAY).done);
});

test('left over = income minus the plan, and can go negative', () => {
  assert.deepStrictEqual(weekBreakdown(800, [{ amount: 300 }, { amount: '120' }]), { income: 800, planned: 420, left: 380 });
  assert.strictEqual(weekBreakdown(100, [{ amount: 300 }]).left, -200);
});

test('money shows cents only when there are cents', () => {
  assert.strictEqual(fmtMoney(25), '$25');
  assert.strictEqual(fmtMoney(1200), '$1,200');
  assert.strictEqual(fmtMoney(0), '$0');
  assert.strictEqual(fmtMoney(12.55), '$12.55');   // used to read "$13"
  assert.strictEqual(fmtMoney(7.5), '$7.50');
  assert.strictEqual(fmtMoney(0.99), '$0.99');
  assert.strictEqual(fmtMoney(-12.5), '-$12.50');
  assert.strictEqual(fmtMoney(1234.5), '$1,234.50');
  assert.strictEqual(fmtMoney('nonsense'), '$0');
  assert.strictEqual(fmtMoney(25.001), '$25', 'a rounding crumb is not cents');
});

test('an amount is stored to the cent', () => {
  assert.strictEqual(toMoney('12.555'), 12.56);
  assert.strictEqual(toMoney('7.5'), 7.5);
  assert.strictEqual(toMoney(''), 0);
  assert.strictEqual(toMoney('abc'), 0);
  assert.strictEqual(toMoney('0.1') + toMoney('0.2'), 0.30000000000000004); // still floats
  assert.strictEqual(toMoney(toMoney('0.1') + toMoney('0.2')), 0.3);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
