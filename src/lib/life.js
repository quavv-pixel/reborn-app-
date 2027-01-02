// What makes the app feel alive: how Cobble heals, how habits look, what a workout lights up.
// Plain functions with no screen code, unit-tested in test/life.test.js.
import { addDays } from './utils.js';
import { isTimedCardio, muscleForExercise } from './constants.js';

// Cobbles are stones, and to cobble something together is to put it back together from pieces.
export const PAL_NAME = 'Cobble';

export const STAGES = [
  { id: 'shards', name: 'Broken', at: 0 }, { id: 'risen', name: 'Risen', at: 1 }, { id: 'standing', name: 'Standing', at: 7 },
  { id: 'crowned', name: 'Climber', at: 30 }, { id: 'golden', name: 'Summit', at: 100 },
];
export const stageFor = days => STAGES.filter(s => days >= s.at).pop();
export const nextStage = days => STAGES.find(s => s.at > days) || null;

// The day each of its ten cracks turns to gold. Quick at first, then worth waiting for.
export const CRACK_DAYS = [1, 2, 4, 7, 11, 16, 23, 30, 60, 100];
export const healedCracks = days => CRACK_DAYS.filter(d => days >= d).length;
export const nextCrack = days => CRACK_DAYS.find(d => d > days) || null;

// Nine, so nine habits each get their own balloon colour. New ones go at the end: a habit keeps its colour.
const COLORS = ['#4fb8e8', '#ff8a4c', '#a78bfa', '#56c98d', '#f472a6', '#f3c13a', '#2fc4b2', '#ff6f6b', '#b4d455'];
// First match wins. Whole words only, so "bread" isn't "read".
const ICONS = [
  ['water', /\b(water|drink|hydrate)\b/i], ['walk', /\b(walk|steps|run|jog|cardio)\b/i], ['book', /\b(read|book|pages|study|learn)\b/i],
  ['gym', /\b(gym|lift|work ?out|train|push-?ups?|exercise)\b/i], ['stretch', /\b(stretch|yoga|mobility)\b/i], ['phone', /\b(phone|screen|scroll(ing)?)\b/i],
  ['bed', /\b(bed|sleep|wake)\b/i], ['calm', /\b(meditate|breathe|breaths|pray|calm)\b/i], ['food', /\b(eat|cook|food|meals?|omad|fast(ing)?|diet|veg(gies|etables)?|protein|fruit|breakfast)\b/i],
  ['write', /\b(write|journal|diary)\b/i], ['money', /\b(save|money|budget|spend)\b/i], ['people', /\b(call|text|mum|mom|dad|friend|family)\b/i], ['clean', /\b(clean|tidy|dishes|laundry)\b/i],
];
export const lookFor = (name, index) => ({ color: COLORS[Math.max(0, index) % COLORS.length], icon: (ICONS.find(([, re]) => re.test(name)) || ['spark'])[0] });

// Names first (the first match wins, so look-alikes come before the general word), then the muscle tag.
const MUSCLES = [
  [/leg raise|plank|crunch|sit.?up|\babs?\b|core|russian twist|mountain climber/i, ['core']],
  [/leg curl|hamstring|romanian|\brdl\b/i, ['hamstrings', 'glutes']], [/deadlift/i, ['hamstrings', 'glutes', 'back']],
  [/squat|leg press|lunge|leg extension|step.?up/i, ['quads', 'glutes']], [/calf|calves/i, ['calves']], [/hip thrust|glute/i, ['glutes']],
  [/rear delt|reverse (fly|pec)|face pull|pull.?apart|upright row|shrug/i, ['shoulders']],
  [/overhead press|shoulder|lateral raise|military|arnold|landmine press/i, ['shoulders', 'arms']],
  [/bench|push.?up|chest|\bdips?\b|\bfly\b|flyes|crossover|pec deck/i, ['chest', 'arms']],
  [/\brows?\b|pull.?up|chin.?up|pull.?down|\blats?\b/i, ['back', 'arms']], [/curl|tricep|bicep|skull/i, ['arms']],
];
const BY_TAG = { Chest: ['chest'], Back: ['back'], Shoulders: ['shoulders'], 'Rear Delts': ['shoulders'], Arms: ['arms'], Legs: ['quads', 'glutes'], Core: ['core'] };
export const musclesFor = (exercise, tag = '') => (MUSCLES.find(([re]) => re.test(exercise)) || [null, BY_TAG[tag] || []])[1];

// Sets per muscle over the last 7 days, for the body map in Gym.
export function muscleWork(workouts, today) {
  const from = addDays(today, -6), out = {};
  for (const w of workouts) {
    const tag = w.muscle || muscleForExercise(w.exercise);
    if (w.date < from || w.date > today || isTimedCardio(w.exercise, tag)) continue;
    for (const m of musclesFor(w.exercise, tag)) out[m] = (out[m] || 0) + (parseInt(w.sets, 10) || 1);
  }
  return out;
}
export function strengthLine(workouts, exercise) {
  const best = {}, name = exercise.trim().toLowerCase();
  for (const w of workouts) { const lb = parseFloat(w.weight) || 0; if (lb > 0 && w.exercise.toLowerCase() === name) best[w.date] = Math.max(best[w.date] || 0, lb); }
  return Object.keys(best).sort().map(date => ({ date, weight: best[date] }));
}

// Where each of today's balloons floats above Cobble, in a 320-wide drawing. A habit keeps its
// place all day. Up to 4 share one arc; more make a bunch two or three rows deep. The first
// places are the middle ones, so the bunch looks balanced from the first tick.
export function balloonSpots(count) {
  const n = Math.min(Math.max(0, count), 15), rows = n <= 4 ? [n] : n <= 9 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [Math.ceil(n / 3), Math.ceil((n - 1) / 3), Math.floor(n / 3)];
  const r = n <= 4 ? 29 : n <= 9 ? 25 : 21;
  return rows.flatMap((len, row) => Array.from({ length: len }, (_, k) => {
    const off = k - (len - 1) / 2;
    return { x: 160 + off * r * 2.05, y: r * 1.2 + 54 + row * r * 1.5 + Math.abs(off) * (n <= 4 ? 12 : 7), r, off: Math.abs(off) + row * 0.1, row };
  })).sort((a, b) => a.off - b.off);
}

// The one line at the top of Home. `due` leaves out skipped habits and weekly ones not needed today.
export function homeHeadline({ habits, due, done, rest }) {
  if (!habits) return 'Start with one small thing.';
  if (rest) return 'Rest day. Nothing to prove.';
  if (!due) return 'All clear for today.';
  if (done >= due) return 'That’s today done.';
  return done ? `${due - done} left today.` : `${due} ${due === 1 ? 'thing' : 'things'} for today.`;
}
