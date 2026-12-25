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

  // A book-only exercise (not in Trackrise's own list) can be logged too.
  await page.getByLabel('Search the Gym book').fill('Nordic');
  await page.locator('[data-slug="nordic-hamstring-curl"]').click();
  await page.getByRole('button', { name: 'Log this exercise' }).click();
  const sel2 = await page.getByTestId('picked-exercise').innerText();
  check('book-only exercise is selectable', sel2 === 'Nordic Hamstring Curl');
  await page.getByLabel('lb', { exact: true }).fill('0');
  await page.getByRole('button', { name: 'Add lift' }).click();

  // Two bench sessions so there's a record and a trend.
  // daysAgo: picked from the in-app day buttons (Today, Yesterday, ... 6 days ago).
  const logLift = async (daysAgo, weight) => {
    await page.getByTestId('exercise-chips').getByRole('button', { name: 'Bench Press', exact: true }).click();
    await page.getByLabel('lb', { exact: true }).fill(String(weight));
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
  // PBKDF2 is slow on purpose, so the answer can take a moment.
  check('wrong password is refused', await app.getByText("doesn't match").waitFor({ timeout: 5000 }).then(() => true, () => false));
  await app.getByLabel('Profile password').fill('pw1');
  await app.getByRole('button', { name: 'Unlock' }).click();
  await app.getByTestId('dashboard').waitFor();
  check('dashboard shows the logged sessions', await app.getByText('Sessions', { exact: true }).isVisible());
  check('records show the bench PR', (await app.getByTestId('records').innerText()).includes('175 lb'));
  check('strength chart is drawn', await app.getByTestId('line-chart').isVisible());
  await shot(app, '3-progress');

  // Live sync: log in Trackrise, see it in Gym Progress without reloading.
  await page.bringToFront();
  await logLift(1, 195);
  await page.waitForTimeout(900);
  await app.bringToFront();
  await app.waitForFunction(() => document.querySelector('[data-testid="records"]')?.innerText.includes('195 lb'), null, { timeout: 8000 }).catch(() => {});
  check('a new lift in Trackrise appears in Gym Progress live', (await app.getByTestId('records').innerText()).includes('195 lb'));
  await shot(app, '4-progress-live');

  console.log('\n--- Rest timer ---');
  {
    const rctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const r = await rctx.newPage();
    r.on('pageerror', e => errors.push(e.message));
    await r.clock.install();
    await r.goto(BASE);
    await r.getByText('+ New profile').click();
    await r.getByPlaceholder('Name').fill('Rester');
    await r.getByPlaceholder('Password', { exact: true }).fill('pw1');
    await r.getByPlaceholder('Confirm password').fill('pw1');
    await r.getByRole('button', { name: 'Create' }).click();
    await r.getByRole('button', { name: 'Skip' }).click();
    await r.locator('nav button', { hasText: 'Gym' }).last().click();
    await r.getByRole('group', { name: 'Muscle groups', exact: true }).getByRole('button', { name: 'Chest', exact: true }).click();
    await r.getByTestId('exercise-chips').getByRole('button', { name: 'Bench Press', exact: true }).click();
    await r.getByLabel('lb', { exact: true }).fill('135');
    check('no rest timer before a set', await r.getByTestId('rest-timer').count() === 0);
    await r.getByRole('button', { name: 'Add lift' }).click();
    await r.getByTestId('rest-timer').waitFor({ timeout: 3000 });
    check('adding a lift starts a 1:30 rest', /1:(30|29)/.test(await r.getByTestId('rest-left').innerText()));
    await r.clock.runFor(30000);
    check('rest counts down', /1:0\d|0:59|1:00/.test(await r.getByTestId('rest-left').innerText()));
    await r.getByRole('button', { name: '15 seconds more' }).click();
    check('+15 adds time', /1:(1\d|2\d)/.test(await r.getByTestId('rest-left').innerText()));
    // Switching tabs keeps the timer on screen.
    await r.locator('nav button', { hasText: 'Notes' }).last().click();
    check('rest timer stays when you switch tabs', await r.getByTestId('rest-timer').isVisible());
    await r.locator('nav button', { hasText: 'Gym' }).last().click();
    await r.clock.runFor(60000);
    for (let i = 0; i < 40 && !(await r.getByTestId('rest-done').count()); i++) await r.clock.runFor(1000);
    check('says "Rest over" when time is up', await r.getByTestId('rest-done').isVisible());
    await r.clock.runFor(6000);
    check('hides itself after rest is over', await r.getByTestId('rest-timer').count() === 0);
    // Change the length to 1:00 from the Gym card, then turn it off.
    await r.getByTestId('rest-setting').getByRole('button', { name: /Rest timer/ }).click();
    await r.getByTestId('rest-setting').getByRole('button', { name: '1:00', exact: true }).click();
    await r.getByRole('button', { name: 'Add lift' }).click();
    check('new rest length is used', /1:00|0:59/.test(await r.getByTestId('rest-left').innerText()));
    await r.getByRole('button', { name: 'Skip' }).click();
    check('Skip closes the timer', await r.getByTestId('rest-timer').count() === 0);
    await r.getByTestId('rest-setting').getByRole('button', { name: /Rest timer/ }).click();
    await r.getByTestId('rest-setting').getByRole('button', { name: 'Off', exact: true }).click();
    await r.getByRole('button', { name: 'Add lift' }).click();
    await r.clock.runFor(500);
    check('turning it off stops it starting', await r.getByTestId('rest-timer').count() === 0);
    await r.reload();
    await r.getByPlaceholder('Password').fill('pw1').catch(() => {});
    check('rest setting is remembered', (await r.evaluate(() => localStorage.getItem('reborn:rest-seconds'))) === '0');
    await rctx.close();
  }
  console.log('\n--- My plan ---');
  await page.getByTestId('gym-plan-add').click();
  await page.getByTestId('plan-screen').waitFor();
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `${d}\tPush\tBench press 3x8-10, plank 3x30 sec`).join('\n');
  await page.getByTestId('plan-paste').fill(`Sam's weekly plan\nDaily targets\n2,000 calories · 150 g protein · 80 oz water\nWorkouts\nDay\tWorkout\tExercises\n${days}\nRule: add 5 lb when you hit the top of the range.\nALDI groceries\nItem\tBuy\tPrice\nEggs\t1 dozen\t$2.00\nRice\t1 bag\t$3.50`);
  check('paste preview counts what it found', /3 targets, 7 days/.test(await page.getByTestId('plan-preview').innerText()));
  await page.getByTestId('plan-save').click();
  await page.getByTestId('plan-today').waitFor();
  check('saved plan shows today', await page.getByTestId('plan-today').getByText('Bench press').first().isVisible());
  check('grocery total is added up', (await page.getByTestId('plan-grocery-total').innerText()).includes('5.50'));
  await page.getByTestId('plan-today').getByRole('button', { name: /^Log/ }).first().click();
  await page.getByTestId('plan-screen').waitFor({ state: 'detached' });
  check('"Log" from the plan fills in Log a set', (await page.getByTestId('picked-exercise').innerText()) === 'Bench Press');
  check('Gym shows today from the plan', await page.getByTestId('gym-plan').isVisible());
  await page.reload();
  await page.getByTitle('Switch profile').waitFor().catch(() => {});
  if (await page.getByPlaceholder('Password', { exact: true }).isVisible().catch(() => false)) {
    await page.getByPlaceholder('Password', { exact: true }).fill('pw1');
    await page.keyboard.press('Enter');
  }
  await page.getByTestId('home-plan').waitFor({ timeout: 8000 }).catch(() => {});
  check('plan is saved and shows on Home', await page.getByTestId('home-plan').isVisible());
  await shot(page, '3-home-plan');

  check('no page errors', errors.length === 0 || (console.log(errors), false));
} catch (e) {
  console.log('  FAIL threw: ' + e.message); failures++;
} finally {
  await browser.close(); server.close();
}
console.log(failures ? `\n${failures} failure(s)` : '\nall gym e2e checks passed');
process.exit(failures ? 1 : 0);
