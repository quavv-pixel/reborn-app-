// Screenshots of the celebration moments at 360px wide (small Android size):
// Home with the glowing streak flame, the new "Your week" recap, and the
// full-screen Day 7 / 30 / 100 milestone screens.
// Run:  npm run build && node scripts/celebration-shots.mjs [outDir]
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'fs';
import { startStaticServer } from '../test/e2e/static-server.mjs';
import { sampleData } from './sample-data.mjs';

const outDir = process.argv[2] || 'screenshots-celebration';
mkdirSync(outDir, { recursive: true });
const server = await startStaticServer('dist', 0);
const browser = await chromium.launch();
const errors = [];

const pad = n => String(n).padStart(2, '0');
const dayStr = offset => { const d = new Date(); d.setDate(d.getDate() - offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// `back` = how many days in a row (ending yesterday) were ticked. Today is
// untouched, so the next tick is day back+1.
async function scenario(name, back, work, { reduce = false } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, colorScheme: 'dark', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  await page.goto(server.url);
  await page.waitForTimeout(500);
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill('Alex');
  await page.getByPlaceholder('Password', { exact: true }).fill('sample-pw');
  await page.getByPlaceholder('Confirm password').fill('sample-pw');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTitle('Switch profile').waitFor();
  await page.waitForTimeout(1200);
  const data = sampleData('Alex');
  const routine = data['p:Alex:routine-data'];
  routine.logs = {}; routine.moodLog = {};
  for (const i of Array.isArray(back) ? back : Array.from({ length: back }, (_, k) => k + 1)) routine.logs[dayStr(i)] = ['h1', 'h3'];
  routine.logs[dayStr(0)] = [];
  await page.evaluate(d => {
    const all = JSON.parse(localStorage.getItem('ops-log:__all__') || '{}');
    for (const [k, v] of Object.entries(d.data)) all[k] = JSON.stringify(v);
    all['p:Alex:gym-data'] = JSON.stringify({ workouts: [], favorites: [] });
    all['p:Alex:guide'] = JSON.stringify({ tour: true, tips: { home: true, gym: true, routine: true, budget: true, notes: true, build: true } });
    delete all['device:build-seen:Alex'];
    localStorage.setItem('ops-log:__all__', JSON.stringify(all));
    localStorage.setItem('reborn:install-dismissed', '1');
  }, { data });
  await page.reload();
  await page.getByTitle('Switch profile').waitFor();
  await page.waitForTimeout(700);
  await work(page);
  await ctx.close();
}

const shot = (page, file) => page.screenshot({ path: `${outDir}/${file}.png` });

// Home with a streak + the week recap (scrolled into view).
await scenario('home', 12, async page => {
  await shot(page, 'home-top');
  await page.getByTestId('week-summary').scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await shot(page, 'home-week');
});

// Tick the habits to cross each milestone: 6 -> Day 7, 29 -> Day 30, 99 -> Day 100.
for (const [back, day] of [[6, 7], [29, 30], [99, 100]]) {
  await scenario(`day${day}`, back, async page => {
    await page.getByRole('button', { name: /Done today: Walk 20 minutes/ }).click();
    await page.getByTestId('milestone').waitFor({ timeout: 4000 });
    await page.waitForTimeout(250);
    await shot(page, `milestone-${day}-mid`);       // mid-bounce
    await page.waitForTimeout(1100);
    await shot(page, `milestone-${day}`);           // settled
    if (day === 7) {
      await page.getByTestId('milestone-close').click();
      await page.getByTestId('milestone').waitFor({ state: 'hidden' });
      await page.waitForTimeout(200);
      await shot(page, 'after-close');
    }
  });
}

// Reduce motion: the milestone is still fully visible, just not animated.
await scenario('reduce', 6, async page => {
  await page.getByRole('button', { name: /Done today: Walk 20 minutes/ }).click();
  await page.getByTestId('milestone').waitFor({ timeout: 4000 });
  await page.waitForTimeout(150);
  await shot(page, 'milestone-7-reduced-motion');
}, { reduce: true });

// A long run: the "27 shown up" tile and the streak tile side by side.
await scenario('long-run', 26, async page => {
  await shot(page, 'home-27');
});

// A comeback: a week of showing up, ONE missed day (yesterday), then today. No milestone
// here (day 8), so the "Bounced back" toast shows.
await scenario('bounce', [2, 3, 4, 5, 6, 7, 8], async page => {
  await page.getByRole('button', { name: /Done today: Walk 20 minutes/ }).click();
  await page.getByTestId('bounce-toast').waitFor({ timeout: 4000 });
  await page.waitForTimeout(120);
  await shot(page, 'bounce-mid');
  await page.waitForTimeout(700);
  await shot(page, 'bounce-toast');
});
// Tapping the toast closes it.
await scenario('bounce-close', [2, 3, 4, 5, 6, 7, 8], async page => {
  await page.getByRole('button', { name: /Done today: Walk 20 minutes/ }).click();
  await page.getByTestId('bounce-toast').click();
  await page.getByTestId('bounce-toast').waitFor({ state: 'detached', timeout: 2000 });
  console.log('ok   tapping the Bounced back toast closes it');
});
// Once a day: un-tick and tick again does not bring the toast back.
await scenario('bounce-once', [2, 3, 4, 5, 6, 7, 8], async page => {
  const tick = page.getByRole('button', { name: /Done today: Walk 20 minutes/ });
  await tick.click();
  await page.getByTestId('bounce-toast').click();
  await page.getByTestId('bounce-toast').waitFor({ state: 'detached', timeout: 2000 });
  await tick.click();                // un-tick
  await tick.click();                // tick again
  await page.waitForTimeout(900);
  const n = await page.getByTestId('bounce-toast').count();
  console.log(n === 0 ? 'ok   un-tick + tick again: no second toast' : 'FAIL second toast');
  if (n) errors.push('second toast');
});
// Normal next day: no toast.
await scenario('no-bounce', [1, 2, 3, 4, 5], async page => {
  await page.getByRole('button', { name: /Done today: Walk 20 minutes/ }).click();
  await page.waitForTimeout(900);
  const n = await page.getByTestId('bounce-toast').count();
  console.log(n === 0 ? 'ok   no toast on a normal next day' : 'FAIL toast showed on a normal day');
  if (n) errors.push('toast on normal day');
});
// Two missed days is the Welcome-back card's job, not a bounce.
await scenario('two-misses', [3, 4, 5, 6, 7], async page => {
  await page.getByRole('button', { name: /Done today: Walk 20 minutes/ }).click();
  await page.waitForTimeout(900);
  const n = await page.getByTestId('bounce-toast').count();
  console.log(n === 0 ? 'ok   two missed days: no Bounced back toast' : 'FAIL toast after two misses');
  if (n) errors.push('toast after two misses');
});

await browser.close();
await server.close?.();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
console.log('saved to', outDir);
