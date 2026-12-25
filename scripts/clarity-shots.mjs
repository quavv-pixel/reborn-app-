// Takes the 390px screenshots for the clarity work (and a 320px overflow check).
// Usage: node scripts/clarity-shots.mjs before|after   (needs dist/ built first)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { startStaticServer } from '../test/e2e/static-server.mjs';

const tag = process.argv[2] || 'after';
const OUT = 'C:/Users/never/Documents/reborn-lessons/previews/clarity';
mkdirSync(OUT, { recursive: true });
const server = await startStaticServer('dist', 0);
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const shot = async (page, name) => { await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${tag}-${name}.png` }); console.log('shot', `${tag}-${name}`); };
const nav = async (page, label) => { await page.locator('button', { hasText: label }).last().click(); await page.waitForTimeout(400); };

for (const width of [390, 320]) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(server.url);
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill('Alex');
  await page.getByPlaceholder('Password', { exact: true }).fill('pw');
  await page.getByPlaceholder('Confirm password').fill('pw');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTestId('guide-tour').waitFor({ timeout: 5000 });
  const w390 = width === 390;
  // Tour: step to the last slide
  for (let i = 0; i < 2; i++) { await page.getByRole('button', { name: /Next|Continue/ }).click().catch(() => {}); await page.waitForTimeout(300); if (w390 && i === 0) await shot(page, '01-tour-2'); }
  if (w390) await shot(page, '02-tour-3');
  await page.getByRole('button', { name: /Skip|Done|Got it|Start/ }).first().click().catch(() => {});
  await page.getByTestId('guide').waitFor({ state: 'detached' }).catch(() => {});
  if (w390) await shot(page, '03-home-empty');
  for (const n of ['Drink a glass of water', 'Walk for 10 minutes', 'Read 10 pages']) await page.getByTestId('starter-chip').filter({ hasText: n }).click();
  if (w390) await shot(page, '04-picked');
  await page.getByRole('button', { name: /Done today: Drink a glass of water/ }).click();
  await page.waitForTimeout(1500);
  if (w390) { await page.evaluate(() => document.querySelector('.app-scroll')?.scrollTo(0, 0)); await shot(page, '05-home-ticked'); await page.evaluate(() => document.querySelector('.app-scroll')?.scrollTo(0, 99999)); await shot(page, '06-home-bottom'); }
  if (w390) { await page.getByTestId('ovr-pill').click(); await shot(page, '07-build'); await page.getByRole('button', { name: 'Close my build' }).click(); }
  for (const t of ['Gym', 'Routine', 'Budget']) { await nav(page, t); if (w390) await shot(page, `08-${t.toLowerCase()}`); }
  if (w390) { await nav(page, 'Gym'); await page.getByText(/Edit my week|Set my gym days/).first().click(); await shot(page, '09-gym-edit'); }
  const overflow = [];
  for (const t of ['Home', 'Gym', 'Routine', 'Budget', 'Notes']) {
    await nav(page, t);
    overflow.push(`${t}:${await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)}`);
  }
  console.log(`width ${width} horizontal overflow px ->`, overflow.join(' '));
  await ctx.close();
}
await browser.close(); server.close && server.close();
