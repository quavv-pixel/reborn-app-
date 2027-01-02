// Anonymous usage counts (plan #6, Growth's design in reborn-lessons/growth/stats-plan.md).
//
// OFF unless the owner sets VITE_UMAMI_WEBSITE_ID when building (like Sentry).
// Even then, each phone can switch it off ("Share anonymous usage counts").
//
// What can ever leave the phone is a short, fixed list of event names, each
// with at most one small bucketed number. Never: names, habit or note text,
// amounts, IDs, the page address (always "/"). No outside script is loaded:
// we post straight to Umami's /api/send, so no third-party code runs here.
//
// "Who came back" is measured without any ID: the phone remembers the day it
// was first opened and only says "an open on day N" (see the plan file).
//
// Local notes live in plain localStorage under reborn:stats:* (this device
// only: not in profiles, backups or cloud sync).

const setting = read => { try { return read(); } catch { return undefined; } };   // named in full: see platform.js
let config = {
  websiteId: setting(() => import.meta.env.VITE_UMAMI_WEBSITE_ID) || '',
  host: (setting(() => import.meta.env.VITE_UMAMI_HOST) || 'https://gateway.umami.is').replace(/\/+$/, ''),
  send: (url, body) => fetch(url, { method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body }),
  storage: () => (typeof localStorage !== 'undefined' ? localStorage : null),
  nav: () => (typeof navigator !== 'undefined' ? navigator : {}),
  hostname: () => (typeof location !== 'undefined' ? location.hostname : ''),
  now: () => Date.now(),
};
// Tests swap in fakes here (no real network, no real browser).
export function _configure(over) { config = { ...config, ...over }; }

const K = { off: 'reborn:stats:off', first: 'reborn:stats:first-open', firstTs: 'reborn:stats:first-open-ts', lastOpen: 'reborn:stats:last-open', sent: 'reborn:stats:sent' };

// The only events and the only data field each may carry.
const ALLOWED = {
  first_open: [],
  app_open: ['d'],
  first_habit_ticked: ['secs'],
  weekly_target_set: ['d'],
  backup_exported: ['d'],
};
const SECS = new Set(['le60', '61to300', 'gt300']);

const get = k => { try { return config.storage() && config.storage().getItem(k); } catch { return null; } };
const set = (k, v) => { try { config.storage() && config.storage().setItem(k, v); } catch { /* full or blocked */ } };
const del = k => { try { config.storage() && config.storage().removeItem(k); } catch { /* blocked */ } };

// Is the stats tool set up at all, and allowed on this phone?
export function statsAvailable() {
  const n = config.nav() || {};
  if (!config.websiteId) return false;
  if (n.webdriver) return false; // automated browsers (our own tests)
  if (n.doNotTrack === '1' || n.globalPrivacyControl === true) return false;
  return true;
}
export function statsEnabled() { return statsAvailable() && get(K.off) !== '1'; }

// The switch. Turning it off also forgets the local notes.
export function setStatsEnabled(on) {
  if (on) { del(K.off); return; }
  set(K.off, '1');
  [K.first, K.firstTs, K.lastOpen, K.sent].forEach(del);
}

// Days since the first open: 0..30, then 31 for "31 or more".
export function dayBucket(firstDay, today) {
  if (!firstDay || !today) return 0;
  const [y1, m1, d1] = firstDay.split('-').map(Number), [y2, m2, d2] = today.split('-').map(Number);
  const n = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
  return Math.max(0, Math.min(31, n));
}
export function secsBucket(ms) {
  const s = ms / 1000;
  return s <= 60 ? 'le60' : s <= 300 ? '61to300' : 'gt300';
}

// Keep only the allowed field, with an allowed value. Anything else is dropped.
export function cleanData(name, data) {
  const keys = ALLOWED[name];
  if (!keys) return null;
  const out = {};
  for (const k of keys) {
    const v = data && data[k];
    if (k === 'd' && Number.isInteger(v) && v >= 0 && v <= 31) out.d = v;
    if (k === 'secs' && SECS.has(v)) out.secs = v;
  }
  return out;
}

// Send one event. Returns true if something was sent.
export function track(name, data) {
  if (!statsEnabled()) return false;
  const clean = cleanData(name, data);
  if (!clean) return false;
  const payload = { website: config.websiteId, hostname: config.hostname(), url: '/', name };
  if (Object.keys(clean).length) payload.data = clean;
  try { Promise.resolve(config.send(`${config.host}/api/send`, JSON.stringify({ type: 'event', payload }))).catch(() => {}); }
  catch { return false; }
  return true;
}

function sentSet() { try { return new Set(JSON.parse(get(K.sent) || '[]')); } catch { return new Set(); } }
// One-time events (first habit, first weekly target, first backup).
function once(name, data) {
  if (!statsEnabled()) return false;
  const s = sentSet();
  if (s.has(name)) return false;
  s.add(name);
  set(K.sent, JSON.stringify([...s]));
  return track(name, data);
}
const dayNow = today => dayBucket(get(K.first), today);

// App opened: first_open (once per phone) and app_open (once per day).
export function statsAppOpen(today) {
  if (!statsEnabled()) return;
  if (!get(K.first)) {
    set(K.first, today);
    set(K.firstTs, String(config.now()));
    track('first_open');
  }
  if (get(K.lastOpen) !== today) {
    set(K.lastOpen, today);
    track('app_open', { d: dayNow(today) });
  }
}
export function statsHabitTicked() {
  const ts = Number(get(K.firstTs));
  return once('first_habit_ticked', { secs: ts ? secsBucket(config.now() - ts) : 'gt300' });
}
export const statsWeeklyTargetSet = today => once('weekly_target_set', { d: dayNow(today) });
export const statsBackupExported = today => once('backup_exported', { d: dayNow(today) });
