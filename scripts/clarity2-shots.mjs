// Screenshots for the clarity2 work: Home rows at 390 + 320, and the round-letter menu (after only).
// Usage: node scripts/clarity2-shots.mjs before|after   (needs dist/ built first)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { startStaticServer } from '../test/e2e/static-server.mjs';

const tag = process.argv[2] || 'after';
const OUT = 'C:/Users/never/Documents/reborn-lessons/previews/clarity2';
mkdirSync(OUT, { recursive: true });
const server = await startStaticServer('dist', 0);
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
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
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByTestId('guide').waitFor({ state: 'detached' });
  for (const n of ['Drink a glass of water', 'Walk for 10 minutes', 'Read 10 pages']) await page.getByTestId('starter-chip').filter({ hasText: n }).click();
  await page.getByRole('button', { name: /Done today: Drink a glass of water/ }).click();
  await page.waitForTimeout(1500);
  await page.getByTestId('home-gym').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector('.app-scroll')?.scrollBy(0, 200));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${tag}-${width}-home-rows.png` });
  console.log('shot', `${tag}-${width}-home-rows`);
  if (tag === 'after') {
    await page.evaluate(() => document.querySelector('.app-scroll')?.scrollTo(0, 0));
    await page.getByTestId('avatar-menu').click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/after-${width}-menu.png` });
    console.log('shot', `after-${width}-menu`);
    await page.keyboard.press('Escape');
    await page.getByTestId('avatar-menu').click();
    await page.getByRole('menuitem', { name: /Back up/ }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/after-${width}-backup.png` });
    console.log('shot', `after-${width}-backup`);
  }
  console.log(`width ${width} overflow px:`, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
  await ctx.close();
}
await browser.close(); server.close && server.close();
