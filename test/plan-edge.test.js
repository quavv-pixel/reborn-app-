/* "My plan": strange-but-possible inputs found by the Tester sweep. Each check here failed before its fix. */
import assert from 'node:assert/strict';
import { planFromText, planFromFile, normalizePlan, toggleTarget, targetsDoneOn } from '../src/lib/plan.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};

test('a food table with a row per day does not overwrite that day\'s workout', () => {
  const p = planFromText(['Workouts', 'Mon\tPush\tBench 4x6', 'Sat\tLegs\tSquat 5x5', 'Food', 'When\tEat\tCook?', 'Mon\tOatmeal\tNo', 'Sat\tPizza night\tYes'].join('\n'));
  assert.equal(p.days[0].name, 'Push');
  assert.equal(p.days[5].name, 'Legs');
  assert.equal(p.days[5].items[0].name, 'Squat');
  assert.deepEqual(p.meals.map(m => m.when), ['Mon', 'Sat']);
  assert.equal(p.meals[1].cook, true);
});

test('a "|" separated food table behaves the same', () => {
  const p = planFromText('Workouts\nSun | Rest | Walk\nFood\nSun | Roast dinner | yes');
  assert.equal(p.days[6].name, 'Rest');
  assert.equal(p.meals.length, 1);
});

test('a workout table still works when no heading comes first', () => {
  const p = planFromText('Mon\tPush\tBench 4x6\nTue\tPull\tRows 4x8');
  assert.equal(p.days[0].name, 'Push');
  assert.equal(p.days[1].name, 'Pull');
});

test('two targets that share an id in a plan file get their own ids', () => {
  const file = JSON.stringify({ type: 'reborn-plan', version: 1, plan: { targets: [{ id: 'a', label: 'Protein' }, { id: 'a', label: 'Water' }] } });
  const p = planFromFile(file);
  assert.notEqual(p.targets[0].id, p.targets[1].id);
  assert.equal(targetsDoneOn(toggleTarget(p, '2026-01-05', p.targets[0].id), '2026-01-05'), 1);
});

test('duplicate ids on exercises, meals and groceries are fixed too', () => {
  const p = normalizePlan({ days: [{ day: 'Mon', items: [{ id: 'x', name: 'A' }, { id: 'x', name: 'B' }] }], meals: [{ id: 'm', what: 'a' }, { id: 'm', what: 'b' }], groceries: [{ id: 'g', item: 'a' }, { id: 'g', item: 'b' }] });
  const ids = [...p.days[0].items, ...p.meals, ...p.groceries].map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
});

console.log(`\nplan edge cases: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
