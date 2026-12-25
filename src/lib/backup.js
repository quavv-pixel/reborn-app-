// Backups and the monthly "back up your data" reminder.
//
// Without cloud sync, everything lives only on this phone, so a lost or
// broken phone loses it all. Home shows a small reminder card when a backup
// is due; tapping "Back up now" saves the same file as "Export backup".
//
// Reminder rules (per profile, kept on this phone):
//   - backed up before: due again 30 days after the last backup
//   - never backed up:  due once the profile is 7 days old on this phone
//   - "Later" hides it for 7 days
//   - signed in to cloud sync: never shown (the cloud is the backup)
import { isNativeApp } from '../platform.js';

export const DAY = 86400000;
export const BACKUP_EVERY_DAYS = 30;
export const FIRST_AFTER_DAYS = 7;
export const SNOOZE_DAYS = 7;

const stateKey = name => `reborn:backup:${name}`;

export function loadBackupState(name, now = Date.now()) {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(stateKey(name)) || '{}') || {}; } catch { s = {}; }
  if (!s.first) { s.first = now; saveBackupState(name, s); }
  return s;
}
export function saveBackupState(name, s) {
  try { localStorage.setItem(stateKey(name), JSON.stringify(s)); } catch { /* storage blocked: reminder just shows again */ }
}
export function markBackedUp(name, now = Date.now()) {
  const s = loadBackupState(name, now);
  saveBackupState(name, { ...s, last: now, snooze: 0 });
}
export function snoozeBackup(name, now = Date.now()) {
  const s = loadBackupState(name, now);
  saveBackupState(name, { ...s, snooze: now + SNOOZE_DAYS * DAY });
}

// Pure: is a backup reminder due? `hasData` = the profile has anything worth
// saving; `synced` = signed in to cloud sync.
export function backupDue({ first, last, snooze } = {}, { now = Date.now(), hasData = true, synced = false } = {}) {
  if (synced || !hasData) return false;
  if (snooze && now < snooze) return false;
  if (last) return now - last >= BACKUP_EVERY_DAYS * DAY;
  return !!first && now - first >= FIRST_AFTER_DAYS * DAY;
}

// "Last backup: 12 days ago" style text.
export function backupAgo(last, now = Date.now()) {
  if (!last) return 'never';
  const days = Math.floor((now - last) / DAY);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

// Everything in one profile, in the same format as "Export backup".
export async function buildBackup(entry) {
  const prefix = `p:${entry.name}:`;
  const { keys } = await window.storage.list(prefix);
  const data = {};
  for (const k of keys) {
    const item = await window.storage.get(k);
    if (item && item.value !== undefined && item.value !== null) data[k.slice(prefix.length)] = item.value;
  }
  return {
    format: 'reborn-profile-v1',
    exportedAt: new Date().toISOString(),
    name: entry.name,
    passHash: entry.passHash,
    salt: entry.salt,
    data,
  };
}

// Saves the file. On phones that can share files (iPhone, Android) this opens
// the share sheet, so it can go to Files, iCloud Drive, Google Drive or an
// email; elsewhere it downloads. Returns false if the person cancelled.
export async function saveBackupFile(payload) {
  const name = `reborn-${payload.name}-${payload.exportedAt.slice(0, 10)}.json`;
  return saveJsonFile(JSON.stringify(payload, null, 2), name, 'Trackrise backup');
}

/** Shares a JSON file (phone share sheet) or downloads it. False if cancelled. */
export async function saveJsonFile(text, name, title) {
  if (isNativeApp) {
    const { shareFile } = await import('../native/share.js');
    return (await shareFile({ name, title, blob: new Blob([text], { type: 'application/json' }) })) === 'shared';
  }
  try {
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return true;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return false; // closed the share sheet
    // any other share problem: fall back to a normal download
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}
