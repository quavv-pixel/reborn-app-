// Phone-size screenshots of every tab, dark and light, with realistic sample
// data (a few habits, some lifts, notes and a savings goal).
// Run:  npm run build && node scripts/screenshots.mjs [outDir]
// Needs Playwright's Chromium (already used by the e2e tests).
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'fs';
import { startStaticServer } from '../test/e2e/static-server.mjs';

const outDir = process.argv[2] || 'screenshots';
mkdirSync(outDir, { recursive: true });

const pad = n => String(n).padStart(2, '0');
const dayStr = offset => {
  const d = new Date(); d.setDate(d.getDate() - offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Sample data a normal person might have after a couple of weeks.
function sampleData(name) {
  const habits = [
    { id: 'h1', name: 'Drink 8 glasses of water', category: 'health' },
    { id: 'h2', name: 'Read 10 pages', category: 'personal', time: '21:00' },
    { id: 'h3', name: 'Walk 20 minutes', category: 'health', time: '07:30' },
    { id: 'h4', name: 'No phone after 11pm', category: 'personal' },
  ];
  const logs = {}; const moodLog = {};
  for (let i = 1; i < 14; i++) {
    logs[dayStr(i)] = habits.filter((h, j) => (i + j) % 3 !== 0).map(h => h.id);
    moodLog[dayStr(i)] = (i % 4) + 1;
  }
  logs[dayStr(0)] = ['h1', 'h3'];
  moodLog[dayStr(0)] = 3;
  const workouts = [];
  const lifts = [['Bench Press', 'Chest', 135], ['Squat', 'Legs', 185], ['Lat Pulldown', 'Back', 110]];
  [1, 3, 5, 8, 10, 12].forEach((d, k) => lifts.forEach(([exercise, muscle, w], j) =>
    workouts.push({ id: `w${k}${j}`, date: dayStr(d), exercise, muscle, sets: '3', reps: '8', weight: String(w + (6 - k) * 5) })));
  workouts.push({ id: 'wc', date: dayStr(2), exercise: 'Treadmill', muscle: 'Cardio', minutes: '25', miles: '2.1', sets: '', reps: '', weight: '' });
  const notes = [
    { id: 'n1', text: 'Meal prep Sunday: rice, chicken, broccoli', tag: 'General', pinned: true, createdAt: dayStr(1) },
    { id: 'n2', text: 'Ask about the weekend shift', tag: 'Work', pinned: false, createdAt: dayStr(2) },
    { id: 'n3', text: 'Try 5x5 on squats next month', tag: 'Gym', pinned: false, createdAt: dayStr(4) },
  ];
  const p = k => `p:${name}:${k}`;
  return {
    [p('routine-data')]: { habits, logs, moodLog, schedule: [], skips: {}, restDays: [], runs: [], challenge: null },
    [p('gym-data')]: { workouts, favorites: [] },
    [p('notes-data')]: { notes },
    [p('budget-data')]: {
      transactions: [], monthlyBudget: 0, weeklyIncome: 600, bills: [], billPayments: {},
      weeklyPlan: [
        { id: 'b1', category: 'Rent', amount: 250, done: true },
        { id: 'b2', category: 'Groceries', amount: 90, done: false },
        { id: 'b3', category: 'Savings', amount: 100, done: false },
      ],
      goal: { name: 'New laptop', target: 1200, saved: 430, targetDate: dayStr(-120), debtAmount: 0, debtCleared: false, weeklySavingsAmount: 100, debtWeeklyPayment: 0 },
    },
  };
}

const server = await startStaticServer('dist', 0);
const browser = await chromium.launch();
const TABS = ['Home', 'Routine', 'Gym', 'Budget', 'Notes'];
const errors = [];

for (const scheme of ['dark', 'light']) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${scheme}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${scheme} console: ${m.text()}`); });
  await page.goto(server.url);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${outDir}/${scheme}-0-start.png` });

  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill('Alex');
  await page.getByPlaceholder('Password', { exact: true }).fill('sample-pw');
  await page.getByPlaceholder('Confirm password').fill('sample-pw');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTitle('Switch profile').waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${outDir}/${scheme}-0-welcome.png` });

  // Seed data and mark the tour + tips as seen, then reload into the profile.
  await page.waitForTimeout(800);
  await page.evaluate(data => {
    const all = JSON.parse(localStorage.getItem('ops-log:__all__') || '{}');
    for (const [k, v] of Object.entries(data)) all[k] = JSON.stringify(v);
    all['p:Alex:guide'] = JSON.stringify({ tour: true, tips: { home: true, gym: true, routine: true, budget: true, notes: true, build: true } });
    delete all['device:build-seen:Alex'];          // no "level up" for the sample data itself
    localStorage.setItem('ops-log:__all__', JSON.stringify(all));
    localStorage.setItem('reborn:install-dismissed', '1');
  }, sampleData('Alex'));
  await page.reload();
  await page.getByTitle('Switch profile').waitFor();

  for (const [i, t] of TABS.entries()) {
    await page.locator('nav button, button', { hasText: t }).last().click();
    await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${outDir}/${scheme}-${i + 1}-${t.toLowerCase()}.png` });
    if (process.env.FULL) await page.screenshot({ path: `${outDir}/${scheme}-${i + 1}-${t.toLowerCase()}-full.png`, fullPage: true });
  }
  await ctx.close();
}
await browser.close();
await server.close?.();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
console.log('saved to', outDir);
process.exit(0);
