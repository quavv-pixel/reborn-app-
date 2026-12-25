// Password-locked backup files.
//
// A backup used to be plain JSON: anyone who found the file (in an email, on
// a shared drive) could read every note, habit and money entry. Now the whole
// profile is locked with the profile's password:
//   - a key is made from the password with PBKDF2-SHA256 (210,000 rounds and a
//     random salt), so guessing passwords is slow
//   - the data is locked with AES-GCM (random 12-byte IV), which also notices
//     if the file was changed or damaged
//   - the name and date stay readable so the import screen can say whose
//     backup it is; they're bound to the locked data, so editing them breaks it
// Older plain backups ('reborn-profile-v1') still import. Unit-tested in
// test/backup-crypto.test.js.
import { PBKDF2_ROUNDS, pbkdf2Bits } from './profiles.js';

export const ENCRYPTED_FORMAT = 'reborn-backup-encrypted-v1';
const MIN_ROUNDS = 100000, MAX_ROUNDS = 5000000; // a tampered file can't freeze the phone

function toB64(bytes) {
  const u8 = new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(str) {
  const s = atob(str);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}
const aad = (name, exportedAt) => new TextEncoder().encode(`${ENCRYPTED_FORMAT}|${name}|${exportedAt}`);

async function aesKey(password, salt, rounds) {
  const bits = await pbkdf2Bits(password, salt, rounds, 256);
  return crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export const isEncryptedBackup = f => !!f && f.format === ENCRYPTED_FORMAT;

// Throws if the file isn't a well-formed locked backup (before any slow work).
function checkShape(f) {
  const ok = isEncryptedBackup(f) && typeof f.name === 'string' && typeof f.exportedAt === 'string'
    && f.kdf && f.kdf.name === 'PBKDF2' && f.kdf.hash === 'SHA-256' && typeof f.kdf.salt === 'string'
    && Number.isInteger(f.kdf.iterations) && f.kdf.iterations >= MIN_ROUNDS && f.kdf.iterations <= MAX_ROUNDS
    && f.cipher && f.cipher.name === 'AES-GCM' && typeof f.cipher.iv === 'string' && typeof f.data === 'string';
  if (!ok) { const e = new Error('Not a Trackrise backup'); e.code = 'bad-file'; throw e; }
}

// payload = the plain backup from buildBackup(). Returns the locked file object.
export async function encryptBackup(payload, password, rounds = PBKDF2_ROUNDS) {
  if (!password) throw new Error('A password is needed to lock the backup');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await aesKey(password, salt, rounds);
  const name = String(payload.name || ''), exportedAt = String(payload.exportedAt || new Date().toISOString());
  const plain = new TextEncoder().encode(JSON.stringify(payload));
  const locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(name, exportedAt) }, key, plain);
  return {
    format: ENCRYPTED_FORMAT,
    name,
    exportedAt,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: rounds, salt: toB64(salt) },
    cipher: { name: 'AES-GCM', iv: toB64(iv) },
    data: toB64(locked),
  };
}

// Returns the plain backup. Throws { code: 'wrong-password' } for a wrong
// password (or a changed/damaged file), { code: 'bad-file' } for junk.
export async function decryptBackup(file, password) {
  checkShape(file);
  let plain;
  try {
    const key = await aesKey(password || '', fromB64(file.kdf.salt), file.kdf.iterations);
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(file.cipher.iv), additionalData: aad(file.name, file.exportedAt) },
      key, fromB64(file.data));
  } catch (err) {
    if (err && err.code) throw err;
    const e = new Error('Wrong password, or the file was changed');
    e.code = 'wrong-password';
    throw e;
  }
  try {
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    const e = new Error('Not a Trackrise backup'); e.code = 'bad-file'; throw e;
  }
}
