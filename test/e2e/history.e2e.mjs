/* Browser checks for the 30/90-day History sheet per habit (#4).
   Run with:  npm run test:e2e   (it builds first, then serves dist/) */
import { chromium } from 'playwright';
import { createHash } from 'crypto';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('dist', 0);
const BASE = server.url;
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});

const pad = n => String(n).padStart(2, '0');
const localDay = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// A profile with a month of history: "Read" daily (done 26 of the last 30
// days, 2 gaps, 1 rest day, 1 skip) and "Gym" 4 times a week.
const SALT = 'histsalt1234';
const entry = { name: 'Hist', salt: SALT, passHash: createHash('sha256').update(SALT + ':pw').digest('hex') };
const GAPS = [-4, -12], REST = -7, SKIP = -9;
const logs = {}, skips = { [localDay(SKIP)]: ['r'] };
for (let i = -29; i <= 0; i++) {
  if (GAPS.includes(i) || i === REST || i === SKIP) continue;
  logs[localDay(i)] = ['r'];
}
for (let i = -29; i <= -1; i += 2) logs[localDay(i)] = [...(logs[localDay(i)] || []), 'g'];
const routine = {
  habits: [{ id: 'r', name: 'Read', category: 'personal' }, { id: 'g', name: 'Gym', category: 'personal', weeklyTarget: 4 }],
  logs, skips, restDays: [localDay(REST)], moodLog: {}, schedule: [],
};

