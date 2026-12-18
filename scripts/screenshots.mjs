// Phone-size screenshots of every tab, dark and light, with realistic sample
// data (a few habits, some lifts, notes and a savings goal).
// Run:  npm run build && node scripts/screenshots.mjs [outDir]
// Needs Playwright's Chromium (already used by the e2e tests).
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'fs';
import { startStaticServer } from '../test/e2e/static-server.mjs';
import { sampleData } from './sample-data.mjs';

const outDir = process.argv[2] || 'screenshots';
mkdirSync(outDir, { recursive: true });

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
