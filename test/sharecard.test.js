/* Tests for the words and numbers on the shareable cards (src/lib/shareData.js)
   and the archetype icons. The painting itself is checked by looking at it
   (scripts/share-shots.mjs). Run: node test/sharecard.test.js (part of npm test). */
import assert from 'assert';
import { cardLabel, playerCardData, playerCardText, playerCardAlt, challengeCardData, challengeCardText, challengeLink, cardLink } from '../src/lib/shareData.js';
import { ICON_PATHS, archetypeIcon } from '../src/lib/archetypeIcons.js';
import { CHALLENGES } from '../src/lib/progress.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const SITE = 'https://reborn.example/';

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
test('card data takes the build and fills safe defaults, with NO name', () => {
  const d = playerCardData({ profile: 'Alex', build: { archetype: 'Powerhouse', ovr: 67, level: 4 }, daysShown: 27, bestStreak: 14, link: cardLink(SITE) });
  assert.deepStrictEqual(d, { name: '', archetype: 'Powerhouse', ovr: 67, level: 4, daysShown: 27, bestStreak: 14, label: '27 days shown up', link: 'https://reborn.example/?ref=card' });
  const empty = playerCardData({});
  assert.strictEqual(empty.archetype, 'Rookie'); assert.strictEqual(empty.ovr, 1); assert.strictEqual(empty.name, '');
});

console.log('\nprivate by default (nothing but the allowed fields can reach the picture)');
// A profile where every private thing is filled with a word that must never appear.
const SECRET = { profile: 'Zelda Quixote', habit: 'Zebrafish', note: 'Marmalade', why: 'Pineapple', money: 98765, weight: 4321 };
const secretData = () => ({
  profile: SECRET.profile,
  build: { archetype: 'Scholar', ovr: 61, level: 4, notes: [SECRET.note], habits: [SECRET.habit], why: SECRET.why, saved: SECRET.money, weight: SECRET.weight },
  challenge: { name: 'Winter Arc', day: 7, habits: [SECRET.habit] },
  daysShown: 9, bestStreak: 5, link: cardLink(SITE),
});
test('by default the data, caption and alt text contain no name, money, notes, weights, habit names or "why"', () => {
  const d = playerCardData(secretData());
  const everything = JSON.stringify(d) + playerCardText(d) + playerCardAlt(d);
  for (const word of ['Zelda', 'Quixote', SECRET.habit, SECRET.note, SECRET.why, String(SECRET.money), String(SECRET.weight)]) {
    assert.ok(!everything.includes(word), `leaked: ${word}`);
  }
});
test('the only fields on the card data are the allowed ones', () => {
  assert.deepStrictEqual(Object.keys(playerCardData(secretData())).sort(),
    ['archetype', 'bestStreak', 'daysShown', 'label', 'level', 'link', 'name', 'ovr']);
});
test('switching "show my first name" on adds the FIRST name only, nothing else', () => {
  const off = playerCardData(secretData());
  const on = playerCardData({ ...secretData(), options: { showName: true } });
  assert.strictEqual(on.name, 'Zelda');
  assert.ok(!JSON.stringify(on).includes('Quixote'));
  assert.deepStrictEqual({ ...on, name: '' }, off);
});
test('the caption names the archetype, OVR and label, and the link (name only when on)', () => {
  const d = { name: '', archetype: 'Engine', ovr: 70, level: 3, label: 'Day 7 of 75 Soft', link: 'https://x.app/?ref=card' };
  assert.strictEqual(playerCardText(d), 'Engine · Score 70\nDay 7 of 75 Soft. Level 3 on Trackrise. https://x.app/?ref=card');
  assert.strictEqual(playerCardText({ ...d, name: 'Alex', link: '' }), 'Alex · Engine · Score 70\nDay 7 of 75 Soft. Level 3 on Trackrise.');
  assert.strictEqual(playerCardAlt(d), 'Trackrise card: Engine, Score 70, level 3. Day 7 of 75 Soft.');
});
test('a brand-new profile makes a card with no NaN or undefined', () => {
  const d = playerCardData({ profile: '', build: { ovr: NaN, level: undefined } });
  const everything = JSON.stringify(d) + playerCardText(d) + playerCardAlt(d);
  assert.ok(!/NaN|undefined|null/.test(everything), everything);
});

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

console.log('\nchallenge invite');
test('the link is the site, the challenge id and where it came from, nothing else', () => {
  assert.strictEqual(challengeLink('winter-arc', SITE), 'https://reborn.example/?challenge=winter-arc&ref=friend');
  assert.strictEqual(challengeLink('a b&c', SITE), 'https://reborn.example/?challenge=a%20b%26c&ref=friend');
  assert.strictEqual(cardLink(SITE), 'https://reborn.example/?ref=card');
});
test('every real challenge id makes a clean link', () => {
  for (const c of CHALLENGES) assert.ok(/^https:\/\/reborn\.example\/\?challenge=[a-z0-9-]+&ref=friend$/.test(challengeLink(c.id, SITE)), c.id);
});
test('card data counts the habits and shows only the site name, not the query', () => {
  const ch = CHALLENGES.find(c => c.id === 'winter-arc');
  const d = challengeCardData(ch, challengeLink(ch.id, SITE));
  assert.deepStrictEqual(d, { name: 'Winter Arc', days: 90, habits: 5, url: 'reborn.example' });
});
test('the invite message is the agreed template with the name and link, no personal data', () => {
  const ch = { name: 'Winter Arc', days: 90 };
  const link = challengeLink('winter-arc', SITE);
  assert.strictEqual(challengeCardText(ch, link), `I'm doing Winter Arc in Trackrise. Want to do it with me? Miss a day, keep your progress. ${link}`);
  assert.strictEqual(challengeCardText(ch), "I'm doing Winter Arc in Trackrise. Want to do it with me? Miss a day, keep your progress.");
});

console.log(`\nshare cards: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
