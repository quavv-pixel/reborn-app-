/* "My plan": reading a pasted plan, plan files, targets and groceries. */
import assert from 'node:assert/strict';
import { planFromText, planFromFile, planToFile, normalizePlan, emptyPlan, hasPlan, setsReps, splitExercise,
  groceryTotal, toggleTarget, targetsDoneOn, planForDate, priceOf } from '../src/lib/plan.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};

// Laid out like a plan copied from a doc: headings, then tab-separated tables.
const SAMPLE = [
  "Sam's weekly plan",
  'Daily targets',
  '2,000 calories · 150 g protein · 90 oz water · 8,000+ steps. Goal: 200 lb to 180 lb.',
  'Workouts (after work)',
  'Day\tWorkout\tExercises (sets x reps)',
  'Mon\tPush\tBench 4x6-8, incline DB press 3x8-10, lateral raise 3x12-15, incline walk 25 min',
  'Tue\tPull\tLat pulldown 4x8-10, face pull 3x12-15, dead bug 3x8/side',
  'Wed\tLegs\tSquat 4x6-8, side plank 3x30 sec',
  'Thu\tCardio\tIncline walk 30-40 min',
  'Sun\tRest\tWalk only',
  'Rule: hit the top of the rep range on every set, then add 5 lb next time.',
  'Food: one cooked meal a day',
  'When\tEat\tCook?',
  '12:30 PM, the meal\t12 oz chicken, 150 g rice, 2 cups broccoli\tYes',
  'After gym\t2 cups Greek yogurt, banana\tNo',
  'Prep: Sunday and Wednesday, cook for 3-4 days.',
  'Groceries: about $40',
  'Item\tBuy\tEst. price',
  'Chicken breast\t6 lb\t$14.34',
  'Greek yogurt, 32 oz\t4\t$15.40',
  'Bananas\t5 lb\t$3.10',
  'Total\t\tabout $32.84',
  'Prices are estimates.',
].join('\n');

test('reads title, targets and goal', () => {
  const p = planFromText(SAMPLE);
  assert.equal(p.title, "Sam's weekly plan");
  assert.deepEqual(p.targets.map(t => t.label), ['2,000 calories', '150 g protein', '90 oz water', '8,000+ steps']);
  assert.equal(p.goal, '200 lb to 180 lb.');
});

test('reads each day and its exercises', () => {
  const p = planFromText(SAMPLE);
  assert.equal(p.days[0].name, 'Push');
  assert.deepEqual(p.days[0].items.map(i => [i.name, i.detail]), [['Bench', '4x6-8'], ['Incline DB press', '3x8-10'], ['Lateral raise', '3x12-15'], ['Incline walk', '25 min']]);
  assert.deepEqual(p.days[1].items[2], { ...p.days[1].items[2], name: 'Dead bug', detail: '3x8/side' });
  assert.equal(p.days[3].items[0].detail, '30-40 min');
  assert.equal(p.days[6].name, 'Rest');
  assert.equal(p.days[6].items[0].name, 'Walk only');
  assert.equal(p.days[4].name, ''); // Friday not in the text: left empty
});

test('reads the rule, meals and prep', () => {
  const p = planFromText(SAMPLE);
  assert.match(p.rule, /^hit the top of the rep range/);
  assert.equal(p.meals.length, 2);
  assert.deepEqual([p.meals[0].when, p.meals[0].cook], ['12:30 PM, the meal', true]);
  assert.equal(p.meals[0].what, '12 oz chicken, 150 g rice, 2 cups broccoli');
  assert.equal(p.meals[1].cook, false);
  assert.match(p.prep, /^Sunday and Wednesday/);
});

test('reads groceries and skips the total row', () => {
  const p = planFromText(SAMPLE);
  assert.deepEqual(p.groceries.map(g => [g.item, g.qty, g.price]), [['Chicken breast', '6 lb', 14.34], ['Greek yogurt, 32 oz', '4', 15.4], ['Bananas', '5 lb', 3.1]]);
  assert.equal(groceryTotal(p.groceries), 32.84);
  assert.match(p.note, /Prices are estimates/);
});

test('works with "|" tables too, and empty text gives an empty plan', () => {
  const p = planFromText('Workouts\nMon | Push | Bench 3x5, Dips 3x10\nFri | Run | Easy run 30 min');
  assert.deepEqual(p.days[0].items.map(i => i.name), ['Bench', 'Dips']);
  assert.equal(p.days[4].items[0].detail, '30 min');
  assert.equal(hasPlan(planFromText('')), false);
  assert.equal(hasPlan(p), true);
});

test('sets and reps for the Log a set form', () => {
  assert.deepEqual(setsReps('4x6-8'), { sets: '4', reps: '6' });
  assert.deepEqual(setsReps('3 x 10/leg'), { sets: '3', reps: '10' });
  assert.equal(setsReps('25 min'), null);
  assert.deepEqual(splitExercise('trap-bar deadlift 3x5'), { name: 'Trap-bar deadlift', detail: '3x5' });
});

test('daily targets tick on and off per day', () => {
  let p = planFromText(SAMPLE);
  const id = p.targets[1].id;
  p = toggleTarget(p, '2026-12-21', id);
  assert.equal(targetsDoneOn(p, '2026-12-21'), 1);
  assert.equal(targetsDoneOn(p, '2026-12-22'), 0);
  p = toggleTarget(p, '2026-12-21', id);
  assert.equal(targetsDoneOn(p, '2026-12-21'), 0);
});

test("today's workout follows the weekday", () => {
  const p = planFromText(SAMPLE);
  assert.equal(planForDate(p, '2026-12-21').name, 'Push'); // a Monday
  assert.equal(planForDate(p, '2026-12-27').name, 'Rest'); // a Sunday
});

test('plan files round-trip without personal ticks', () => {
  let p = planFromText(SAMPLE);
  p = toggleTarget(p, '2026-12-21', p.targets[0].id);
  p.groceries[0].got = true;
  const back = planFromFile(planToFile(p));
  assert.equal(back.days[0].items[0].name, 'Bench');
  assert.deepEqual(back.checks, {});
  assert.equal(back.groceries[0].got, false);
  assert.equal(planFromFile('not json'), null);
  assert.equal(planFromFile('{"type":"other"}'), null);
});

test('strange input is cleaned up, never crashes', () => {
  const p = normalizePlan({ title: 5, targets: [{ label: 'x'.repeat(500) }, null, 'bad'], days: 'no', groceries: [{ item: 'Milk', price: '$-4' }], checks: { bad: [1], '2026-01-01': ['a'] } });
  assert.equal(p.targets.length, 1);
  assert.equal(p.targets[0].label.length, 60);
  assert.equal(p.days.length, 7);
  assert.equal(p.groceries[0].price, 4);
  assert.deepEqual(Object.keys(p.checks), ['2026-01-01']);
  assert.equal(priceOf('about $67.82'), 67.82);
  assert.equal(hasPlan(emptyPlan()), false);
});

console.log(`\nplan: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
