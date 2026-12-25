/* Tests for stronger password hashing (src/lib/profiles.js) and password-locked
   backup files (src/lib/backupCrypto.js). Run: node test/backup-crypto.test.js */
import assert from 'assert';
import { createHash } from 'crypto';
import {
  PBKDF2_ROUNDS, hashPassword, legacyHash, verifyPassword, makePassword, isLegacyHash, newSalt,
} from '../src/lib/profiles.js';
import { ENCRYPTED_FORMAT, encryptBackup, decryptBackup, isEncryptedBackup } from '../src/lib/backupCrypto.js';

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};
const rejects = async (p, code) => {
  try { await p; } catch (e) { assert.strictEqual(e.code, code); return; }
  throw new Error('expected it to fail with ' + code);
};
// What older versions of Trackrise stored: SHA-256 of "salt:password", as hex.
const oldStyle = (pw, salt) => createHash('sha256').update(salt + ':' + pw).digest('hex');

console.log('\npassword hashing');
await test('new hashes are PBKDF2-SHA256 with 210,000 rounds', async () => {
  assert.strictEqual(PBKDF2_ROUNDS, 210000);
  const h = await hashPassword('pw1', 'salt');
  assert.match(h, /^pbkdf2-sha256\$210000\$[0-9a-f]{64}$/);
  assert.strictEqual(h, await hashPassword('pw1', 'salt'), 'same input, same hash');
  assert.notStrictEqual(h, await hashPassword('pw1', 'salt2'), 'salt changes it');
});
await test('a new profile password unlocks with the right password only', async () => {
  const entry = { name: 'Sam', ...(await makePassword('correct horse')) };
  assert.deepStrictEqual(await verifyPassword(entry, 'correct horse'), { ok: true, upgrade: false });
  assert.strictEqual((await verifyPassword(entry, 'wrong')).ok, false);
  assert.strictEqual((await verifyPassword(entry, '')).ok, false);
});
await test('every new password gets its own random salt', async () => {
  const a = await makePassword('same'), b = await makePassword('same');
  assert.notStrictEqual(a.salt, b.salt);
  assert.notStrictEqual(a.passHash, b.passHash);
  assert.match(newSalt(), /^[0-9a-f]{32}$/);
});
await test('OLD profiles (one-round SHA-256) still unlock, and ask to be upgraded', async () => {
  const entry = { name: 'Old', salt: 'k3j2h1abc', passHash: oldStyle('pw1', 'k3j2h1abc') };
  assert.strictEqual(await legacyHash('pw1', 'k3j2h1abc'), entry.passHash, 'legacy hash matches what older versions saved');
  assert.ok(isLegacyHash(entry.passHash));
  assert.deepStrictEqual(await verifyPassword(entry, 'pw1'), { ok: true, upgrade: true });
  assert.deepStrictEqual(await verifyPassword(entry, 'nope'), { ok: false, upgrade: false });
});
await test('after the upgrade the same password still works, and nothing asks to upgrade again', async () => {
  const old = { name: 'Old', salt: 's1', passHash: oldStyle('pw1', 's1') };
  const upgraded = { ...old, ...(await makePassword('pw1')) };
  assert.ok(!isLegacyHash(upgraded.passHash));
  assert.deepStrictEqual(await verifyPassword(upgraded, 'pw1'), { ok: true, upgrade: false });
});
await test('a weaker PBKDF2 hash (fewer rounds) is upgraded too', async () => {
  const entry = { salt: 's', passHash: await hashPassword('pw', 's', 50000) };
  assert.deepStrictEqual(await verifyPassword(entry, 'pw'), { ok: true, upgrade: true });
});
await test('an empty or missing stored hash never matches', async () => {
  for (const passHash of [null, undefined, '', 0]) {
    assert.strictEqual((await verifyPassword({ salt: 's', passHash }, '')).ok, false);
    assert.strictEqual((await verifyPassword({ salt: 's', passHash }, 'anything')).ok, false);
  }
});
await test('a tampered hash with absurd rounds is refused instead of freezing the phone', async () => {
  const t0 = Date.now();
  assert.strictEqual((await verifyPassword({ salt: 's', passHash: 'pbkdf2-sha256$999999999999$00' }, 'x')).ok, false);
  assert.strictEqual((await verifyPassword({ salt: 's', passHash: 'pbkdf2-sha256$1$00' }, 'x')).ok, false);
  assert.ok(Date.now() - t0 < 1000);
});