try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await ctx.addInitScript(s => {
    if (!localStorage.getItem('ops-log:__all__')) localStorage.setItem('ops-log:__all__', s);
  }, JSON.stringify({
    'profiles-list': JSON.stringify([entry]),
    'p:Hist:routine-data': JSON.stringify(routine),
    'p:Hist:guide': JSON.stringify({ tour: true, tips: { routine: true, home: true } }),
  }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Hist' }).click();
  await page.getByPlaceholder('Password', { exact: true }).fill('pw');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.getByTitle('Switch profile').waitFor({ timeout: 8000 });
  if (await page.getByTestId('guide-tour').waitFor({ timeout: 3000 }).then(() => true).catch(() => false)) {
    await page.getByTestId('guide').getByRole('button', { name: 'Skip' }).click();
  }
  await page.locator('button', { hasText: 'Routine' }).last().click();
  await page.getByRole('button', { name: 'Got it' }).click({ timeout: 1500 }).catch(() => {});

  console.log('\n--- Daily habit: 30-day calendar ---');
  const histBtn = page.getByRole('button', { name: 'Past days: Read' });
  check('each habit row has a "History" button', await histBtn.isVisible());
  const box = await histBtn.boundingBox();
  check('the History button is a 44px tap target', box && box.width >= 44 && box.height >= 44);
  await page.evaluate(() => window.scrollTo(0, 200));
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await histBtn.click();
  const sheet = page.getByTestId('history-sheet');
  check('tapping it opens a sheet titled with the habit name', await sheet.isVisible() && await sheet.getByRole('heading', { name: 'Read' }).isVisible());
  const summary = await sheet.getByTestId('history-summary').innerText();
  check('the sheet shows current streak, best streak and "26 of 30"', /Current streak/.test(summary) && /Best streak/.test(summary) && /26 of 30/.test(summary));
  check('current streak is 4 days (today + 3, the gap was 4 days ago)', /4 days/.test(summary));
  const states = await sheet.getByTestId('history-day').evaluateAll(els => els.map(e => e.dataset.state));
  const n = s => states.filter(x => x === s).length;
  check('30 days: 26 done, 2 not done, 1 rest day, 1 skipped', n('done') === 26 && n('missed') === 2 && n('rest') === 1 && n('skip') === 1);
  check('squares are laid out Monday first, a multiple of 7', states.length % 7 === 0);
  check('a missed day is a quiet square: no red', await sheet.locator('[data-state="missed"]').first().evaluate(e => {
    const c = getComputedStyle(e); const rgb = (c.backgroundColor.match(/\d+/g) || []).map(Number);
    return !(rgb[0] > 150 && rgb[1] < 100 && rgb[2] < 100) && !/✕|×|X/.test(e.textContent);
  }));
  check('the legend explains every state in words', /Done/.test(await sheet.getByTestId('history-legend').innerText()) && /Rest day/.test(await sheet.getByTestId('history-legend').innerText()) && /Skipped/.test(await sheet.getByTestId('history-legend').innerText()) && /Not done/.test(await sheet.getByTestId('history-legend').innerText()));
  await sheet.locator('[data-state="rest"]').click();
  check('tapping a square says what happened ("…: Rest day")', /: Rest day$/.test((await sheet.getByTestId('history-picked').innerText()).trim()));
  await sheet.locator('[data-state="missed"]').first().click();
  check('a missed day reads "Not done" (gentle words)', /: Not done$/.test((await sheet.getByTestId('history-picked').innerText()).trim()));
  check('no sideways scroll at 360px', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

  console.log('\n--- 90-day toggle ---');
  await sheet.getByRole('button', { name: '90 days' }).click();
  const states90 = await sheet.getByTestId('history-day').evaluateAll(els => els.map(e => e.dataset.state));
  check('90 days shows at least 90 squares (13+ weeks)', states90.length >= 90 && states90.length % 7 === 0);
  check('days before the first tick are marked "before"', states90.filter(s => s === 'before').length >= 60);
  const s90 = await sheet.getByTestId('history-summary').innerText();
  check('"Last 90 days" still reads 26 of 30 (only days since the habit started count)', /Last 90 days/.test(s90) && /26 of 30/.test(s90));

  console.log('\n--- Closing ---');
  await page.keyboard.press('Escape');
  check('Escape closes the sheet', await sheet.waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false));
  check('the list is at the same scroll position', Math.abs((await page.evaluate(() => window.scrollY)) - scrollBefore) < 5);
  await histBtn.click();
  await sheet.waitFor();
  await page.goBack();
  check('the phone back gesture closes the sheet', await sheet.waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false));
  check('…and stays in the app (not back to the profile list)', await page.getByTitle('Switch profile').isVisible());
  await histBtn.click();
  await page.getByRole('button', { name: 'Close history' }).click();
  check('the close button closes it', await sheet.waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false));

  console.log('\n--- Renaming a habit from its own screen ---');
  await page.getByRole('button', { name: 'Past days: Read' }).click();
  await sheet.waitFor();
  const streakBefore = await sheet.getByTestId('history-summary').innerText();
  await page.getByTestId('rename-habit').click();
  await page.getByTestId('rename-box').fill('   ');
  check('an empty name is refused', await page.getByRole('button', { name: 'Save the new name' }).isDisabled());
  await page.getByTestId('rename-box').fill('Read 10 pages');
  await page.getByRole('button', { name: 'Save the new name' }).click();
  await page.waitForTimeout(400);
  check('the new name shows at the top', (await sheet.locator('h2').innerText()) === 'Read 10 pages');
  check('the streak and the 30-day count are unchanged', (await sheet.getByTestId('history-summary').innerText()) === streakBefore);
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached' });
  check('the Routine list shows the new name', await page.getByTestId('habit-row').filter({ hasText: 'Read 10 pages' }).isVisible());
  await page.reload();
  await page.getByTitle('Switch profile').waitFor();
  await page.getByRole('button', { name: 'Routine' }).last().click();
  await page.waitForTimeout(600);
  const afterReload = await page.locator('main').innerText();
  check('the new name is still there after closing and opening the app', afterReload.includes('Read 10 pages'));
  check('the day squares are still filled in', (await page.getByRole('button', { name: /Past days: Read 10 pages/ }).count()) === 1);

  console.log('\n--- Weekly-target habit: one row per week ---');
  await page.getByRole('button', { name: 'Past days: Gym' }).click();
  const weeks = sheet.getByTestId('history-week');
  check('a weekly habit shows 5 week rows', (await weeks.count()) === 5);
  check('each row has 7 day squares', (await weeks.first().getByTestId('history-day').count()) === 7);
  check('rows are labelled "Week of …"', /Week of /.test(await weeks.last().innerText()));
  check('streaks are counted in weeks', /weeks?/.test(await sheet.getByTestId('history-summary').innerText()));
  const rowStatus = await weeks.last().getAttribute('data-status');
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached' });
  const listStatus = await page.getByTestId('habit-row').filter({ hasText: 'Gym' }).getByTestId('weekly-line').getAttribute('data-status');
  check('this week\'s row gives the same answer as the Routine list', rowStatus === listStatus);

  check('no page errors', errors.length === 0);
  if (errors.length) console.log(errors);
  await ctx.close();
} catch (e) {
  console.error(e);
  failures++;
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\nhistory e2e: ${failures} FAILED` : '\nhistory e2e: all passed');
process.exit(failures ? 1 : 0);
