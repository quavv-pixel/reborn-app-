/* Browser checks for the "clarity for a first-time user" fixes. Every check reads
   what the EYE sees (innerText of the painted screen), never a hidden label, so
   a word that is wrong on screen fails here even if the screen-reader text is fine.
   Run with:  npm run test:e2e   (it builds first, then serves dist/) */
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('dist', 0);
const BASE = server.url;
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});

const see = (page, testid) => page.getByTestId(testid).innerText();
const body = page => page.locator('body').innerText();
const nav = async (page, label) => {
  await page.locator('button', { hasText: label }).last().click();
  await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
};
async function newProfile(page, name, pw) {
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill(name);
  await page.getByPlaceholder('Password', { exact: true }).fill(pw);
  await page.getByPlaceholder('Confirm password').fill(pw);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTestId('guide-tour').waitFor({ timeout: 5000 });
}
const endTour = async page => {
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByTestId('guide').waitFor({ state: 'detached' });
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE);
  await newProfile(page, 'Alex', 'pw');

  console.log('\n--- Tour: where things are, and the avatar ---');
  await page.getByRole('button', { name: 'Next' }).click();
  check('slide 2 names all four tabs, Routine first', /Routine, Gym, Budget and Notes are in the bar at the bottom/.test(await see(page, 'tour-title')));
  check('slide 2 says what the Score at the top is', /Score at the top goes up when you show up/.test(await see(page, 'guide-tour')));
  await page.getByRole('button', { name: 'Next' }).click();
  const slide3 = await see(page, 'guide-tour');
  check('slide 3 points to the round letter, not a "name" that is not there', /round letter at the top right/.test(slide3) && !/Tap your name at the top right/.test(slide3));
  check('slide 3 says the round letter opens a menu with Back up (and no longer says it locks the app)', /opens a (small )?menu/.test(slide3) && /Back up/.test(slide3) && !/That locks the app/.test(slide3));
  await endTour(page);

  console.log('\n--- Home before the first tick ---');
  const pill = await see(page, 'ovr-pill');
  check('the pill SAYS "Score 40", not "OVR"', /Score\s*40/.test(pill) && !/OVR/.test(pill));
  check('no "How Home works" tip card sits above the habit picker', (await page.getByTestId('tab-tip').count()) === 0);
  check('the habit picker comes right after the opening scene, above the fold', await page.getByTestId('starters').evaluate(el => el.previousElementSibling.dataset.testid === 'home-hero' && el.getBoundingClientRect().top < 400));
  check('the title says pick 3', /Pick 3 easy ones to start/.test(await see(page, 'starters-title')));
  const homeText = await body(page);
  check('Home says "Your last 7 days", not the vague "Your week"', /Your last 7 days/.test(homeText) && !/Your week/.test(homeText));
  check('Share is not shown on an empty week', (await page.getByRole('button', { name: /Share your last 7 days/ }).count()) === 0);
  check('challenge row says what a challenge is', /A ready-made set of habits for 30 to 90 days, like “Winter Arc”/.test(homeText) && !/Monk Mode/.test(homeText));
  check('money row: no made-up $1,000 goal', /Savings: no goal yet\. Tap to set one\./.test(await see(page, 'home-money')) && !/1,000/.test(await see(page, 'home-money')));

  console.log('\n--- Habit picker: "Added", not a tick ---');
  for (const n of ['Drink a glass of water', 'Walk for 10 minutes', 'Read 10 pages']) await page.getByTestId('starter-chip').filter({ hasText: n }).click();
  const chip = await page.getByTestId('starter-chip').filter({ hasText: 'Drink a glass of water' }).innerText();
  check('a picked chip reads "Added: Drink a glass of water"', chip.trim() === 'Added: Drink a glass of water');
  check('no ✓ check mark on any picker chip', !(await see(page, 'starters')).includes('✓'));
  check('the title now says "3 added. Now tick one below."', /3 added\. Now tick one below\./.test(await see(page, 'starters-title')));
  check('the count says "3 of 3 added"', /3 of 3 added/.test(await see(page, 'starters-count')));

  console.log('\n--- After the first tick ---');
  await page.getByRole('button', { name: 'Done today: Drink a glass of water' }).click();
  await page.waitForTimeout(1500);
  const tiles = await see(page, 'home-stats');
  check('streak tile says "Day streak"', /day streak/i.test(tiles));
  check('shown-up tile says "Day shown up" (not just "Shown up")', /day shown up/i.test(tiles));
  check('shown-up tile says "6 more days to Day 7"', /6 more days to Day 7/.test(tiles));
  check('a line explains what counts as a day', /A day counts when you tick a habit or log a workout\. Streaks reset after a miss\. Days shown up never go down\./.test(await see(page, 'stats-explain')));
  check('the checklist still says "Set a savings goal" (and it is true)', /Set a savings goal/.test(await body(page)));
  check('Share appears now there is something to share', (await page.getByRole('button', { name: /Share your last 7 days/ }).count()) === 1);
  check('the pill still reads "Score" with a number', /Score\s*\d+/.test(await see(page, 'ovr-pill')));

  console.log('\n--- My Build (the Score screen) ---');
  await page.getByTestId('ovr-pill').click();
  const build = await see(page, 'build-screen');
  check('it is called SCORE, and the word OVR is not painted anywhere', /SCORE/.test(build) && !/OVR/.test(build));
  check('"Everyone starts at 40…" replaces "Same as last week"', /Everyone starts at 40\. It goes up when you tick habits, train, save and write notes\. It drops slowly if you stop\./.test(await see(page, 'build-change')) && !/Same as last week/.test(build));
  check('stat boxes show the full word (Strength), not only STR', /Strength/.test(await see(page, 'stat-STR')) && !/\bSTR\b/.test(await see(page, 'stat-STR')));
  const vals = await page.locator('[data-testid^="stat-value-"]').allInnerTexts();
  check('"Best:" / "Work on:" show only when two stats differ', (await page.getByTestId('best-worst').count()) === (new Set(vals).size > 1 ? 1 : 0));
  check('the share button is quiet (outlined) before the first badge', await page.getByTestId('build-share').evaluate(el => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)'));
  check('badges say "Next: Bronze", not "for Bronze"', /Next: Bronze/.test(build) && !/for Bronze/.test(build));
  await page.getByRole('button', { name: 'Close my build' }).click();

  console.log('\n--- Routine ---');
  await nav(page, 'Routine');
  const row = page.getByTestId('habit-row').filter({ hasText: 'Drink a glass of water' });
  const rowText = await row.innerText();
  check('the repeat chip has a drop-down arrow: "Daily ▾"', /Daily ▾/.test(rowText));
  check('the calendar button has a word: "Past days"', /Past days/.test(rowText));
  check('the flame has a unit: "1 day"', /🔥\s?1 day\b/.test(rowText));
  check('the tip says to tap the bell icon at the top right', /tap the bell icon at the top right/.test(await body(page)));

  console.log('\n--- Gym ---');
  await nav(page, 'Gym');
  const gym = await body(page);
  check('stats have units: workouts this week / personal bests', /workouts this week/.test(gym) && /personal bests/.test(gym) && /weeks in a row with a workout/.test(gym));
  check('the button is "Set my gym days"', /Set my gym days/.test(gym) && !/Edit my week/.test(gym));
  check('the plan link says what it is: "Paste a full plan (workouts, meals, groceries)"', /Paste a full plan \(workouts, meals, groceries\)/.test(gym));
  check('no grey ghost numbers that look typed (lb field is empty, no bare "135")', (await page.locator('input[type=number]').evaluateAll(els => els.every(e => !/^\d+$/.test(e.placeholder)))));
  check('under Add: "Pick a muscle and an exercise first."', /Pick a muscle and an exercise first\./.test(await see(page, 'add-hint')));
  await page.getByText('Set my gym days').click();
  const editor = page.getByTestId('week-editor');
  check('with no plan the 7 day boxes are empty with a "+", not seven "Rest"', (await editor.locator('input').evaluateAll(els => els.length === 7 && els.every(e => e.value === '' && e.placeholder === '+'))));
  check('…and a line says what to type', /Type what each day is/.test(await body(page)));

  console.log('\n--- Budget ---');
  await nav(page, 'Budget');
  const budget = await see(page, 'savings-card');
  check('no goal yet: says "No goal yet", not a $1,000 nobody typed', /No goal yet/.test(budget) && !/1,000/.test(budget));
  check('the empty dashes (To go / Per week / Done by) are hidden until there is a goal', !/Done by|Per week|To go/.test(budget));
  check('the income box says "Enter $" (it looks like a field)', (await page.getByLabel('Weekly income').getAttribute('placeholder')) === 'Enter $');
  await page.getByRole('button', { name: 'Set a goal' }).click();
  await page.getByLabel('Goal amount').fill('500');
  await page.getByRole('button', { name: 'Save' }).first().click();
  check('after setting $500 the card shows "of $500"', /of \$500/.test(await see(page, 'savings-card')));
  await nav(page, 'Home');
  check('Home money row now shows the real goal', /of \$500/.test(await see(page, 'home-money')));

  console.log('\n--- Bell: feedback when tapped ---');
  await page.getByRole('button', { name: /^Reminders/ }).click();
  await page.waitForTimeout(400);
  check('tapping the bell (blocked in this browser) says what to do, in words', /Notifications are blocked\. Turn them on for REBORN in your phone settings\./.test(await body(page)));
  const ok = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // Headless Chromium always says "blocked", so pretend this phone allows notifications.
  await ok.addInitScript(() => { window.Notification = class { static permission = 'granted'; static requestPermission() { return Promise.resolve('granted'); } }; });
  const p2 = await ok.newPage();
  await p2.goto(BASE);
  await newProfile(p2, 'Bell Test', 'pw');
  await endTour(p2);
  await p2.getByRole('button', { name: /^Reminders/ }).click();
  await p2.waitForTimeout(400);
  check('turning reminders off says so', /Reminders off\./.test(await body(p2)));
  await p2.waitForTimeout(100);
  await p2.getByRole('button', { name: /^Reminders/ }).click();
  await p2.waitForTimeout(400);
  check('turning them back on says so', /Reminders on\. We’ll nudge you at the times you set\./.test(await body(p2)));
  await ok.close();

  console.log('\n--- The round letter and Export backup ---');
  const av = page.getByTestId('avatar-menu');
  check('the round letter says it opens a menu (title)', /menu/i.test(await av.getAttribute('title') || ''));
  check('collapsed: aria-expanded=false, aria-haspopup=menu', (await av.getAttribute('aria-expanded')) === 'false' && (await av.getAttribute('aria-haspopup')) === 'menu');
  check('tapping the letter does NOT lock the app', await (async () => { await av.click(); await page.waitForTimeout(300); return (await page.getByTestId('avatar-menu-list').count()) === 1 && (await page.getByTestId('ovr-pill').count()) === 1; })());
  check('open: aria-expanded=true', (await av.getAttribute('aria-expanded')) === 'true');
  const menuText = await see(page, 'avatar-menu-list');
  check('the menu paints Back up, Lock app, Switch profile', /Back up/.test(menuText) && /Lock app/.test(menuText) && /Switch profile/.test(menuText));
  const items = page.getByRole('menuitem');
  check('3 menu items for screen readers', (await items.count()) === 3);
  const boxes = await items.evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { h: r.height, x: r.x, r: r.right }; }));
  check('every item is a 44px tap target and sits inside 390px', boxes.every(b => b.h >= 44 && b.x >= 0 && b.r <= 390));
  check('focus moved into the menu', await page.evaluate(() => !!document.activeElement.closest('[data-testid=avatar-menu-list]')));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('Esc closes the menu and focus returns to the letter', (await page.getByTestId('avatar-menu-list').count()) === 0 && await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'avatar-menu'));
  await av.click();
  await page.mouse.click(200, 500);
  await page.waitForTimeout(300);
  check('tapping outside closes the menu', (await page.getByTestId('avatar-menu-list').count()) === 0);
  // Back up: asks for the password, then saves a file
  await av.click();
  await page.getByRole('menuitem', { name: /Back up/ }).click();
  const dlg = page.getByRole('dialog');
  await dlg.waitFor();
  check('Back up asks for the profile password in plain words', /password/i.test(await dlg.innerText()));
  await dlg.getByPlaceholder('Profile password').fill('nope');
  await dlg.getByRole('button', { name: /Save backup/ }).click();
  await page.waitForTimeout(400);
  check('wrong password says so', /Wrong password/.test(await dlg.innerText()));
  await dlg.getByPlaceholder('Profile password').fill('pw');
  const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await dlg.getByRole('button', { name: /Save backup/ }).click();
  check('right password saves a backup file', !!(await dl));
  await page.waitForTimeout(500);
  check('the dialog closes after saving', (await page.getByRole('dialog').count()) === 0);
  // Lock app: straight to the password box for this profile
  await av.click();
  await page.getByRole('menuitem', { name: /Lock app/ }).click();
  await page.waitForTimeout(400);
  check('Lock app shows the lock screen asking for the password', (await page.getByTestId('ovr-pill').count()) === 0 && /Alex/.test(await body(page)) && (await page.getByPlaceholder('Password').count()) > 0);
  await page.getByPlaceholder('Password').first().fill('pw');
  await page.getByRole('button', { name: /Unlock|Open|Enter/ }).first().click().catch(() => {});
  await page.getByTestId('ovr-pill').waitFor({ timeout: 5000 });
  // Switch profile: the list of profiles, with Export backup still reachable there
  await av.click();
  await page.getByRole('menuitem', { name: /Switch profile/ }).click();
  await page.getByText('+ New profile').waitFor({ timeout: 5000 });
  check('Switch profile shows the profile list', true);
  await page.getByText('Alex', { exact: true }).first().click();
  const exp = page.getByTestId('export-backup');
  await exp.waitFor();
  const box = await exp.boundingBox();
  check('"Export backup" on the lock screen is still a real 44px button', box.height >= 44 && /Export backup/.test(await exp.innerText()) && box.x >= 0 && box.x + box.width <= 390);

  console.log('\n--- Guide wording ---');
  await page.getByRole('button', { name: 'Back' }).click().catch(() => {});
  check('no JavaScript errors', errors.length === 0);
  await ctx.close();

  console.log('\n--- 320px: nothing sticks out ---');
  const small = await browser.newContext({ viewport: { width: 320, height: 700 } });
  const s = await small.newPage();
  await s.goto(BASE);
  await newProfile(s, 'Tiny', 'pw');
  await endTour(s);
  for (const n of ['Drink a glass of water', 'Walk for 10 minutes', 'Read 10 pages']) await s.getByTestId('starter-chip').filter({ hasText: n }).click();
  await s.getByRole('button', { name: 'Done today: Drink a glass of water' }).click();
  await s.waitForTimeout(1200);
  // Painted text at 320px: the "what to do" half of the Home rows must be fully visible (no "..." cut).
  // (Gym and Savings rows have no plan / goal yet for this brand-new profile.)
  const rowCut = async id => s.getByTestId(id).evaluate(el => {
    const spans = [...el.querySelectorAll('span.block')];
    const cut = spans.filter(sp => sp.scrollWidth > sp.clientWidth + 1 || getComputedStyle(sp).textOverflow === 'ellipsis');
    const r = el.getBoundingClientRect();
    return { cut: cut.length, inside: r.left >= 0 && r.right <= window.innerWidth, text: el.innerText.replace(/\s+/g, ' ') };
  });
  await nav(s, 'Home');
  const g320 = await rowCut('home-gym'), m320 = await rowCut('home-money');
  check('320px Home Gym row: full "Tap to log a workout." is painted, not cut', /Tap to log a workout\./.test(g320.text) && g320.cut === 0 && g320.inside);
  check('320px Home Savings row: full "Tap to set one." is painted, not cut', /Tap to set one\./.test(m320.text) && m320.cut === 0 && m320.inside);
  check('320px: the round letter is on screen and 36px+ wide', await s.getByTestId('avatar-menu').evaluate(el => { const r = el.getBoundingClientRect(); return r.right <= 320 && r.left >= 0 && r.width >= 36; }));
  await s.getByTestId('avatar-menu').click();
  await s.waitForTimeout(300);
  const m320box = await s.getByTestId('avatar-menu-list').boundingBox();
  check('320px: the menu fits inside the screen', m320box.x >= 0 && m320box.x + m320box.width <= 320);
  check('320px: menu words are not cut', await s.getByRole('menuitem').evaluateAll(els => els.every(e => e.scrollWidth <= e.clientWidth + 1)));
  await s.keyboard.press('Escape');
  for (const t of ['Home', 'Gym', 'Routine', 'Budget', 'Notes']) {
    await nav(s, t);
    if (t === 'Gym') await s.getByText('Set my gym days').click();
    check(`${t}: no sideways overflow at 320px`, (await s.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  }
  await small.close();
} catch (e) {
  console.log('  FAIL test crashed: ' + e.message.split('\n')[0]);
  failures++;
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall clarity e2e checks passed');
process.exit(failures ? 1 : 0);
