// Reminders in the App Store / Google Play app.
//
// The website can only show a reminder while the app is open (or through a
// self-hosted push server). A store app can do better: it hands the phone a
// list of daily alarms, and the phone shows them on time even when Trackrise is
// closed or the phone was restarted. This file builds that list from the
// habits that have a time, and keeps the phone's list in step with it.
//
// Only loaded inside the store app (see isNativeApp in ../platform.js).
import { parseTimeLabel } from '../lib/ics.js';
import { fmtTime } from '../lib/utils.js';

const ON_KEY = 'reborn:native-reminders'; // "on" when the user turned the bell on

// Notification ids must be whole numbers; habit ids are strings. A stable
// hash keeps each habit's alarm id the same across app starts.
export function reminderId(id) {
  let h = 0;
  for (const ch of String(id)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return Math.abs(h % 2000000000) + 1;
}

// schedule rows ({ id, time, label }) -> daily repeating notifications.
export function buildNativeReminders(schedule) {
  const seen = new Set();
  const out = [];
  for (const block of schedule || []) {
    const t = parseTimeLabel(block && block.time);
    if (!t || !block.label) continue;
    const id = reminderId(block.id);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      title: 'Trackrise',
      body: `${fmtTime(block.time)} — ${block.label}`,
      schedule: { on: { hour: t.h, minute: t.min }, repeats: true, allowWhileIdle: true },
    });
  }
  return out;
}

export function remindersWanted() {
  try { return localStorage.getItem(ON_KEY) === 'on'; } catch { return false; }
}
function setWanted(on) {
  try { if (on) localStorage.setItem(ON_KEY, 'on'); else localStorage.removeItem(ON_KEY); } catch { /* ignore */ }
}

// Wrapped in an object on purpose: a Capacitor plugin is a proxy that answers
// every property, including "then", so returning it straight from a promise
// makes JavaScript treat it as a promise and call LocalNotifications.then().
const load = () => import('@capacitor/local-notifications').then(m => ({ LN: m.LocalNotifications }));

/** True when the user wants reminders AND the phone allows them. */
export async function nativeRemindersOn() {
  if (!remindersWanted()) return false;
  try { return (await (await load()).LN.checkPermissions()).display === 'granted'; } catch { return false; }
}

/** Bell tapped. Returns the new on/off state. */
export async function toggleNativeReminders(currentlyOn) {
  if (currentlyOn) {
    setWanted(false);
    await cancelAll();
    return false;
  }
  try {
    const { LN } = await load();
    let perm = await LN.checkPermissions();
    if (perm.display !== 'granted') perm = await LN.requestPermissions();
    const on = perm.display === 'granted';
    setWanted(on);
    return on;
  } catch {
    return false;
  }
}

async function cancelAll() {
  try {
    const { LN } = await load();
    const { notifications } = await LN.getPending();
    if (notifications.length) await LN.cancel({ notifications: notifications.map(n => ({ id: n.id })) });
  } catch { /* nothing scheduled, or no permission */ }
}

/** Replace the phone's alarm list with the current habits. */
export async function syncNativeReminders(schedule) {
  await cancelAll();
  const notifications = buildNativeReminders(schedule);
  if (!notifications.length) return;
  try { await (await load()).LN.schedule({ notifications }); } catch { /* permission was taken away */ }
}
