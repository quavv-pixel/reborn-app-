/* Browser checks for round-2 first-win work: the starter chips, the first-tick
   toast, the Welcome back card, "Best" next to the flame, motion (and Reduce
   motion), and the weekly habit row staying on one line at 360px.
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
// Edit a profile's routine straight in storage (then reload to pick it up).
async function editRoutine(page, profile, fn) {
  await page.waitForTimeout(800);
  await page.evaluate(({ profile, src }) => {
    const all = JSON.parse(localStorage.getItem('ops-log:__all__'));
    const key = `p:${profile}:routine-data`;
    const r = JSON.parse(all[key]);
    new Function('r', src)(r);
    all[key] = JSON.stringify(r);
    localStorage.setItem('ops-log:__all__', JSON.stringify(all));
  }, { profile, src: fn });
  await page.reload();
}

try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE);
  await createProfile(page, 'Sam Rivers', 'pw');
  await page.getByRole('button', { name: 'Got it' }).click().catch(() => {});

  console.log('\n--- First win: pick 3 easy ones ---');
  const starters = page.getByTestId('starters');
  check('the card has the agreed title and subtitle', /Pick 3 easy ones to start/.test(await starters.innerText())
    && /Small is fine\. Tap to add\. You can rename or delete them any time\./.test(await starters.innerText()));
  check('7 chips, each at least 44px tall', (await page.getByTestId('starter-chip').count()) === 7
    && (await page.getByTestId('starter-chip').evaluateAll(els => els.every(e => e.getBoundingClientRect().height >= 44))));
  for (const n of ['Drink a glass of water', 'Walk for 10 minutes', 'Read 10 pages']) await page.getByRole('button', { name: `Add habit: ${n}` }).click();
  check('3 picks: "3 of 3 added" and 3 habits on Home', /3 of 3 added/.test(await page.getByTestId('starters-count').innerText())
    && (await page.getByTestId('home-today').locator('li').count()) === 3);
  await page.getByRole('button', { name: 'Add habit: Make my bed' }).click();
  check('a 4th pick is allowed: "4 added"', /^4 added/.test(await page.getByTestId('starters-count').innerText()));
  await page.getByRole('button', { name: 'Added: Make my bed' }).click();
  await page.getByRole('button', { name: 'Add my own instead' }).click();
  await page.getByPlaceholder('New habit').waitFor({ timeout: 5000 });
  check('"Add my own instead" goes to Routine', true);
  await nav(page, 'Home');
  check('back on Home the card has gone and the gentle line is there', (await page.getByTestId('starters').count()) === 0
    && /Nice\. Tap the circle when you’ve done it and watch the ring move\./.test(await page.getByTestId('first-habit-hint').innerText()));
  await page.getByRole('button', { name: 'Done today: Drink a glass of water' }).click();
  await page.getByTestId('first-tick-toast').waitFor({ timeout: 3000 });
  // The big "days shown up" number on Your week must move without a reload
  // (it used to stay at 0: Motion's mini animate can't count numbers).
  await page.waitForTimeout(1500);
  check('Your week: the big number goes to 1 right after the first tick (no reload)',
    (await page.getByTestId('week-days-shown').locator('span').first().innerText()).trim() === '1');
  check('the first tick shows "First one done. Your ring just moved."', /First one done\. Your ring just moved\./.test(await page.getByTestId('first-tick-toast').innerText()));
  check('the ring reads 33% after one of three', await page.getByRole('img', { name: '33% of today done' }).isVisible());
  // A brand-new person has no gym plan: never tell them "Rest day on your plan".
  const gymRow = await page.getByTestId('home-gym').innerText();
  check('Home gym row: no "Rest day on your plan" when there is no plan', !/Rest day on your plan/.test(gymRow));
  check('Home gym row: says there is no plan yet', /No gym plan yet/.test(gymRow));
  // What the eye sees, not just the screen-reader label (the painted % used to stay at 0%).
  check('the ring SHOWS 33% on screen (painted number, not only the label)',
    await page.getByRole('img', { name: '33% of today done' }).first()
      .evaluate(el => /\b33%/.test((el.parentElement || el).textContent)));
  await page.waitForTimeout(4400);
  check('the toast goes away by itself after 4 seconds', (await page.getByTestId('first-tick-toast').count()) === 0);
  await page.getByRole('button', { name: 'Done today: Drink a glass of water' }).click();
  await page.getByRole('button', { name: 'Done today: Drink a glass of water' }).click();
  check('it only shows once', (await page.getByTestId('first-tick-toast').count()) === 0);

  console.log('\n--- Motion ---');
  await page.waitForTimeout(2600); // Motion loads quietly in the background
  const tickBtn = n => page.getByRole('button', { name: n });
  const anims = n => tickBtn(n).evaluate(b => b.querySelector('span').getAnimations().length);
  await page.getByRole('button', { name: 'Done today: Walk for 10 minutes' }).click();
  check('a tick pops (an animation runs on the circle)', (await anims('Done today: Walk for 10 minutes')) > 0);
  await page.waitForTimeout(600);
  check('…and the pop is over within 0.6 s', (await anims('Done today: Walk for 10 minutes')) === 0);
  await nav(page, 'Routine');
  await page.waitForTimeout(100);
  // Someone who set "Reduce motion" on their phone gets no animation at all.
  const calm = await browser.newContext({ viewport: { width: 360, height: 780 }, reducedMotion: 'reduce' });
  const rm = await calm.newPage();
  await rm.goto(BASE);
  await createProfile(rm, 'Calm Cat', 'pw');
  await rm.getByRole('button', { name: 'Add habit: Make my bed' }).click();
  await rm.waitForTimeout(2600);
  await rm.getByRole('button', { name: 'Done today: Make my bed' }).click();
  check('with "Reduce motion" nothing animates on a tick', (await rm.getByTestId('home-today').evaluate(el => el.getAnimations({ subtree: true }).length)) === 0);
  await nav(rm, 'Routine');
  check('…nor on a tab change', (await rm.locator('main').evaluate(el => el.getAnimations({ subtree: true }).length)) === 0);
  await calm.close();

  console.log('\n--- Best streak next to the flame ---');
  await nav(page, 'Routine');
  await editRoutine(page, 'Sam Rivers', `
    const h = r.habits.find(x => x.name === 'Read 10 pages');
    const d = n => { const t = new Date(); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
    for (const k of Object.keys(r.logs)) r.logs[k] = r.logs[k].filter(id => id !== h.id);
    // a 5-day run that ended 3 days ago, so the flame is out but the record stays
    for (let i = 8; i >= 4; i--) r.logs[d(-i)] = [...(r.logs[d(-i)] || []), h.id];
  `);
  await nav(page, 'Routine');
  const reads = row(page, 'Read 10 pages');
  const text = await reads.getByTestId('streak-badge').innerText();
  check('flame hidden when the run is over, "Best 5" stays', /Best 5/.test(text) && !/🔥/.test(text));
  check('the screen-reader text says it in words', (await reads.getByTestId('streak-badge').getAttribute('aria-label')) === 'No current streak. Best streak 5 days.');

  console.log('\n--- Welcome back ---');
  // Nothing ticked for 3 days => the card shows on Home.
  await editRoutine(page, 'Sam Rivers', `
    const d = n => { const t = new Date(); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
    delete r.logs[d(0)];
  `);
  await nav(page, 'Home');
  const wb = page.getByTestId('welcome-back');
  await wb.waitFor({ timeout: 4000 });
  check('title uses the first name', /Welcome back, Sam\./.test(await wb.innerText()));
  check('best run of 5 days is named kindly', /Your best run was 5 days\. That’s still yours\. Today can be day 1 of the next one\./.test(await wb.innerText()));
  // Measured after the layout settles: a button caught mid-press is drawn at
  // 96% (42px), and the tab still sliding in has moved its children, so a
  // single instant reading can be short on a slow machine. Poll, then report
  // the real numbers if it is still wrong.
  const btnSizes = async () => wb.getByRole('button').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().height)));
  let sizes = await btnSizes();
  for (let i = 0; i < 20 && !(sizes.length === 2 && sizes.every(h => h >= 44)); i++) {
    await page.waitForTimeout(100);
    sizes = await btnSizes();
  }
  check(`it is a calm status card with two 44px buttons (heights: ${sizes.join(', ') || 'none'})`,
    (await wb.getAttribute('role')) === 'status' && sizes.length === 2 && sizes.every(h => h >= 44));
  await wb.getByRole('button', { name: 'Tick one now' }).click();
  check('"Tick one now" keeps the card and scrolls to Today', await page.getByTestId('home-today').isVisible());
  await wb.getByRole('button', { name: 'Dismiss' }).click();
  check('Dismiss hides it', (await page.getByTestId('welcome-back').count()) === 0);
  await page.reload();
  await nav(page, 'Home');
  check('…for the rest of the day (still gone after a reload)', (await page.getByTestId('welcome-back').count()) === 0);

  console.log('\n--- Weekly habit row on a 360px phone ---');
  await nav(page, 'Routine');
  await page.getByPlaceholder('New habit').fill('Gym');
  await page.getByRole('button', { name: 'Some days a week' }).click();
  await page.getByRole('button', { name: 'Add habit' }).click();
  for (const name of ['Gym', 'Read 10 pages']) {
    const controls = row(page, name).getByTestId('habit-controls');
    const lines = await controls.evaluate(el => new Set([...el.children].filter(c => c.getBoundingClientRect().width > 0)
      .map(c => Math.round((c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2) / 10))).size);
    check(`${name}: Skip / How often / Time / Past days fit on one line at 360px`, lines === 1);
    // Delete now sits at the end of the top line (next to the name) so "Past days" has room to be a word.
    check(`${name}: Past days and Delete are still 44px tap targets`, await row(page, name).evaluate(el =>
      [...el.querySelectorAll('button[aria-label^="History"], button[aria-label^="Delete"]')].length === 2
      && [...el.querySelectorAll('button[aria-label^="History"], button[aria-label^="Delete"]')].every(b => b.getBoundingClientRect().width >= 44 && b.getBoundingClientRect().height >= 44)));
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check('nothing sticks out sideways', !overflow);
  check('no JavaScript errors', errors.length === 0);
  await ctx.close();
} catch (e) {
  console.log('  FAIL test crashed: ' + e.message.split('\n')[0]);
  failures++;
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall first-win e2e checks passed');
process.exit(failures ? 1 : 0);
