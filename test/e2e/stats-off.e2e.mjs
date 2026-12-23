/* Usage counts (#6) are OFF by default: proof that the app makes ZERO network
   calls to anywhere but its own server when no VITE_UMAMI_WEBSITE_ID is set.
   The page is told it is NOT an automated browser (navigator.webdriver = false)
   and Do Not Track is off, so the only thing keeping stats quiet is the
   missing key, which is exactly what we want to prove.
   Run with:  npm run test:e2e   (it builds first, then serves dist/) */
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('dist', 0);
const BASE = server.url;
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true });
    Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => null, configurable: true });
    Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => false, configurable: true });
  });
  const outside = [];
  const own = new URL(BASE).origin;
  ctx.on('request', r => {
    const u = r.url();
    if (/^(data|blob|about|chrome-extension):/.test(u)) return;
    if (new URL(u).origin !== own) outside.push(u);
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE);
  check('the page really thinks it is a normal (non-automated) browser', (await page.evaluate(() => navigator.webdriver)) === false);

  console.log('\n--- No key: switch hidden ---');
  check('the "Share anonymous usage counts" switch is hidden on Who\'s this?', (await page.getByTestId('stats-switch').count()) === 0);

  console.log('\n--- Use the app the way a new person would ---');
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill('Quiet');
  await page.getByPlaceholder('Password', { exact: true }).fill('pw');
  await page.getByPlaceholder('Confirm password').fill('pw');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTitle('Switch profile').waitFor();
  // isVisible() never waits (its timeout is ignored), so on a slow machine the
  // tour appeared just after this check and then blocked the Routine tap. Wait for it.
  if (await page.getByTestId('guide-tour').waitFor({ timeout: 5000 }).then(() => true).catch(() => false)) {
    await page.getByTestId('guide').getByRole('button', { name: 'Skip' }).click();
  }
  await page.locator('button', { hasText: 'Routine' }).last().click();
  await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  await page.getByRole('button', { name: 'Got it' }).click({ timeout: 1500 }).catch(() => {});
  // A weekly habit (would be "weekly_target_set") and a tick ("first_habit_ticked").
  await page.getByPlaceholder('New habit').fill('Gym');
  await page.getByRole('button', { name: 'Some days a week' }).click();
  await page.getByRole('button', { name: 'Add habit' }).click();
  const gym = page.getByTestId('habit-row').filter({ hasText: 'Gym' });
  await gym.getByRole('button', { name: /Gym/, pressed: false }).first().click();
  check('the habit was ticked (the app really ran the stats hooks)', (await gym.getByRole('button', { name: /Gym/, pressed: true }).count()) > 0);
  // Reload = another "app_open".
  await page.reload();
  await page.waitForTimeout(1500);

  console.log('\n--- Nothing left the phone ---');
  check(`zero requests to any outside website (saw ${outside.length})`, outside.length === 0);
  if (outside.length) console.log(outside);
  check('nothing about stats was even written on the phone', (await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('reborn:stats:')))).length === 0);
  check('no cookies were set', (await ctx.cookies()).length === 0);
  check('no JavaScript errors', errors.length === 0);
  if (errors.length) console.log(errors);
  await ctx.close();
} catch (e) {
  console.log('  FAIL crashed:', e.message);
  failures++;
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall usage-count (off) checks passed');
process.exit(failures ? 1 : 0);
