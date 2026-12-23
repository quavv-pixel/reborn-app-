// Small pure helpers: dates, money formatting, streaks, the hero wave path.
export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function localDateStr(d) {
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

export function todayStr() {
  return localDateStr(new Date());
}

export function defaultTargetDate() {
  const d = new Date();
  d.setMonth(d.getMonth() + 2);
  return localDateStr(d);
}

export function fmtDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

// A perfectly seamless sine-wave path: for any integer `cycles`, the value
// and slope at x=0 and x=width match exactly, so two copies placed side by
// side and scrolled by exactly one width loop with no visible seam.
export function wavePath(width, height, amplitude, cycles, points = 72) {
  const midY = height / 2;
  let d = '';
  for (let i = 0; i <= points; i++) {
    const x = (i / points) * width;
    const y = midY + amplitude * Math.sin((2 * Math.PI * cycles * x) / width);
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
  }
  return d.trim();
}
// Same wave frequency as a single 300-wide/3-cycle tile, generated directly
// at double width so two seamless periods sit side by side — the element
// scrolls by exactly one 300-wide tile (50% of its own 600-wide box) to loop.
export const HERO_WAVE_PATH = wavePath(600, 40, 12, 6);

/** Cold (blue) at progress 0 to hot (red) at progress 1, as an HSL string. */
export function heatColor(progress) {
  const hue = 220 - Math.max(0, Math.min(1, progress)) * 220;
  return `hsl(${hue.toFixed(0)}, 85%, 58%)`;
}

export function fmtMoney(n) {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US');
}

// ---- calendar dates ('YYYY-MM-DD') -------------------------------------------
// Always move by calendar days, never by "24 hours": on the days the clocks
// change a day is 23 or 25 hours long, and hour-based math lands on the wrong
// date (it once froze the Routine tab in a loop). test/dates.test.js checks it.
const ymd = s => s.split('-').map(Number);
export function addDays(dateStr, n) {
  const [y, m, d] = ymd(dateStr);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
// Whole calendar days from a to b (b later = positive).
export function daysBetween(a, b) {
  const [y1, m1, d1] = ymd(a), [y2, m2, d2] = ymd(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function getLast7Days() {
  const today = localDateStr(new Date());
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
}

export function streakFor(habitId, logs) {
  let streak = 0;
  let key = localDateStr(new Date());
  while (logs[key] && logs[key].includes(habitId)) {
    streak++;
    key = addDays(key, -1);
  }
  return streak;
}

export async function loadKey(key, fallback) {
  try {
    const res = await window.storage.get(key);
    return res && res.value ? JSON.parse(res.value) : fallback;
  } catch (e) {
    return fallback;
  }
}

/** "21:00" (how a time box stores it) -> "9:00 PM". Anything else comes back as it is. */
export function fmtTime(t) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(t || '').trim());
  if (!m) return t || '';
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
}
