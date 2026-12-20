/* Tests for the beginner guide's words (src/components/guideContent.js).
   Run: node test/guide.test.js (part of npm test). */
import assert from 'assert';
import { GUIDE_SECTIONS, TAB_TIPS, TOUR_STEPS, searchGuide } from '../src/components/guideContent.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const TABS = ['home', 'gym', 'routine', 'budget', 'notes'];

console.log('\nbeginner guide');
test('the tour is short: 3 cards, each with a title and a picture id', () => {
  assert.strictEqual(TOUR_STEPS.length, 3);
  assert.strictEqual(new Set(TOUR_STEPS.map(s => s.id)).size, 3);
  for (const s of TOUR_STEPS) assert.ok(s.title && s.text && Array.isArray(s.points), s.id);
});
test('every tab has a 3-step tip', () => {
  for (const t of TABS) assert.strictEqual(TAB_TIPS[t].steps.length, 3, t);
});
test('every tab has a guide section with answers', () => {
  for (const t of TABS) assert.ok(GUIDE_SECTIONS.some(s => s.tab === t && s.items.length >= 3), t);
});
test('questions are unique', () => {
  const qs = GUIDE_SECTIONS.flatMap(s => s.items.map(i => i.q));
  assert.strictEqual(new Set(qs).size, qs.length);
});
test('search finds answers by any word and is case-insensitive', () => {
  const hits = searchGuide('CARDIO').flatMap(s => s.items.map(i => i.q));
  assert.ok(hits.includes('How do I log cardio?'), hits.join(' | '));
  assert.deepStrictEqual(searchGuide(''), GUIDE_SECTIONS);
  assert.deepStrictEqual(searchGuide('zzzz nothing'), []);
});
test('search needs every word to match', () => {
  const hits = searchGuide('forgot yesterday').flatMap(s => s.items.map(i => i.q));
  assert.deepStrictEqual(hits, ['I forgot to log yesterday']);
});

test('the store app leaves out website-only answers', () => {
  const qs = sections => sections.flatMap(s => s.items.map(i => i.q));
  assert.ok(qs(searchGuide('')).includes('How do I put the app on my Home Screen?'));
  assert.ok(!qs(searchGuide('', { native: true })).includes('How do I put the app on my Home Screen?'));
  assert.ok(!qs(searchGuide('home screen', { native: true })).includes('How do I put the app on my Home Screen?'));
  assert.ok(qs(searchGuide('', { native: true })).includes('How do I get reminders?'));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
