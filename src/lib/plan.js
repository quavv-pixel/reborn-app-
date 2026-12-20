// "My plan": a weekly plan like the ones people make with a coach (or an AI):
// daily targets, a workout for each day, meals, and a grocery list.
//
// Stored per profile under p:<name>:plan-data. Pure functions only, so it is
// easy to test (test/plan.test.js). The screen is components/PlanScreen.jsx.
import { uid } from './utils.js';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_NAMES = { mon: 0, monday: 0, tue: 1, tues: 1, tuesday: 1, wed: 2, wednesday: 2, thu: 3, thur: 3, thurs: 3, thursday: 3, fri: 4, friday: 4, sat: 5, saturday: 5, sun: 6, sunday: 6 };

// Limits for anything that comes from outside (a pasted text or a plan file),
// so a strange file can't fill the phone or break the screen.
const MAX = { text: 300, long: 1200, list: 40 };
const str = (v, n = MAX.text) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, n) : '');
const list = v => (Array.isArray(v) ? v.slice(0, MAX.list) : []);

export function emptyPlan() {
  return {
    title: 'My weekly plan', goal: '', rule: '', prep: '', note: '',
    targets: [],
    days: DAYS.map(day => ({ day, name: '', items: [] })),
    meals: [], groceries: [],
    checks: {}, // { 'YYYY-MM-DD': [target ids ticked that day] }
  };
}

export function hasPlan(plan) {
  return !!plan && (plan.targets.length > 0 || plan.meals.length > 0 || plan.groceries.length > 0
    || plan.days.some(d => d.name || d.items.length));
}

/** Any saved or imported value -> a clean plan (never throws). */
export function normalizePlan(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const base = emptyPlan();
  // Two rows that share an id (a hand-edited file) would tick together and confuse React: every row gets its own.
  const seen = new Set();
  const idOf = v => { let id = str(v, 40); if (!id || seen.has(id)) id = uid(); seen.add(id); return id; };
  const days = DAYS.map((day, i) => {
    const d = list(p.days).find(x => x && DAY_NAMES[String(x.day).toLowerCase()] === i) || list(p.days)[i] || {};
    return {
      day,
      name: str(d.name, 60),
      items: list(d.items).map(it => ({ id: idOf(it && it.id), name: str(it && it.name, 80), detail: str(it && it.detail, 60) })).filter(it => it.name),
    };
  });
  const checks = {};
  if (p.checks && typeof p.checks === 'object') {
    for (const [k, v] of Object.entries(p.checks).slice(-60)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(v)) checks[k] = v.map(x => str(x, 40)).filter(Boolean);
  }
  return {
    ...base,
    title: str(p.title, 60) || base.title,
    goal: str(p.goal), rule: str(p.rule), prep: str(p.prep, MAX.long), note: str(p.note, MAX.long),
    targets: list(p.targets).map(t => ({ id: idOf(t && t.id), label: str(t && t.label, 60) })).filter(t => t.label),
    days,
    meals: list(p.meals).map(m => ({ id: idOf(m && m.id), when: str(m && m.when, 60), what: str(m && m.what), cook: !!(m && m.cook) })).filter(m => m.what || m.when),
    groceries: list(p.groceries).map(g => ({ id: idOf(g && g.id), item: str(g && g.item, 60), qty: str(g && g.qty, 30), price: priceOf(g && g.price), got: !!(g && g.got) })).filter(g => g.item),
    checks,
  };
}

export function priceOf(v) {
  const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n >= 0 && n < 100000 ? Math.round(n * 100) / 100 : 0;
}

export const dayIndex = date => (new Date(`${date}T00:00:00`).getDay() + 6) % 7; // Mon = 0
export const planForDate = (plan, date) => plan.days[dayIndex(date)];

/** "4x6-8" -> { sets: '4', reps: '6' } (the bottom of a rep range), else null. */
export function setsReps(detail) {
  const m = /(\d+)\s*[x×]\s*(\d+)/i.exec(detail || '');
  return m ? { sets: m[1], reps: m[2] } : null;
}

export function groceryTotal(groceries) {
  return Math.round(groceries.reduce((s, g) => s + (g.price || 0), 0) * 100) / 100;
}

export function targetsDoneOn(plan, date) {
  const ids = new Set(plan.checks[date] || []);
  return plan.targets.filter(t => ids.has(t.id)).length;
}

export function toggleTarget(plan, date, id) {
  const cur = new Set(plan.checks[date] || []);
  if (cur.has(id)) cur.delete(id); else cur.add(id);
  // keep the last 60 days only
  const checks = { ...plan.checks, [date]: [...cur] };
  const keys = Object.keys(checks).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete checks[k];
  return { ...plan, checks };
}

// "Bench 4x6-8" -> { name: 'Bench', detail: '4x6-8' }; "Walk only" -> name only.
export function splitExercise(text) {
  const t = text.trim().replace(/\.$/, '');
  const m = /^(.*?[A-Za-z)])\s+(\d.*)$/.exec(t);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  return m ? { name: cap(m[1].trim()), detail: m[2].trim() } : { name: cap(t), detail: '' };
}

// Split a list of exercises on commas that aren't inside brackets.
function splitList(s) {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';') && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(x => x.trim()).filter(Boolean);
}

