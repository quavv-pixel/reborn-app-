// Imports the Workout Guide exercise library into public/workout-guide/ so the
// Gym book (Gym tab) and the Gym Progress app can show illustrated exercises.
//
//   node scripts/import-workout-guide.mjs /path/to/workout-guide/packages/workout-guide
//
// Copies the three SVG frames for every exercise, the asset licence and
// attribution, and writes a slim catalog.json (names, muscles, equipment) that
// both apps fetch at runtime. The PNG copies in the source are not needed.
// The illustrations are CC BY-SA 4.0 (Bryl Lim, from Everkinetic poses); the
// licence files are copied alongside them and credited in the Gym book.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2];
if (!src || !existsSync(join(src, 'manifest.json'))) {
  console.error('Usage: node scripts/import-workout-guide.mjs <path to packages/workout-guide>');
  process.exit(1);
}
const out = 'public/workout-guide';

// The catalog uses 20 detailed muscle names; the Gym tab groups exercises into
// the 8 tags it already shows, so map each one onto those.
const GROUP = {
  Chest: 'Chest',
  Back: 'Back', Lats: 'Back', 'Upper Back': 'Back', 'Lower Back': 'Back',
  Shoulders: 'Shoulders', 'Rear Delts': 'Shoulders',
  Biceps: 'Arms', Triceps: 'Arms', Forearms: 'Arms',
  Quads: 'Legs', Glutes: 'Legs', Hamstrings: 'Legs', Calves: 'Legs', Legs: 'Legs',
  Adductors: 'Legs', Hips: 'Legs', 'Posterior Chain': 'Legs',
  Core: 'Core',
  Mobility: 'Full Body',
};

const manifest = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const catalog = manifest.map(e => {
  mkdirSync(join(out, e.slug), { recursive: true });
  for (const f of e.frames) copyFileSync(join(src, f.path), join(out, e.slug, `frame-${f.index}.svg`));
  const group = e.equipment === 'Cardio' ? 'Cardio' : GROUP[e.primaryMuscle];
  if (!group) throw new Error(`No muscle group for ${e.slug} (${e.primaryMuscle})`);
  const entry = {
    slug: e.slug,
    name: e.name,
    type: e.exerciseType,
    equipment: e.equipment,
    muscle: e.primaryMuscle,
    also: e.secondaryMuscles,
    group,
  };
  if (e.isStretch) entry.stretch = true;
  if (e.attribution.source) entry.source = e.attribution.source.url;
  return entry;
}).sort((a, b) => a.name.localeCompare(b.name));

writeFileSync(join(out, 'catalog.json'), JSON.stringify(catalog));
for (const f of ['LICENSE-ASSETS', 'ATTRIBUTION.md', 'LICENSES.md']) {
  if (existsSync(join(src, f))) copyFileSync(join(src, f), join(out, f));
}
console.log(`Imported ${catalog.length} exercises (${catalog.length * 3} frames) into ${out}/`);
