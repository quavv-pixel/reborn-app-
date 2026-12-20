// Anonymous usage counts (#6): off unless a key is set, never sends personal data.
const S = await import('../src/stats.js');

let passed = 0, failed = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); cond ? passed++ : failed++; };

function fakeStore() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), keys: () => [...m.keys()] };
}
let calls = [];
let clock = Date.UTC(2026, 11, 20, 15, 0, 0);
function setup({ websiteId = 'site-123', nav = {} } = {}) {
  calls = [];
  const store = fakeStore();
  S._configure({ websiteId, host: 'https://gateway.umami.is', send: (url, body) => { calls.push({ url, body: JSON.parse(body) }); return Promise.resolve(); }, storage: () => store, nav: () => nav, hostname: () => 'reborn.example', now: () => clock });
  return store;
}

console.log('\nswitched off');
setup({ websiteId: '' });
S.statsAppOpen('2026-12-20'); S.statsHabitTicked(); S.statsBackupExported('2026-12-20');
check('with no key, nothing is ever sent', calls.length === 0);
check('...and it reports itself as unavailable', S.statsAvailable() === false);
{
  const store = setup({ websiteId: '' });
  S.statsAppOpen('2026-12-20');
  check('with no key, nothing is even written on the phone', store.keys().length === 0);
}
setup({ nav: { webdriver: true } });
S.statsAppOpen('2026-12-20');
check('automated test browsers never send', calls.length === 0);
setup({ nav: { doNotTrack: '1' } });
S.statsAppOpen('2026-12-20');
check('"Do Not Track" on the phone means nothing is sent', calls.length === 0);
setup({ nav: { globalPrivacyControl: true } });
S.statsAppOpen('2026-12-20');
check('"Global Privacy Control" also means nothing is sent', calls.length === 0);

console.log('\nswitched on');
{
  const store = setup();
  S.statsAppOpen('2026-12-20');
  check('the first open sends first_open and app_open (day 0)', calls.map(c => c.body.payload.name).join() === 'first_open,app_open' && calls[1].body.payload.data.d === 0);
  check('it posts to Umami\'s /api/send', calls.every(c => c.url === 'https://gateway.umami.is/api/send' && c.body.type === 'event'));
  S.statsAppOpen('2026-12-20');
  check('opening again the same day sends nothing more', calls.length === 2);
  S.statsAppOpen('2026-12-21');
  check('the next day sends app_open with d = 1 (no ID needed)', calls.length === 3 && calls[2].body.payload.data.d === 1);
  S.statsAppOpen('2027-03-01');
  check('long after, d is capped at 31', calls[3].body.payload.data.d === 31);
  clock += 45 * 1000;
  S.statsHabitTicked(); S.statsHabitTicked();
  const tick = calls.filter(c => c.body.payload.name === 'first_habit_ticked');
  check('first habit ticked is sent once, with only a time bucket', tick.length === 1 && JSON.stringify(tick[0].body.payload.data) === '{"secs":"le60"}');
  S.statsWeeklyTargetSet('2026-12-23'); S.statsWeeklyTargetSet('2026-12-24');
  S.statsBackupExported('2026-12-22');
  check('weekly target and backup are sent once each, with only d', calls.filter(c => c.body.payload.name === 'weekly_target_set').length === 1
    && calls.find(c => c.body.payload.name === 'weekly_target_set').body.payload.data.d === 3
    && calls.find(c => c.body.payload.name === 'backup_exported').body.payload.data.d === 2);
  const allKeys = new Set(calls.flatMap(c => Object.keys(c.body.payload)));
  check('every payload has only: website, hostname, url, name, data', [...allKeys].every(k => ['website', 'hostname', 'url', 'name', 'data'].includes(k)));
  check('the page address is always just "/"', calls.every(c => c.body.payload.url === '/'));
  check('no IDs, screen, language or referrer are sent', !allKeys.has('id') && !allKeys.has('screen') && !allKeys.has('language') && !allKeys.has('referrer'));

  console.log('\nopting out');
  S.setStatsEnabled(false);
  check('turning it off forgets the local notes', store.keys().filter(k => k !== 'reborn:stats:off').length === 0);
  const before = calls.length;
  S.statsAppOpen('2027-03-02'); S.statsHabitTicked(); S.track('app_open', { d: 1 });
  check('when off, nothing is sent', calls.length === before && S.statsEnabled() === false);
  S.setStatsEnabled(true);
  check('turning it back on works', S.statsEnabled() === true);
}

console.log('\nonly allowed data');
setup();
check('an unknown event is refused', S.track('profile_name', { name: 'Alex' }) === false && calls.length === 0);
S.track('app_open', { d: 2, name: 'Alex', habit: 'Read', amount: 500 });
check('extra fields (names, habits, amounts) are dropped', JSON.stringify(calls[0].body.payload.data) === '{"d":2}');
calls = [];
S.track('app_open', { d: 'Alex' });
check('a wrong kind of value is dropped too', calls.length === 1 && calls[0].body.payload.data === undefined);
check('day buckets count calendar days across the clock change', S.dayBucket('2026-10-31', '2026-11-02') === 2);
check('time buckets: 60s, 5 min, more', S.secsBucket(60000) === 'le60' && S.secsBucket(61000) === '61to300' && S.secsBucket(301000) === 'gt300');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
