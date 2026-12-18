/* The App Store / Google Play build (`vite build --mode native`), run in
   Chromium. Capacitor's plugins fall back to their web versions here (the
   file copy goes to IndexedDB instead of the phone's files), which is enough
   to check REBORN's own wiring: no service worker, no Vercel scripts, the
   data comes back after the web view's storage is wiped, and the bell turns
   phone reminders on and off.

   Run with:  npm run test:e2e:native */
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('.native-build', 0);
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
try {
  // An iPhone user agent, so the website's "add to Home Screen" banner would show if it weren't switched off.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' });
  await ctx.grantPermissions(['notifications'], { origin: server.url });
  const page = await ctx.newPage();
  const vercel = [];
  page.on('request', r => { if (r.url().includes('/_vercel/')) vercel.push(r.url()); });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.goto(server.url);
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill('Nat');
  await page.getByPlaceholder('Password', { exact: true }).fill('pw12345');
  await page.getByPlaceholder('Confirm password').fill('pw12345');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTitle('Switch profile').waitFor();
  await page.getByTestId('guide-tour').waitFor({ timeout: 5000 }).catch(() => {});
  await page.getByRole('button', { name: 'Skip' }).click().catch(() => {});
  await page.getByTestId('guide').waitFor({ state: 'detached' }).catch(() => {});

  console.log('\n--- Store build: website-only parts are off ---');
  check('no service worker', (await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)) === 0);
  check('no Vercel analytics scripts', vercel.length === 0);
  check('no "Put REBORN on your Home Screen" banner', (await page.getByText('Put REBORN on your Home Screen').count()) === 0);

  console.log('\n--- Phone reminders (bell) ---');
  const bell = page.getByRole('button', { name: 'Reminders' });
  await bell.click();
  await page.waitForFunction(() => localStorage.getItem('reborn:native-reminders') === 'on', null, { timeout: 5000 }).catch(() => {});
  check('bell turns phone reminders on', (await bell.getAttribute('aria-pressed')) === 'true');
  check('bell says they work with the app closed', /even with the app closed/.test(await bell.getAttribute('title')));
  await bell.click();
  await page.waitForTimeout(300);
  check('bell turns them off again', (await bell.getAttribute('aria-pressed')) === 'false'
    && (await page.evaluate(() => localStorage.getItem('reborn:native-reminders'))) === null);

  console.log('\n--- File copy brings data back after a wipe ---');
  await page.waitForTimeout(1500); // the copy is written shortly after a save
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // Either the profile list shows Nat, or (remembered as last used) Nat's Home opens.
  const back = await page.getByText(/\bNat\b/).first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  if (!back) await page.screenshot({ path: '.native-build/wipe.png' });
  check('profile is back after the web view storage was wiped', back);
  check('saved data restored', await page.evaluate(() => (localStorage.getItem('ops-log:__all__') || '').includes('Nat')));

  check('no page errors', errors.length === 0);
  if (errors.length) console.log(errors.slice(0, 3));
} finally {
  await browser.close();
  await server.close?.();
}
console.log(failures ? `\n${failures} native check(s) failed` : '\nall native checks passed');
process.exit(failures ? 1 : 0);
