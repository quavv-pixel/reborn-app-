/* Tests for the backup reminder rules (src/lib/backup.js).
   Run: node test/backup.test.js (also part of `npm test`). */
import assert from 'assert';
import { DAY, backupAgo, backupDue } from '../src/lib/backup.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const now = 1_000 * DAY;

test('never backed up: not due in the first week', () => {
  assert.equal(backupDue({ first: now - 6 * DAY }, { now }), false);
});
test('never backed up: due after a week', () => {
  assert.equal(backupDue({ first: now - 7 * DAY }, { now }), true);
});
test('backed up recently: not due', () => {
  assert.equal(backupDue({ first: now - 90 * DAY, last: now - 29 * DAY }, { now }), false);
});
test('backed up 30+ days ago: due', () => {
  assert.equal(backupDue({ first: now - 90 * DAY, last: now - 30 * DAY }, { now }), true);
});
test('"Later" hides it until the snooze ends', () => {
  const s = { first: now - 90 * DAY, last: now - 40 * DAY, snooze: now + DAY };
  assert.equal(backupDue(s, { now }), false);
  assert.equal(backupDue(s, { now: now + 2 * DAY }), true);
});
test('never shown when signed in to cloud sync', () => {
  assert.equal(backupDue({ first: now - 90 * DAY }, { now, synced: true }), false);
});
test('never shown for an empty profile', () => {
  assert.equal(backupDue({ first: now - 90 * DAY }, { now, hasData: false }), false);
});
test('"last backup" text', () => {
  assert.equal(backupAgo(0, now), 'never');
  assert.equal(backupAgo(now, now), 'today');
  assert.equal(backupAgo(now - DAY, now), 'yesterday');
  assert.equal(backupAgo(now - 12 * DAY, now), '12 days ago');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