console.log('\nlocked backup files');
const backup = {
  format: 'reborn-profile-v1', exportedAt: '2026-12-20T15:00:00.000Z', name: 'Sam',
  passHash: 'pbkdf2-sha256$210000$ab', salt: 's',
  data: { 'notes-data': JSON.stringify({ notes: [{ text: 'My secret diary line' }] }), 'routine-data': '{"habits":[]}' },
};
await test('round trip: lock with a password, unlock with the same password', async () => {
  const file = await encryptBackup(backup, 'pw1');
  assert.ok(isEncryptedBackup(file));
  assert.strictEqual(file.format, ENCRYPTED_FORMAT);
  assert.deepStrictEqual(await decryptBackup(file, 'pw1'), backup);
});
await test('the file shows nothing private (no notes, no password hash)', async () => {
  const text = JSON.stringify(await encryptBackup(backup, 'pw1'));
  for (const secret of ['My secret diary line', 'notes-data', 'habits', backup.passHash]) assert.ok(!text.includes(secret), secret);
  assert.ok(text.includes('"name":"Sam"'), 'the name stays readable for the import screen');
});
await test('uses PBKDF2 210k + AES-GCM, with a fresh salt and IV every time', async () => {
  const a = await encryptBackup(backup, 'pw1'), b = await encryptBackup(backup, 'pw1');
  assert.strictEqual(a.kdf.iterations, 210000);
  assert.strictEqual(a.cipher.name, 'AES-GCM');
  assert.notStrictEqual(a.kdf.salt, b.kdf.salt);
  assert.notStrictEqual(a.cipher.iv, b.cipher.iv);
  assert.notStrictEqual(a.data, b.data);
});
await test('a wrong password says "wrong password"', async () => {
  const file = await encryptBackup(backup, 'pw1');
  await rejects(decryptBackup(file, 'pw2'), 'wrong-password');
  await rejects(decryptBackup(file, ''), 'wrong-password');
});
await test('changing the readable name, or one byte of the data, is caught', async () => {
  const file = await encryptBackup(backup, 'pw1');
  await rejects(decryptBackup({ ...file, name: 'Eve' }, 'pw1'), 'wrong-password');
  const d = file.data;
  const flipped = (d[5] === 'A' ? 'B' : 'A');
  await rejects(decryptBackup({ ...file, data: d.slice(0, 5) + flipped + d.slice(6) }, 'pw1'), 'wrong-password');
});
await test('junk or tampered settings are refused quickly as "not a backup"', async () => {
  const file = await encryptBackup(backup, 'pw1');
  await rejects(decryptBackup({ ...file, kdf: { ...file.kdf, iterations: 1e12 } }, 'pw1'), 'bad-file');
  await rejects(decryptBackup({ ...file, kdf: { ...file.kdf, iterations: 10 } }, 'pw1'), 'bad-file');
  await rejects(decryptBackup({ format: ENCRYPTED_FORMAT }, 'pw1'), 'bad-file');
  await rejects(decryptBackup(backup, 'pw1'), 'bad-file');
  assert.ok(!isEncryptedBackup(backup), 'old plain backups are recognised as plain');
});
await test('refuses to lock a backup without a password', async () => {
  await assert.rejects(encryptBackup(backup, ''));
});
await test('a big profile (1 MB of notes) locks and unlocks', async () => {
  const big = { ...backup, data: { 'notes-data': 'x'.repeat(1024 * 1024) } };
  assert.deepStrictEqual(await decryptBackup(await encryptBackup(big, 'pw'), 'pw'), big);
});

console.log('\nno Web Crypto (plain http://)');
await test('hashing returns null instead of a fake hash, and verify returns null', async () => {
  const real = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true, writable: true });
  try {
    assert.strictEqual(await hashPassword('pw', 's'), null);
    assert.strictEqual(await legacyHash('pw', 's'), null);
    assert.strictEqual(await makePassword('pw'), null);
    assert.strictEqual(await verifyPassword({ salt: 's', passHash: oldStyle('pw', 's') }, 'pw'), null);
  } finally {
    Object.defineProperty(globalThis, 'crypto', { value: real, configurable: true, writable: true });
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
