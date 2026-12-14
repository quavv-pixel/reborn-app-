/* End-to-end check of the Gym book and the Gym Progress app, on the BUILT
   site. Run with:  npm run build && node test/e2e/gym.e2e.mjs
   SHOTS=<dir> saves screenshots there. */
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };
const server = await startStaticServer('dist', 0);
const BASE = server.url;
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };

try {
  const ctx = await browser.newContext({ viewport: { width: 430, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.goto(BASE);
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill('Lifter');
  await page.getByPlaceholder('Password', { exact: true }).fill('pw1');
  await page.getByPlaceholder('Confirm password').fill('pw1');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByTitle('Switch profile').waitFor();

  console.log('\n--- Gym book ---');
  await page.locator('button', { hasText: 'Gym' }).last().click();
  await page.getByTestId('gym-book').waitFor({ timeout: 8000 });
  check('Gym book lists all 302 exercises', await page.getByText('302 exercises').isVisible());
  await page.getByLabel('Search the Gym book').fill('romanian');
  await page.waitForTimeout(200);
  const count = await page.locator('[data-testid="gym-book"] [data-slug]').count();
  check('search narrows the list', count > 0 && count < 10);
  await page.locator('[data-slug="romanian-deadlift"]').click();
  await page.getByTestId('gym-book-detail').waitFor();
  check('detail shows the exercise', await page.getByRole('heading', { name: 'Romanian Deadlift' }).isVisible());
  const frame = await fetch(`${BASE}/workout-guide/romanian-deadlift/frame-2.svg`);
  check('illustration frames are served', frame.ok && (await frame.text()).startsWith('<svg'));
  await shot(page, '1-book-detail');
  await page.getByRole('button', { name: 'Log this exercise' }).click();
  const selected = await page.getByTestId('picked-exercise').innerText();
  check('"Log this exercise" fills in Log a set', selected === 'Romanian Deadlift');
  check('Log a set shows how to do it', await page.getByTestId('log-guide').isVisible());

  // A book-only exercise (not in REBORN's own list) can be logged too.
  await page.getByLabel('Search the Gym book').fill('Nordic');
  await page.locator('[data-slug="nordic-hamstring-curl"]').click();
  await page.getByRole('button', { name: 'Log this exercise' }).click();
  const sel2 = await page.getByTestId('picked-exercise').innerText();
  check('book-only exercise is selectable', sel2 === 'Nordic Hamstring Curl');
  await page.getByPlaceholder('135').fill('0');
  await page.getByRole('button', { name: 'Add lift' }).click();

  // Two bench sessions so there's a record and a trend.
  // daysAgo: picked from the in-app day buttons (Today, Yesterday, ... 6 days ago).
  const logLift = async (daysAgo, weight) => {
    await page.getByTestId('exercise-chips').getByRole('button', { name: 'Bench Press', exact: true }).click();
    await page.getByPlaceholder('135').fill(String(weight));
    await page.getByRole('button', { name: /^Log for:/ }).click();
    await page.getByRole('group', { name: 'Log for day' }).getByRole('button').nth(daysAgo).click();
    await page.getByRole('button', { name: 'Add lift' }).click();
  };
  await page.getByRole('group', { name: 'Muscle groups', exact: true }).getByRole('button', { name: 'Chest', exact: true }).click();
  await logLift(6, 165);
  await logLift(2, 175);
  await page.waitForTimeout(900);
  await shot(page, '2-gym-tab');

  console.log('\n--- Gym Progress app ---');
  const app = await ctx.newPage();
  app.on('pageerror', e => errors.push('progress: ' + e.message));
  await app.goto(`${BASE}/gym-progress/`);
  check('a password-protected profile asks for its password', await app.getByText('Lifter is locked').isVisible());
  await app.getByLabel('Profile password').fill('wrong');
  await app.getByRole('button', { name: 'Unlock' }).click();
  check('wrong password is refused', await app.getByText("doesn't match").isVisible());
  await app.getByLabel('Profile password').fill('pw1');
  await app.getByRole('button', { name: 'Unlock' }).click();
  await app.getByTestId('dashboard').waitFor();
  check('dashboard shows the logged sessions', await app.getByText('Sessions', { exact: true }).isVisible());
  check('records show the bench PR', (await app.getByTestId('records').innerText()).includes('175 lb'));
  check('strength chart is drawn', await app.getByTestId('line-chart').isVisible());
  await shot(app, '3-progress');

  // Live sync: log in REBORN, see it in Gym Progress without reloading.
  await page.bringToFront();
  await logLift(1, 195);
  await page.waitForTimeout(900);
  await app.bringToFront();
  await app.waitForFunction(() => document.querySelector('[data-testid="records"]')?.innerText.includes('195 lb'), null, { timeout: 8000 }).catch(() => {});
  check('a new lift in REBORN appears in Gym Progress live', (await app.getByTestId('records').innerText()).includes('195 lb'));
  await shot(app, '4-progress-live');
  check('no page errors', errors.length === 0 || (console.log(errors), false));
} catch (e) {
  console.log('  FAIL threw: ' + e.message); failures++;
} finally {
  await browser.close(); server.close();
}
console.log(failures ? `\n${failures} failure(s)` : '\nall gym e2e checks passed');
process.exit(failures ? 1 : 0);
