// Cobble on Home in 3D: hold him to finish the next habit, he talks and cheers, "Share today"
// appears when the day is done, a tap still opens Me (where forms can be tried on), and he
// spots you in Gym after a set. Run: npm run build && node test/e2e/cobble.e2e.mjs
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('dist', 0);
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));

try {
  await page.goto(server.url);
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill('Cobble Test');
  await page.getByPlaceholder('Password', { exact: true }).fill('demo-pass-123');
  await page.getByPlaceholder('Confirm password').fill('demo-pass-123');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTestId('guide-tour').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Skip' }).click();

  console.log('\n--- A brand-new Home ---');
  check('Cobble asks for a habit first', /Add a habit/.test(await page.getByTestId('cobble-say').innerText()));
  check('he is drawn small while the habit picker is open', await page.getByTestId('open-me').evaluate(b => b.classList.contains('compact')));
  check('he is one character (only one layer counts as him)', (await page.locator('[data-testid=home-hero] .mascot').count()) === 1);

  await page.getByRole('button', { name: 'Add habit: Drink a glass of water' }).click();
  await page.getByRole('button', { name: /^Add habit: / }).first().click();
  const say = await page.getByTestId('cobble-say').innerText();
  check('with habits, he says which one holding him finishes', /^Hold me to finish “.+”\.$/.test(say));

  console.log('\n--- Hold him ---');
  const hero = page.getByTestId('open-me');
  const box = await hero.boundingBox();
  const hold = async ms => { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); };
  await hold(500);
  await page.waitForTimeout(700);
  check('letting go halfway does not finish a habit', /0\/2 habits done today/.test(await page.getByTestId('home-today').innerText()));
  check('...does not open Me either', (await page.getByRole('button', { name: 'Close Me' }).count()) === 0);
  check('...and he says to hold longer', /Hold me a bit longer/.test(await page.getByTestId('cobble-say').innerText()));
  await page.waitForTimeout(800);
  await hold(1100);
  await page.waitForTimeout(200);
  check('holding him finishes the next habit', /1\/2 habits done today/.test(await page.getByTestId('home-today').innerText()));
  check('he cheers: happy face', (await page.locator('[data-testid=home-hero] .mascot').getAttribute('data-mood')) === 'happy');
  check('he says what you just did', /: done!/.test(await page.getByTestId('cobble-say').innerText()));
  await page.waitForTimeout(900);
  check('Me did not open after a hold', (await page.getByRole('button', { name: 'Close Me' }).count()) === 0);
  check('no "Share today" until the day is done', (await page.getByTestId('share-today').count()) === 0);

  const box2 = await hero.boundingBox();
  await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2); await page.mouse.down(); await page.waitForTimeout(1100); await page.mouse.up();
  await page.waitForTimeout(300);
  check('holding again finishes the last one', /2\/2 habits done today/.test(await page.getByTestId('home-today').innerText()));
  check('he says the day is done', /All done/.test(await page.getByTestId('cobble-say').innerText()));
  check('"Share today" appears', await page.getByTestId('share-today').isVisible());
  check('with nothing left, holding him is off (no gold ring)', await hero.evaluate(b => !b.classList.contains('holding')));

  console.log('\n--- Tap him ---');
  await page.waitForTimeout(800);   // a release right after a hold is ignored on purpose
  await hero.click();
  await page.getByTestId('friend-card').waitFor({ timeout: 4000 });
  check('a tap still opens Me', await page.getByTestId('friend-card').isVisible());
  await page.getByTestId('try-on').nth(3).click();
  check('tapping a later form tries it on, with how far away it is', /Trying on .+ day \d+, \d+ days from now\./.test(await page.getByTestId('try-on-note').innerText()));
  await page.getByRole('button', { name: 'Back to today' }).click();
  check('"Back to today" puts his real form back', (await page.getByTestId('try-on-note').count()) === 0);
  await page.getByRole('button', { name: 'Close Me' }).click();

  console.log('\n--- Gym ---');
  await page.locator('nav button', { hasText: 'Gym' }).last().click();
  await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  await page.getByTestId('gym-book').waitFor({ timeout: 8000 });
  await page.getByLabel('Search the Gym book').fill('romanian');
  await page.locator('[data-slug="romanian-deadlift"]').click();
  await page.getByRole('button', { name: 'Log this exercise' }).click();
  await page.getByLabel('lb', { exact: true }).fill('135');
  await page.getByRole('button', { name: 'Add lift' }).click();
  await page.waitForTimeout(300);
  check('after a set, Cobble spots you in the corner', await page.getByTestId('gym-spotter').isVisible().catch(() => false));

  check('no page errors', errors.length === 0);
  if (errors.length) console.log(errors);
} catch (e) {
  check('test crashed: ' + e.message.split('\n')[0], false);
}
await browser.close();
server.close?.();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall Cobble checks passed');
process.exit(failures ? 1 : 0);
