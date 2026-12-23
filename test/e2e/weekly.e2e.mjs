/* Browser checks for weekly targets ("Gym 4 times a week").
   Run with:  npm run test:e2e   (it builds first, then serves dist/) */
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('dist', 0);
const BASE = server.url;
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});

const pad = n => String(n).padStart(2, '0');
const localDay = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nav = async (page, label) => {
  await page.locator('button', { hasText: label }).last().click();
  await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
};
async function createProfile(page, name, pw) {
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill(name);
  await page.getByPlaceholder('Password', { exact: true }).fill(pw);
  await page.getByPlaceholder('Confirm password').fill(pw);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTitle('Switch profile').waitFor();
  await page.getByTestId('guide-tour').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByTestId('guide').waitFor({ state: 'detached' });
}
const row = (page, name) => page.getByTestId('habit-row').filter({ hasText: name });

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE);
  await createProfile(page, 'Weeks', 'pw');
  await nav(page, 'Routine');
  await page.getByRole('button', { name: 'Got it' }).click().catch(() => {});

  console.log('\n--- Make "Gym 4 times a week" ---');
  check('new habits are "Every day" unless you choose otherwise', (await page.getByRole('button', { name: 'Every day' }).getAttribute('aria-pressed')) === 'true');
  await page.getByPlaceholder('New habit').fill('Gym');
  await page.getByRole('button', { name: 'Some days a week' }).click();
  await page.getByRole('button', { name: 'More times a week' }).click(); // 3 → 4
  check('the stepper reads "4 times a week"', /4 times a week/.test(await page.getByTestId('target-stepper').innerText()));
  await page.getByRole('button', { name: 'Add habit' }).click();
  check('the form goes back to "Every day" for the next habit', (await page.getByRole('button', { name: 'Every day' }).getAttribute('aria-pressed')) === 'true');
  await page.getByPlaceholder('New habit').fill('Water');
  await page.getByRole('button', { name: 'Add habit' }).click();

  const gym = row(page, 'Gym');
  check('the weekly habit shows "0 of 4 this week"', /0 of 4 this week/.test(await gym.getByTestId('weekly-line').innerText()));
  check('its chip says "4× a week"', await gym.getByText('4× a week').isVisible());
  check('a daily habit has no weekly line', (await row(page, 'Water').getByTestId('weekly-line').count()) === 0);

  console.log('\n--- Tick it and watch the dots ---');
  await gym.getByRole('button', { name: /Gym/, pressed: false }).first().click();
  check('ticking today adds one: "1 of 4"', /1 of 4 this week/.test(await gym.getByTestId('weekly-line').innerText()));
  check('the status is a word with an icon, not colour alone', /On track|Needs today|Every day left|Fresh start Monday/.test(await gym.getByTestId('weekly-status').innerText()));

  console.log('\n--- Turn an existing habit weekly, and back ---');
  await row(page, 'Water').getByLabel('How often: Water').selectOption('2');
  check('Water can become 2 times a week', /of 2 this week/.test(await row(page, 'Water').getByTestId('weekly-line').innerText()));
  await row(page, 'Water').getByLabel('How often: Water').selectOption('0');
  check('…and back to every day', (await row(page, 'Water').getByTestId('weekly-line').count()) === 0);

  console.log('\n--- Hitting the target celebrates once and persists ---');
  // Put 3 earlier ticks in this week straight into storage (today is ticked already).
  await page.waitForTimeout(800);
  const monday = await page.evaluate(() => { const d = new Date(); const back = (d.getDay() + 6) % 7; d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const today = localDay(0);
  await page.evaluate(({ monday, today }) => {
    const all = JSON.parse(localStorage.getItem('ops-log:__all__'));
    const r = JSON.parse(all['p:Weeks:routine-data']);
    const gym = r.habits.find(h => h.name === 'Gym');
    // Untick today, add 3 other days this week (or earlier days of last week if it's Monday).
    for (const d of Object.keys(r.logs)) r.logs[d] = r.logs[d].filter(id => id !== gym.id);
    const days = [];
    for (let i = 0; i < 7 && days.length < 3; i++) {
      const dt = new Date(monday + 'T12:00:00'); dt.setDate(dt.getDate() + i);
      const s = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      if (s !== today) days.push(s);
    }
    for (const d of days) r.logs[d] = [...(r.logs[d] || []), gym.id];
    all['p:Weeks:routine-data'] = JSON.stringify(r);
    localStorage.setItem('ops-log:__all__', JSON.stringify(all));
  }, { monday, today });
  await page.reload();
  await nav(page, 'Routine');
  const before = await row(page, 'Gym').getByTestId('weekly-line').innerText();
  const doneBefore = Number((before.match(/(\d) of 4/) || [])[1]);
  // Only meaningful when 3 of this week's other days are in the past or future of this week.
  await row(page, 'Gym').getByRole('button', { name: /Gym/, pressed: false }).first().click();
  await page.waitForTimeout(300);
  const after = await row(page, 'Gym').getByTestId('weekly-line').innerText();
  check('the fourth tick makes it "4 of 4"', doneBefore === 3 && /4 of 4 this week/.test(after));
  check('…and the status says Done', /Done/.test(await row(page, 'Gym').getByTestId('weekly-status').innerText()));
  check('a "Weekly target hit" message appears', await page.getByText(/Weekly target hit: Gym 4 of 4/).isVisible());
  await row(page, 'Gym').getByRole('button', { name: /Gym/, pressed: true }).first().click();
  await page.waitForTimeout(5500);
  await row(page, 'Gym').getByRole('button', { name: /Gym/, pressed: false }).first().click();
  await page.waitForTimeout(300);
  check('untick and tick again: no second celebration this week', !(await page.getByText(/Weekly target hit/).isVisible()));
  await page.waitForTimeout(800);
  await page.reload();
  await nav(page, 'Routine');
  check('after a reload it still says 4 of 4', /4 of 4 this week/.test(await row(page, 'Gym').getByTestId('weekly-line').innerText()));

  console.log('\n--- Small phone ---');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(200);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1
    || [...document.querySelectorAll('[data-testid="habit-row"] *')].some(el => el.getBoundingClientRect().right > window.innerWidth + 1));
  check('nothing in the habit rows sticks out on a 320px phone', !overflow);
  check('no JavaScript errors', errors.length === 0);
  await ctx.close();
} catch (e) {
  console.log('  FAIL test crashed: ' + e.message.split('\n')[0]);
  failures++;
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall weekly-target e2e checks passed');
process.exit(failures ? 1 : 0);
