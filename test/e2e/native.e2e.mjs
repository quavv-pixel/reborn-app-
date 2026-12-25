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
  // Stand-in for the phone's share sheet: remember what was shared.
  await page.addInitScript(() => {
    window.__shared = [];
    navigator.share = async d => { window.__shared.push(d); };
    navigator.canShare = () => true;
  });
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

  console.log('\n--- Back button ---');
  const back1 = () => page.evaluate(() => window.dispatchEvent(new Event('reborn:back')));
  const tabNow = () => page.locator('.app-shell').getAttribute('data-tab');
  await page.locator('button', { hasText: 'Gym' }).last().click();
  await page.getByTestId('gym-plan-add').click();
  await page.getByTestId('plan-screen').waitFor();
  await back1();
  await page.getByTestId('plan-screen').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
  check('back closes the open screen first', (await page.getByTestId('plan-screen').count()) === 0 && (await tabNow()) === 'gym');
  await page.getByTestId('avatar-menu').click();
  await page.getByTestId('avatar-menu-list').waitFor();
  await back1(); await page.waitForTimeout(200);
  const menuShut = (await page.getByTestId('avatar-menu-list').count()) === 0, stayed = (await tabNow()) === 'gym';
  check('back closes the profile menu and stays on the tab', menuShut && stayed);
  if (stayed) { await back1(); await page.waitForTimeout(200); }
  check('then back goes to Home', (await tabNow()) === 'home');
  await back1(); await page.waitForTimeout(200);
  check('back on Home keeps you signed in to the profile', (await tabNow()) === 'home');

  console.log('\n--- Files leave through the share sheet ---');
  let downloads = 0; page.on('download', () => downloads++);
  await page.locator('button', { hasText: 'Gym' }).last().click();
  check('All charts opens its own page file', (await page.getByTestId('open-gym-progress').getAttribute('href')).endsWith('gym-progress/index.html'));
  await page.getByTitle('Switch profile').click();
  await page.getByRole('menuitem', { name: /Switch profile/ }).click();
  await page.getByText(/\bNat\b/).first().click();
  await page.getByRole('button', { name: 'Export backup' }).click();
  await page.getByPlaceholder('Password', { exact: true }).fill('pw12345');
  await page.getByRole('button', { name: 'Save backup' }).click();
  await page.waitForFunction(() => window.__shared.length === 1, null, { timeout: 8000 }).catch(() => {});
  check('Export backup opens the share sheet, not a download', (await page.evaluate(() => window.__shared.length)) === 1 && downloads === 0);
  check('it counts as backed up', await page.evaluate(() => !!JSON.parse(localStorage.getItem('reborn:backup:Nat') || '{}').last));
  const legal = await page.getByRole('link', { name: 'Privacy' }).getAttribute('href');
  check('Privacy opens the live page', /^https:.*\/privacy\.html$/.test(legal));
  check('no refund link (nothing is sold in the app)', (await page.getByRole('link', { name: 'Refunds' }).count()) === 0);
  await page.getByText('+ New profile').click();
  await back1(); await page.waitForTimeout(200);
  check('back leaves "New profile"', await page.getByText('+ New profile').isVisible());
  await page.getByText(/\bNat\b/).first().click();
  await page.getByPlaceholder('Password', { exact: true }).fill('pw12345');
  await page.keyboard.press('Enter');
  await page.getByTitle('Switch profile').waitFor();

  console.log('\n--- File copy brings data back after a wipe ---');
  await page.waitForTimeout(1500); // the copy is written shortly after a save
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // Either the profile list shows Nat, or (remembered as last used) Nat's Home opens.
  const back = await page.getByText(/\bNat\b/).first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  if (!back) await page.screenshot({ path: '.native-build/wipe.png' });
  check('profile is back after the web view storage was wiped', back);
  check('saved data restored', await page.evaluate(() => (localStorage.getItem('ops-log:__all__') || '').includes('Nat')));

  console.log('\n--- Small Android phone (360px) ---');
  await page.evaluate(() => { // the widest header: OVR in two digits plus its arrow
    const pill = document.querySelector('[data-testid="ovr-pill"]');
    if (pill && !/[▲▼]/.test(pill.textContent)) { const a = document.createElement('span'); a.className = 'text-[12px]'; a.textContent = '▲'; pill.append(a); }
  });
  await page.setViewportSize({ width: 360, height: 640 });
  const edge = await page.getByTitle('Switch profile').evaluate(e => e.getBoundingClientRect().right);
  check(`profile button is fully on screen (right edge ${Math.round(edge)} of 360)`, edge <= 352);

  check('no page errors', errors.length === 0);
  if (errors.length) console.log(errors.slice(0, 3));
} finally {
  await browser.close();
  await server.close?.();
}
console.log(failures ? `\n${failures} native check(s) failed` : '\nall native checks passed');
process.exit(failures ? 1 : 0);
