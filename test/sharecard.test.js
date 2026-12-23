/* Tests for the words and numbers on the shareable cards (src/lib/shareData.js)
   and the archetype icons. The painting itself is checked by looking at it
   (scripts/share-shots.mjs). Run: node test/sharecard.test.js (part of npm test). */
import assert from 'assert';
import { cardLabel, playerCardData, playerCardText, challengeCardData, challengeCardText, challengeLink } from '../src/lib/shareData.js';
import { ICON_PATHS, archetypeIcon } from '../src/lib/archetypeIcons.js';
import { CHALLENGES } from '../src/lib/progress.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};

console.log('\nplayer card');
test('the label says "Day N of <challenge>" when a challenge is running', () =>
  assert.strictEqual(cardLabel({ challenge: { name: 'Winter Arc', day: 30 }, daysShown: 12 }), 'Day 30 of Winter Arc'));
test('without a challenge it says how many days shown up (1 day, 27 days)', () => {
  assert.strictEqual(cardLabel({ daysShown: 27 }), '27 days shown up');
  assert.strictEqual(cardLabel({ daysShown: 1 }), '1 day shown up');
  assert.strictEqual(cardLabel({ daysShown: 0 }), 'Day 1');
});
test('a milestone can name the card itself', () =>
  assert.strictEqual(cardLabel({ challenge: { name: 'X', day: 3 }, daysShown: 30, label: '30 days shown up' }), '30 days shown up'));
test('card data takes the build and fills safe defaults', () => {
  const d = playerCardData({ profile: ' Alex ', build: { archetype: 'Powerhouse', ovr: 67, level: 4 }, daysShown: 27, bestStreak: 14 });
  assert.deepStrictEqual(d, { name: 'Alex', archetype: 'Powerhouse', ovr: 67, level: 4, daysShown: 27, bestStreak: 14, label: '27 days shown up' });
  const empty = playerCardData({});
  assert.strictEqual(empty.name, 'Player'); assert.strictEqual(empty.archetype, 'Rookie'); assert.strictEqual(empty.ovr, 1);
});
test('the caption names the person, archetype, OVR and label', () =>
  assert.strictEqual(playerCardText({ name: 'Alex', archetype: 'Engine', ovr: 70, level: 3, label: 'Day 7 of 75 Soft' }),
    'Alex · Engine · OVR 70\nDay 7 of 75 Soft. Level 3 on REBORN.'));

console.log('\narchetype icons');
test('every archetype has an icon with real drawing data', () => {
  for (const a of ['Powerhouse', 'Engine', 'Grinder', 'Money Maker', 'Scholar', 'Zen Master', 'Rookie', 'Complete Build']) {
    const name = archetypeIcon(a);
    assert.ok(ICON_PATHS[name] && ICON_PATHS[name].length > 0 && ICON_PATHS[name].every(d => typeof d === 'string' && /^[Mm]/.test(d)), a);
  }
});
test('"Two-Way X" uses the icon of X, unknown names get a shield', () => {
  assert.strictEqual(archetypeIcon('Two-Way Powerhouse'), archetypeIcon('Powerhouse'));
  assert.strictEqual(archetypeIcon('Something New'), 'shield');
  assert.strictEqual(archetypeIcon(undefined), 'shield');
});

console.log('\nchallenge card');
test('data counts the habits and drops https:// from the link', () => {
  const ch = CHALLENGES.find(c => c.id === 'winter-arc');
  const d = challengeCardData(ch, 'https://reborn.example/app/?challenge=winter-arc');
  assert.strictEqual(d.name, 'Winter Arc'); assert.strictEqual(d.days, 90); assert.strictEqual(d.habits, 5);
  assert.strictEqual(d.url, 'reborn.example/app/?challenge=winter-arc');
});
test('the invite text has the link, or ends cleanly without one', () => {
  const ch = { name: 'Winter Arc', days: 90 };
  assert.strictEqual(challengeCardText(ch, 'https://x.app/?challenge=winter-arc'), "I'm starting Winter Arc (90 days). Start with me: https://x.app/?challenge=winter-arc");
  assert.strictEqual(challengeCardText(ch), "I'm starting Winter Arc (90 days). Start with me.");
});
test('the link carries the challenge id, safely encoded', () => {
  assert.strictEqual(challengeLink('winter-arc', 'https://x.app', '/'), 'https://x.app/?challenge=winter-arc');
  assert.strictEqual(challengeLink('a b&c', '', '/app/'), '/app/?challenge=a%20b%26c');
});

console.log(`\nshare cards: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
