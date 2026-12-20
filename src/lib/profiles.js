// Profile list storage + client-side password hashing.
import { loadKey, uid } from './utils.js';

// ---- profile switcher with a password gate ---------------------------------
// Not a real backend login — there's no server here to check a password
// against, so the password is hashed on the device and the hashes compared.
// That stops a casual person from reading someone else's data by picking
// their name, but anyone with access to the device's storage or dev tools
// could still get past it. Real Google/Apple sign-in needs an actual backend.
//
// Hash formats in a profile's `passHash`:
//   'pbkdf2-sha256$210000$<hex>'  current: PBKDF2-SHA256, many rounds, so
//                                 guessing passwords from a stolen hash is slow
//   '<64 hex chars>'              older profiles: one round of SHA-256 over
//                                 "salt:password". Still unlocks, and is
//                                 upgraded to PBKDF2 at the next sign-in.
export const PBKDF2_ROUNDS = 210000;
const PREFIX = 'pbkdf2-sha256$';

const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');

// A fresh random salt (16 bytes as hex). Falls back to uid() without Web Crypto
// — hashing then refuses anyway (see NO_CRYPTO_MESSAGE in LifeTracker.jsx).
export function newSalt() {
  try { return hex(crypto.getRandomValues(new Uint8Array(16))); } catch { return uid(); }
}

export const isLegacyHash = h => typeof h === 'string' && h.length > 0 && !h.startsWith(PREFIX);

// The old one-round SHA-256 hash. Only used to check older profiles.
export async function legacyHash(password, salt) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + password));
    return hex(buf);
  } catch {
    return null;
  }
}

// PBKDF2 key bytes from a password (shared with backupCrypto.js).
export async function pbkdf2Bits(password, saltBytes, rounds, bits = 256) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: rounds }, key, bits);
}

// New-style hash. Returns null when the browser has no Web Crypto (plain
// http://): callers must refuse to save a null hash, or any password would open it.
export async function hashPassword(password, salt, rounds = PBKDF2_ROUNDS) {
  try {
    const bits = await pbkdf2Bits(password, new TextEncoder().encode(salt), rounds);
    return `${PREFIX}${rounds}$${hex(bits)}`;
  } catch {
    return null;
  }
}

// Does `password` open this profile entry?
//   { ok, upgrade }  upgrade = true when it's an older hash worth replacing
//   null             no Web Crypto on this connection
// An empty stored hash never matches.
export async function verifyPassword(entry, password) {
  const stored = entry && entry.passHash;
  if (typeof stored !== 'string' || !stored) return { ok: false, upgrade: false };
  if (stored.startsWith(PREFIX)) {
    const rounds = parseInt(stored.slice(PREFIX.length), 10);
    // A sane range only, so a tampered hash can't freeze the phone.
    if (!(rounds >= 1000 && rounds <= 5000000)) return { ok: false, upgrade: false };
    const h = await hashPassword(password, entry.salt || '', rounds);
    if (h === null) return null;
    return { ok: h === stored, upgrade: h === stored && rounds < PBKDF2_ROUNDS };
  }
  const h = await legacyHash(password, entry.salt || '');
  if (h === null) return null;
  return { ok: h === stored, upgrade: h === stored };
}

// A new { salt, passHash } pair for a password (null without Web Crypto).
export async function makePassword(password) {
  const salt = newSalt();
  const passHash = await hashPassword(password, salt);
  return passHash === null ? null : { salt, passHash };
}

export function pKey(profile, key) {
  return `p:${profile}:${key}`;
}
export async function loadProfileList() {
  const list = await loadKey('profiles-list', []);
  // Migrate old plain-string profile entries (pre-password) to the new shape.
  return list.map(p => (typeof p === 'string' ? { name: p, passHash: null, salt: uid() } : p));
}
export async function saveProfileList(list) {
  // If the phone is full, storage.js keeps the change in memory and shows
  // the "Not saved" banner, so nothing is silently lost here.
  return window.storage.set('profiles-list', JSON.stringify(list));
}
