// Drop-in replacement for the Claude-artifact `window.storage` API, backed by
// the phone/browser's own localStorage. Same method names and shapes as the
// original, so life-tracker.jsx runs unmodified outside of Claude.
//
// localStorage stays the main copy (instant, works offline). When cloud sync
// is configured, every SAVED write/delete is also reported to
// src/sync/cloud.js, which uploads it in the background. Nothing in the tabs
// had to change, since they only ever call window.storage.
//
// When the phone is out of space (or storage is blocked), a save fails.
// It used to fail silently: the app kept showing the change, and it was gone
// the next time the app opened. Now:
//   - Changes that couldn't be saved are kept in memory (`unsaved`) and every
//     read sees them, so the app stays consistent while it's open.
//   - Every save writes everything in one go, so the phone holds either the
//     old state or the whole new state — never half (renaming a profile while
//     the phone is full can no longer lose its data).
//   - A "Not saved" banner appears (SaveProblem.jsx listens for the
//     `reborn:save-status` event) with a Try again button, and the app retries
//     by itself when you come back to it.
//   - Cloud sync is only told about changes that actually reached the phone.
import { noteLocalChange } from './sync/cloud.js';
import { isNativeApp } from './platform.js';

const PREFIX = 'ops-log:';
const DATA_KEY = PREFIX + '__all__';
const DELETED = Symbol('deleted');

// key -> new value (or DELETED) that isn't on the phone yet.
const unsaved = new Map();

function readSaved() {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// What the app sees: what's on the phone plus changes not saved yet.
function readAll() {
  const all = readSaved();
  for (const [k, v] of unsaved) {
    if (v === DELETED) delete all[k];
    else all[k] = v;
  }
  return all;
}

function announce(ok) {
  window.dispatchEvent(new CustomEvent('reborn:save-status', { detail: { ok, unsaved: unsaved.size } }));
}

// Writes `all` (which already includes every unsaved change). On success the
// unsaved changes are now on the phone: tell sync about them. On failure
// remember `key`'s change so later saves and Try again carry it.
function commit(all, key, value) {
  let ok = true;
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(all));
  } catch {
    ok = false;
  }
  if (!ok) {
    if (key !== undefined) unsaved.set(key, value);
    announce(false);
    return false;
  }
  const savedKeys = [...unsaved.keys()];
  const hadProblem = savedKeys.length > 0;
  unsaved.clear();
  if (key !== undefined && !savedKeys.includes(key)) savedKeys.push(key);
  for (const k of savedKeys) {
    try { noteLocalChange(k); } catch { /* sync bookkeeping must never break a save */ }
  }
  if (hadProblem) announce(true);
  // Store app: also keep a copy in the app's own files (see native/durable.js).
  if (isNativeApp) import('./native/durable.js').then(m => m.mirrorSoon()).catch(() => {});
  return true;
}

// Try again: write everything that's waiting. Returns true when all saved.
function retrySave() {
  if (!unsaved.size) return true;
  return commit(readAll());
}

window.storage = {
  async get(key) {
    const all = readAll();
    if (!(key in all)) return null;
    return { key, value: all[key] };
  },
  async set(key, value) {
    const all = readAll();
    all[key] = value;
    const saved = commit(all, key, value);
    return { key, value, saved };
  },
  async delete(key) {
    const all = readAll();
    const existed = key in all;
    if (!existed) return { key, deleted: false, saved: true };
    delete all[key];
    const saved = commit(all, key, DELETED);
    return { key, deleted: true, saved };
  },
  async list(prefix) {
    const all = readAll();
    const keys = Object.keys(all).filter(k => !prefix || k.startsWith(prefix));
    return { keys };
  },
  retrySave,
  unsavedCount: () => unsaved.size,
};

// You freed up space and came back to the app: save what's waiting.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') retrySave();
});
// Closing the app with unsaved changes: ask the browser to warn first
// (desktop browsers show a "leave site?" prompt; phones may not).
window.addEventListener('beforeunload', e => {
  if (unsaved.size && !retrySave()) { e.preventDefault(); e.returnValue = ''; }
});
