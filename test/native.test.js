/* Store-app helpers: reminder list and the file copy of saved data. */
import assert from 'node:assert/strict';

globalThis.document = { addEventListener() {} }; // durable.js listens for "app hidden"
const { buildNativeReminders, reminderId } = await import('../src/native/reminders.js');
const { snapshotOf, restoreInto } = await import('../src/native/durable.js');
const { safeFileName, wasCancelled } = await import('../src/native/share.js');
const { closeTopDialog } = await import('../src/native/back.js');
const { readFileSync } = await import('node:fs');

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const memStore = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: i => [...m.keys()][i], getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
};

test('habits with a time become daily reminders at that time', () => {
  const r = buildNativeReminders([
    { id: 'a1', time: '7:30 AM', label: 'Drink water' },
    { id: 'b2', time: '9:05 PM', label: 'Read' },
  ]);
  assert.equal(r.length, 2);
  assert.deepEqual(r[0].schedule, { on: { hour: 7, minute: 30 }, repeats: true, allowWhileIdle: true });
  assert.deepEqual(r[1].schedule.on, { hour: 21, minute: 5 });
  assert.equal(r[0].body, '7:30 AM — Drink water');
});

test('rows with no usable time or label are skipped, duplicates once', () => {
  const r = buildNativeReminders([{ id: 'x', time: 'soon', label: 'Nope' }, { id: 'y', time: '8:00 AM' }, null,
    { id: 'z', time: '6:00 AM', label: 'Run' }, { id: 'z', time: '6:00 AM', label: 'Run' }]);
  assert.equal(r.length, 1);
  assert.equal(buildNativeReminders(undefined).length, 0);
});

test('reminder ids are stable positive whole numbers', () => {
  assert.equal(reminderId('habit-1'), reminderId('habit-1'));
  assert.notEqual(reminderId('habit-1'), reminderId('habit-2'));
  for (const id of ['', 'a', 'x'.repeat(500)]) { const n = reminderId(id); assert.ok(Number.isInteger(n) && n > 0 && n <= 2000000001); }
});

test('snapshot keeps everything except the sign-in token', () => {
  const s = memStore({ 'ops-log:__all__': '{"p:A:x":1}', 'reborn:rest-seconds': '90', 'reborn-auth': 'secret-token' });
  assert.deepEqual(snapshotOf(s), { 'ops-log:__all__': '{"p:A:x":1}', 'reborn:rest-seconds': '90' });
});

test('snapshot also leaves out Supabase helper keys and the backend token', () => {
  const s = memStore({
    'ops-log:__all__': '{}',
    'reborn-auth-code-verifier': 'pkce-secret',
    'reborn-auth-user': '{"id":"u"}',
    'reborn:api-token': 'backend-token',
    'reborn:theme': 'dark',
  });
  assert.deepEqual(snapshotOf(s), { 'ops-log:__all__': '{}', 'reborn:theme': 'dark' });
});

test('restore never writes sign-in keys back, even from an old file', () => {
  const s = memStore();
  restoreInto(s, { 'ops-log:__all__': '{}', 'reborn-auth-code-verifier': 'x', 'reborn:api-token': 'y' });
  assert.equal(s.getItem('reborn-auth-code-verifier'), null);
  assert.equal(s.getItem('reborn:api-token'), null);
});

test('restores into an emptied store', () => {
  const s = memStore();
  assert.equal(restoreInto(s, { 'ops-log:__all__': '{"p:A:x":1}', 'reborn:rest-seconds': '90', 'reborn-auth': 'old' }), true);
  assert.equal(s.getItem('ops-log:__all__'), '{"p:A:x":1}');
  assert.equal(s.getItem('reborn:rest-seconds'), '90');
  assert.equal(s.getItem('reborn-auth'), null);
});

test('never overwrites data that is still there', () => {
  const s = memStore({ 'ops-log:__all__': '{"new":true}' });
  assert.equal(restoreInto(s, { 'ops-log:__all__': '{"old":true}' }), false);
  assert.equal(s.getItem('ops-log:__all__'), '{"new":true}');
});

test('ignores a broken or empty copy', () => {
  const s = memStore();
  for (const bad of [null, 'text', {}, { 'ops-log:__all__': 5 }]) assert.equal(restoreInto(s, bad), false);
  assert.equal(s.length, 0);
});

test('24-hour times read like a clock in the reminder', () => {
  const r = buildNativeReminders([{ id: 'n', time: '21:00', label: 'Read' }, { id: 'm', time: '00:05', label: 'Sleep' }]);
  assert.deepEqual(r.map(x => x.body), ['9:00 PM — Read', '12:05 AM — Sleep']);
  assert.deepEqual(r[0].schedule.on, { hour: 21, minute: 0 });
});

test('shared files get a name every phone accepts', () => {
  assert.equal(safeFileName('reborn-Sam-2026-12-01.json'), 'reborn-Sam-2026-12-01.json');
  assert.equal(safeFileName('reborn-a/b:c?.json'), 'reborn-a-b-c-.json');
  assert.equal(safeFileName('../../secret'), 'secret');
  assert.equal(safeFileName(''), 'reborn-file');
  assert.ok(safeFileName('x'.repeat(300) + '.json').endsWith('.json'));
});

test('closing the share sheet is not an error', () => {
  assert.equal(wasCancelled(new Error('Share canceled')), true);
  assert.equal(wasCancelled({ name: 'AbortError' }), true);
  assert.equal(wasCancelled(new Error('disk full')), false);
});

test('back closes the top dialog only', () => {
  globalThis.KeyboardEvent = class { constructor(type, o) { this.type = type; Object.assign(this, o); } };
  const got = [];
  const dlg = n => ({ dispatchEvent: e => got.push([n, e.key]) });
  assert.equal(closeTopDialog({ querySelectorAll: () => [] }), false);
  assert.equal(closeTopDialog({ querySelectorAll: () => [dlg('under'), dlg('top')] }), true);
  assert.deepEqual(got, [['top', 'Escape']]);
});

test('the iPhone app ships Apple\'s privacy manifest', () => {
  const m = readFileSync('ios/App/App/PrivacyInfo.xcprivacy', 'utf8');
  assert.ok(m.includes('NSPrivacyAccessedAPICategoryFileTimestamp') && m.includes('C617.1'));
  assert.equal((readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8').match(/PrivacyInfo\.xcprivacy in Resources/g) || []).length, 2);
});

console.log(`\nnative: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