/**
 * Reads a plan pasted as text (copied from a PDF, a doc or a chat), laid out
 * like: a "Daily targets" line, a workout table (day, workout, exercises),
 * a food table (when, eat, cook?) and a grocery table (item, buy, price).
 * Table cells may be separated by tabs, "|" or 2+ spaces. Lines it doesn't
 * understand are kept in the note, so nothing is lost.
 */
export function planFromText(text) {
  const plan = emptyPlan();
  const lines = String(text || '').slice(0, 20000).replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  const cells = l => l.split(/\t|\s*\|\s*|\s{2,}/).map(c => c.trim()).filter(Boolean);
  let section = '';
  const leftovers = [];
  let firstLine = true;

  for (const line of lines) {
    const low = line.toLowerCase();
    if (firstLine && !/\t|\|/.test(line) && line.length <= 60 && /plan/i.test(line)) { plan.title = line; firstLine = false; continue; }
    firstLine = false;
    if (/^daily targets?\b/.test(low)) { section = 'targets'; continue; }
    if (/^workouts?\b/.test(low) || /^training\b/.test(low)) { section = 'workouts'; continue; }
    if (/^(food|meals?|nutrition)\b/.test(low)) { section = 'food'; continue; }
    if (/grocer|shopping list/.test(low) && cells(line).length < 3 && line.length <= 60) { section = 'groceries'; continue; }

    if (/^goal\s*:/i.test(line)) { plan.goal = str(line.replace(/^goal\s*:\s*/i, '')); continue; }
    if (/^rule\s*:/i.test(line)) { plan.rule = str(line.replace(/^rule\s*:\s*/i, '')); continue; }
    if (/^prep\s*:/i.test(line)) { plan.prep = str(line.replace(/^prep\s*:\s*/i, ''), MAX.long); continue; }

    const c = cells(line);
    if (section === 'targets' && !plan.targets.length && /[·•,]/.test(line)) {
      let rest = line;
      const g = /(?:^|[.\s])goal\s*:\s*(.*)$/i.exec(rest);
      if (g) { plan.goal = str(g[1]); rest = rest.slice(0, g.index); }
      // "2,000 calories · 150 g protein": split on dots; on commas only when
      // there are no dots, and never inside a number like 2,000.
      const parts = (/[·•]/.test(rest) ? rest.split(/\s*[·•]\s*/) : rest.split(/,\s+(?=\D)/))
        .map(s => s.trim().replace(/[.,;]+$/, '')).filter(Boolean);
      plan.targets = parts.slice(0, 12).map(label => ({ id: uid(), label: str(label.replace(/\.$/, ''), 60) }));
      continue;
    }
    // Inside a food or grocery table a first cell like "Sat" is a meal time, not a workout day.
    const dayIdx = section === 'food' || section === 'groceries' ? undefined : DAY_NAMES[(c[0] || '').toLowerCase().replace(/[.:]$/, '')];
    if (dayIdx !== undefined && c.length >= 2) {
      const rest = c.length >= 3 ? c.slice(2).join(', ') : '';
      plan.days[dayIdx] = {
        day: DAYS[dayIdx],
        name: str(c[1], 60),
        items: splitList(rest || (c.length === 2 && /\d/.test(c[1]) ? c[1] : '')).slice(0, MAX.list).map(e => ({ id: uid(), ...splitExercise(e) })),
      };
      if (c.length === 2 && /\d/.test(c[1])) plan.days[dayIdx].name = splitExercise(c[1]).name;
      continue;
    }
    if (/^(day|when|item)\b/i.test(c[0] || '') && c.length >= 2) continue; // table headers
    if (section === 'food' && c.length >= 2) {
      const cook = c.length >= 3 ? /^y(es)?\b/i.test(c[c.length - 1]) : false;
      const what = c.length >= 3 ? c.slice(1, -1).join(', ') : c[1];
      plan.meals.push({ id: uid(), when: str(c[0], 60), what: str(what), cook });
      continue;
    }
    if (section === 'groceries' && c.length >= 2) {
      if (/^total\b/i.test(c[0])) continue;
      const priceCell = c.length >= 3 ? c[c.length - 1] : (/\$|\d+\.\d\d/.test(c[1]) ? c[1] : '');
      const qty = c.length >= 3 ? c.slice(1, -1).join(' ') : (priceCell ? '' : c[1]);
      plan.groceries.push({ id: uid(), item: str(c[0], 60), qty: str(qty, 30), price: priceOf(priceCell), got: false });
      continue;
    }
    leftovers.push(line);
  }
  plan.note = str(leftovers.join('\n'), MAX.long);
  return normalizePlan(plan);
}

// ---- plan files (share a plan, or move it to another phone) ----
export function planToFile(plan) {
  const { checks, ...rest } = plan; // ticks are personal: not shared
  return JSON.stringify({ type: 'reborn-plan', version: 1, plan: { ...rest, groceries: rest.groceries.map(g => ({ ...g, got: false })) } }, null, 2);
}

export function planFromFile(text) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (!data || data.type !== 'reborn-plan' || typeof data.plan !== 'object') return null;
  return normalizePlan(data.plan);
}

