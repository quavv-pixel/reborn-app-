/* End-to-end UI test: drives the BUILT app in a real headless Chromium the
   way a person would, tab by tab.

   Run with:  npm run test:e2e   (builds first, then serves dist/ itself)

   Why plain Playwright and not @playwright/test: no extra framework or config
   to learn, same style as the other tests in this repo (a list of checks
   that print ok/FAIL). If a check fails, the script exits 1 and CI goes red.

   On a normal machine run `npx playwright install chromium` once first.
   PW_CHROMIUM_PATH lets an environment with a pre-installed browser point
   at it instead. */
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';
import { decryptBackup } from '../../src/lib/backupCrypto.js';

let failures = 0;
const check = (label, cond) => {
  console.log((cond ? '  ok   ' : '  FAIL ') + label);
  if (!cond) failures++;
};

const server = await startStaticServer('dist', 0);
const BASE = server.url;
const browser = await chromium.launch(
  process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
);

// Each browser "context" is a fresh device: its own localStorage, its own
// cookies. That's how we simulate "a new phone" for the backup test.
async function newDevice() {
  const ctx = await browser.newContext({ viewport: { width: 430, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // The safety rules (Content Security Policy) must never block the app itself.
  page.on('console', m => { if (/Content Security Policy|Refused to (load|execute|connect|apply)/i.test(m.text())) errors.push('CSP: ' + m.text()); });
  return { ctx, page, errors };
}

// The Home screen's habit tile reads e.g. "0/1" above "habits done today".
// Home's "Jump to → Routine" row reads e.g. "0/1 habits done today".
const habitTile = page => page.getByText(/^\d+\/\d+ habits done today$/);
const habitCount = async page => (((await habitTile(page).innerText().catch(() => '')).match(/^(\d+\/\d+)/) || [])[1] || '');
// Tabs load on demand now, so wait for the "Loading…" placeholder to go.
const nav = async (page, label) => {
  await page.locator('button', { hasText: label }).last().click();
  await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
};

// A brand-new profile opens on the welcome tour; most checks skip it.
const skipTour = async page => {
  await page.getByTestId('guide-tour').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByTestId('guide').waitFor({ state: 'detached' });
};

async function createProfile(page, name, pw, { keepTour = false } = {}) {
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill(name);
  await page.getByPlaceholder('Password', { exact: true }).fill(pw);
  await page.getByPlaceholder('Confirm password').fill(pw);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTitle('Switch profile').waitFor();
  if (!keepTour) await skipTour(page);
}

// The app writes to storage on a 500ms debounce, so give it a beat before
// reloading or reading storage directly.
const settle = page => page.waitForTimeout(800);

try {
  const A = await newDevice();
  const { page } = A;

  console.log('\n--- Fresh profile ---');
  await page.goto(BASE);
  check('a first visit starts with one small habit', await page.getByText('Start with one small thing.').isVisible());
  check('privacy and terms links are on the first screen',
    (await page.getByRole('link', { name: 'Privacy' }).getAttribute('href')) === '/privacy.html'
    && (await page.getByRole('link', { name: 'Terms' }).getAttribute('href')) === '/terms.html');
  const legal = await fetch(BASE + '/privacy.html').then(r => r.text());
  check('privacy page is built into the site', legal.includes('Privacy Policy'));
  const manifest = await fetch(BASE + '/manifest.json').then(r => r.json());
  const iconTypes = await Promise.all(manifest.icons.map(i => fetch(new URL(i.src, BASE + '/').href).then(r => r.headers.get('content-type'))));
  check('every home-screen icon in the manifest really exists', iconTypes.every(t => t === 'image/png'));
  const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  check('iPhone home-screen icon exists', (await fetch(new URL(touch, BASE + '/').href).then(r => r.headers.get('content-type'))) === 'image/png');
  await createProfile(page, 'Tester', 'pw1', { keepTour: true });

  console.log('\n--- Beginner guide ---');
  await page.getByTestId('guide-tour').waitFor({ timeout: 5000 });
  check('a new profile opens on the welcome tour', /Tick a habit/.test(await page.getByTestId('tour-title').innerText()));
  const titles = [];
  for (let i = 0; i < 10; i++) {
    titles.push(await page.getByTestId('tour-title').innerText());
    const next = page.getByRole('button', { name: 'Next' });
    if (!(await next.count())) break;
    await next.click();
  }
  check('the tour is 3 short cards', titles.length === 3 && /Lift Cobble/i.test(titles[0]) && /Routine, Gym, Budget and Notes/.test(titles[1]) && /stay on this phone/.test(titles[2]));
  await page.getByRole('button', { name: 'Back' }).click();
  check('Back goes to the previous card', /Routine, Gym, Budget and Notes/.test(await page.getByTestId('tour-title').innerText()));
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Let’s go' }).click();
  check('"Let’s go" closes the tour', (await page.getByTestId('guide').count()) === 0);
  check('a brand-new Home shows no tip card (the habit picker is the instruction)', (await page.getByTestId('tab-tip').count()) === 0);
  await nav(page, 'Gym');
  check('each tab has its own tip (Gym)', /How to log a set/.test(await page.getByTestId('tab-tip').innerText()));
  // Two explainer cards stacked above the content was the old behaviour; the
  // tab's own tip comes first and the OVR card waits its turn.
  check('never two explainer cards at once',
    (await page.getByTestId('tab-tip').count()) + (await page.getByTestId('ovr-tip').count()) <= 1);
  await page.getByRole('button', { name: 'Got it' }).click();
  check('"Got it" hides the tip', (await page.getByTestId('tab-tip').count()) === 0);
  await nav(page, 'Routine');
  check('Routine has its own tip too', /How Routine works/.test(await page.getByTestId('tab-tip').innerText()));
  await page.getByRole('button', { name: 'Hide this tip' }).click();
  await nav(page, 'Home');
  await page.getByTestId('guide-button').click();
  await page.getByTestId('guide-help').waitFor();
  check('the ? button opens the guide', await page.getByText('What should I do first?').isVisible());
  await page.getByLabel('Search the guide').fill('yesterday');
  check('the guide can be searched', await page.getByText('I forgot to log yesterday').isVisible()
    && (await page.getByText('How do I write a note?').count()) === 0);
  await page.getByLabel('Search the guide').fill('');
  await page.getByRole('button', { name: 'How do I add a habit?' }).click();
  check('tapping a question shows the answer', await page.getByText(/type it in “New habit”/).isVisible());
  await page.getByRole('button', { name: 'Open Routine →' }).click();
  await page.getByPlaceholder('New habit').waitFor({ timeout: 5000 }).catch(() => {});
  check('"Open Routine" closes the guide on that tab', (await page.getByTestId('guide').count()) === 0
    && await page.getByPlaceholder('New habit').isVisible());
  await page.getByTestId('guide-button').click();
  await page.getByRole('button', { name: 'Take the tour' }).click();
  check('the tour can be replayed from the guide', /Tick a habit/.test(await page.getByTestId('tour-title').innerText()));
  await page.getByRole('button', { name: 'Skip' }).click();
  await settle(page);
  await page.reload();
  await page.getByTitle('Switch profile').waitFor();
  await page.waitForTimeout(500);
  await nav(page, 'Home');
  check('after a reload the tour and hidden tips stay gone', (await page.getByTestId('guide').count()) === 0
    && (await page.getByTestId('tab-tip').count()) === 0);
  check('home shows 0 habits for a brand-new profile (no seeded data)',
    await page.getByTestId('home-today').isVisible() && (await page.getByTestId('home-today').locator('li').count()) === 0);
  check('a new profile with no habits is offered "Pick 3 easy ones to start"', /Pick 3 easy ones to start/.test(await page.getByTestId('starters').innerText())
    && /0 of 3 added/.test(await page.getByTestId('starters-count').innerText()));
  await page.getByRole('button', { name: 'Add habit: Drink a glass of water' }).click();
  check('tapping a chip adds that habit and turns it into an "Added" chip', (await habitCount(page)) === '0/1'
    && /1 of 3 added/.test(await page.getByTestId('starters-count').innerText())
    && (await page.getByRole('button', { name: 'Added: Drink a glass of water' }).getAttribute('aria-pressed')) === 'true');
  await page.getByRole('button', { name: 'Added: Drink a glass of water' }).click();
  check('tapping it again takes it back off', (await page.getByTestId('home-today').locator('li').count()) === 0 && /0 of 3 added/.test(await page.getByTestId('starters-count').innerText()));

  const ovrPill = () => page.getByTestId('ovr-pill');
  check('the Score badge sits next to the profile button', /Score\s*40/.test(await ovrPill().innerText()));

  console.log('\n--- Every tab renders ---');
  for (const t of ['Gym', 'Routine', 'Budget', 'Notes', 'Home']) {
    await nav(page, t);
    await page.waitForTimeout(150);
  }
  check('no JavaScript errors while visiting all 6 tabs', A.errors.length === 0);

  console.log('\n--- Gym: log a lift ---');
  await nav(page, 'Gym');
  const picked = () => page.getByTestId('picked-exercise').innerText().catch(() => '');
  const chip = name => page.getByTestId('exercise-chips').getByRole('button', { name, exact: true });
  const tag = name => page.getByRole('group', { name: 'Muscle groups', exact: true }).getByRole('button', { name, exact: true });
  check('Gym opens on a simple Today card with this week at a glance', await page.getByText('weeks in a row').isVisible());
  await tag('Chest').click();
  await chip('Bench Press').click();
  check('tapping a muscle then an exercise picks it', (await picked()) === 'Bench Press');
  await page.getByLabel('lb', { exact: true }).fill('225');
  await page.getByRole('button', { name: 'Add lift' }).click();
  check("the set shows under Today", (await page.getByTestId('today-sets').innerText()).includes('Bench Press'));
  check('the lift appears under Personal bests', await page.getByText('225 lb').first().isVisible());
  check('"beat last time" hint suggests +5 lb', /Last time: 225 lb .* try 230 lb/.test(await page.getByTestId('beat-last-time').innerText()));
  await page.getByLabel('lb', { exact: true }).fill('235');
  await page.getByRole('button', { name: 'Add lift' }).click();
  await page.getByText(/New personal record/).waitFor({ timeout: 3000 }).catch(() => {});
  check('beating your best shows a personal-record message', await page.getByText(/New personal record/).isVisible());
  check('no "repeat last workout" before there is an earlier workout day', (await page.getByRole('button', { name: /Repeat last workout/ }).count()) === 0);
  check('the record shows under Recent records', /Bench Press: 225 → 235 lb/.test(await page.getByText(/Bench Press: 225/).innerText()));

  console.log('\n--- Real-Life Build ---');
  await ovrPill().click();
  await page.getByTestId('build-screen').waitFor({ timeout: 5000 });
  const str = Number(await page.getByTestId('stat-value-STR').innerText());
  check('tapping OVR opens the Build screen', await page.getByTestId('build-screen').isVisible());
  check('lifting raised Strength above the 40 start', str > 40);
  await page.getByTestId('stat-STR').click();
  check('tapping a stat shows how to raise it', /To raise it: Lift/.test(await page.getByTestId('stat-how').innerText()));
  check('a 235 lb lift earns Gold Plate Club', /GOLD[\s\S]*Plate Club/.test(await page.getByTestId('badge-plate-club').innerText()));
  // The pill is called "Score <n>. Open how it is worked out", so look for the
  // number inside the name rather than at the end of it.
  check('the header OVR matches the card',
    (await ovrPill().getAttribute('aria-label')).includes(`Score ${await page.getByTestId('build-ovr').innerText()}`));
  await page.getByRole('button', { name: 'Close my build' }).click();
  check('Back closes it and you are still on Gym', (await page.getByTestId('build-screen').count()) === 0 && await page.getByTestId('picked-exercise').isVisible());

  console.log('\n--- Gym: sideways swipes never move the page ---');
  const chipsRow = page.getByTestId('exercise-chips');
  await chipsRow.hover();
  await page.mouse.wheel(600, 0);
  await page.waitForTimeout(300);
  const sideways = await page.evaluate(() => ({
    page: document.querySelector('.app-scroll').scrollLeft + window.scrollX + document.documentElement.scrollLeft,
    row: document.querySelector('[data-testid="exercise-chips"]').scrollLeft,
    lockX: getComputedStyle(document.querySelector('.app-scroll')).overflowX,
    rowStops: getComputedStyle(document.querySelector('[data-testid="exercise-chips"]')).overscrollBehaviorX,
  }));
  check('swiping the exercise chips scrolls the chips', sideways.row > 0);
  check('...but the page itself stays put', sideways.page === 0 && sideways.lockX === 'hidden');
  check('swiping past the end of the chips does not drag the page', sideways.rowStops === 'contain');

  console.log('\n--- Gym: muscle group picks the exercises ---');
  await tag('Legs').click();
  const legs = await page.getByTestId('exercise-chips').getByRole('button').allInnerTexts();
  check('tapping Legs shows only leg exercises', legs.includes('Squat') && legs.includes('Hip Thrust') && !legs.includes('Bench Press'));
  check('...and picks the first one for you', (await picked()) === 'Squat');
  await chip('Hip Thrust').click();
  check('tapping an exercise picks it', (await picked()) === 'Hip Thrust');
  await tag('Core').click();
  check('tapping Core switches to core exercises', (await picked()) === 'Plank');
  await tag('Core').click();
  check('tapping the same muscle again goes back to today\'s plan', (await tag('Core').getAttribute('aria-pressed')) === 'false');
  await tag('Chest').click();
  await chip('Bench Press').click();
  check('your last numbers fill in for the picked exercise', (await page.getByLabel('lb', { exact: true }).inputValue()) === '235');
  await tag('Chest').click();
  await page.getByRole('button', { name: 'See all workouts' }).click();
  check('"See all workouts" lists your history', (await page.getByTestId('history').innerText()).includes('Bench Press'));

  console.log('\n--- Gym: cardio is logged in minutes ---');
  await tag('Cardio').click();
  await chip('Incline Walk').click();
  check('cardio asks for minutes, not lb / reps / sets',
    (await page.getByLabel('minutes', { exact: true }).isVisible()) && (await page.getByLabel('lb', { exact: true }).count()) === 0);
  await page.getByLabel('minutes', { exact: true }).fill('25');
  await page.getByLabel('miles', { exact: true }).fill('1.2');
  await page.getByRole('button', { name: 'Add cardio' }).click();
  check('the walk shows as minutes and miles under Today', (await page.getByTestId('today-sets').innerText()).includes('Incline Walk 25 min · 1.2 mi'));
  check('"beat last time" for cardio suggests 2 more minutes', /Last time: 25 min · 1\.2 mi\. Beat it: try 27 min/.test(await page.getByTestId('beat-last-time').innerText()));
  await chip('Burpees').click();
  check('burpees still use reps and sets', await page.getByLabel('lb', { exact: true }).isVisible());
  await tag('Cardio').click();

  console.log('\n--- Gym: log a forgotten set for yesterday ---');
  const todayBefore = await page.getByTestId('today-sets').innerText();
  await page.getByRole('button', { name: /^Log for: Today/ }).click();
  check('the day picker uses in-app buttons (no phone date wheel)',
    await page.getByTestId('day-picker').isVisible() && (await page.locator('input[type=date]').count()) === 0);
  await page.getByRole('group', { name: 'Log for day' }).getByRole('button', { name: 'Yesterday' }).click();
  await tag('Back').click();
  await chip('Barbell Row').click();
  await page.getByLabel('lb', { exact: true }).fill('70');
  await page.getByRole('button', { name: 'Add lift' }).click();
  check('the set is saved for yesterday', /Logging for Yesterday.*1 logged/.test(await page.getByTestId('past-day-banner').innerText())
    && (await page.getByTestId('past-day-sets').innerText()).includes('Barbell Row'));
  check("today's list is unchanged", (await page.getByTestId('today-sets').innerText()) === todayBefore);
  await page.getByRole('button', { name: 'Back to today' }).click();
  check('"Back to today" returns to today', (await page.getByTestId('past-day-banner').count()) === 0
    && await page.getByRole('button', { name: /^Log for: Today/ }).isVisible());
  await tag('Back').click();

  console.log('\n--- Routine: add + tick a habit ---');
  await nav(page, 'Routine');
  await page.getByPlaceholder('New habit').fill('Drink water');
  await page.getByPlaceholder('New habit').press('Enter');
  check('the new habit is listed', await page.getByText('Drink water').first().isVisible());

  console.log('\n--- Habits & reminders are one list ---');
  await page.getByPlaceholder('New habit').fill('Take vitamins');
  await page.getByLabel('Reminder time (optional)').fill('07:30');
  await page.getByPlaceholder('New habit').press('Enter');
  check('a habit can be added with a reminder time',
    (await page.getByLabel('Reminder time for Take vitamins').inputValue()) === '07:30');
  check('timed habits can go to the phone calendar', await page.getByRole('button', { name: /Add to calendar/ }).isVisible());
  await page.getByLabel('Reminder time for Drink water').fill('09:15');
  check('an existing habit can get a reminder time', (await page.getByLabel('Reminder time for Drink water').inputValue()) === '09:15');
  await page.getByLabel('Delete Take vitamins').click();
  check('deleting a habit offers Undo', /Take vitamins.*deleted/.test(await page.getByTestId('habit-undo').innerText()));
  await page.getByTestId('habit-undo').getByRole('button', { name: 'Undo' }).click();
  check('Undo brings the habit back with its reminder time',
    (await page.getByLabel('Reminder time for Take vitamins').inputValue()) === '07:30');
  await page.getByLabel('Delete Take vitamins').click();
  const delBox = await page.getByLabel('Delete Drink water').boundingBox();
  check('delete buttons are big enough to tap (44px)', delBox && delBox.width >= 44 && delBox.height >= 44);
  check('no separate "Daily reminders" list any more', !(await page.getByText('Daily reminders').isVisible()) && !(await page.getByText('Daily schedule').isVisible()));

  console.log('\n--- Streak protection ---');
  await page.getByRole('button', { name: 'Skip today: Drink water' }).click();
  check('a habit can be skipped for today', await page.getByRole('button', { name: 'Undo skip: Drink water' }).isVisible());
  await page.getByRole('button', { name: 'Undo skip: Drink water' }).click();
  await page.getByRole('button', { name: /Take a rest day/ }).click();
  check('a rest day can be turned on', await page.getByRole('button', { name: /Rest day today/ }).isVisible());
  check('on a rest day there is nothing to skip', (await page.getByRole('button', { name: /^Skip today/ }).count()) === 0);
  await page.getByRole('button', { name: /Rest day today/ }).click();

  console.log('\n--- Challenges ---');
  await page.getByRole('button', { name: 'Start a challenge' }).click();
  await page.getByRole('button', { name: 'Start Winter Arc' }).click();
  check('starting Winter Arc shows Day 1 of 90', await page.getByText('Day 1 of 90').first().isVisible());
  check("the challenge's habits were added", await page.getByText('Plan tomorrow tonight').first().isVisible());
  await nav(page, 'Home');
  check('Home shows the challenge too', /Winter Arc[\s\S]*Day 1 of 90/.test(await page.getByTestId('challenge-compact').innerText()));
  check('Home shows "Your week"', await page.getByTestId('week-summary').isVisible());
  await nav(page, 'Routine');
  // Two questions pop up ("End Winter Arc?", "Also remove its habits?"): answer OK to both.
  const okToAll = d => d.accept().catch(() => {});
  page.on('dialog', okToAll);
  await page.getByRole('button', { name: 'End challenge' }).click();
  await page.waitForTimeout(300);
  page.off('dialog', okToAll);
  check('ending a challenge (and removing its habits) works',
    (await page.getByRole('button', { name: 'Start a challenge' }).isVisible()) && (await page.getByText('Plan tomorrow tonight').count()) === 0);
  check('your own habits are kept', await page.getByText('Drink water').first().isVisible());

  console.log('\n--- Budget: savings, and fixing a mistake ---');
  await nav(page, 'Budget');
  check('no bills card any more', !(await page.getByText('Bills this month').isVisible()));
  // A new profile has no savings goal yet: the card asks for one first.
  await page.getByRole('button', { name: 'Set a goal' }).click();
  await page.getByLabel('Goal amount').fill('1000');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByPlaceholder('Amount to add').fill('500');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  check('adding to savings works', (await page.getByTestId('saved-amount').innerText()) === '$500');
  const savedAmt = () => page.getByTestId('saved-amount').innerText();
  await page.getByRole('button', { name: 'Add $25 to savings' }).click();
  check('quick-add +$25 works', (await savedAmt()) === '$525');
  await page.getByRole('button', { name: /^Undo \$25/ }).click();
  check('a deposit can be undone from Recent', (await savedAmt()) === '$500');
  // Cents used to be rounded away: $12.55 showed up as $13.
  await page.getByPlaceholder('Amount to add').fill('12.55');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  check('an amount with cents is kept to the cent', (await savedAmt()) === '$512.55');
  await page.getByRole('button', { name: /^Undo \$12\.55/ }).click();
  check('…and whole amounts stay clean', (await savedAmt()) === '$500');

  console.log('\n--- Budget: this week ---');
  await page.getByLabel('Weekly income').fill('800');
  await page.getByRole('button', { name: 'Add a line' }).click();
  for (const [c, a] of [['Rent', '300'], ['Savings', '100']]) {
    await page.getByLabel('New line name').fill(c);
    await page.getByLabel('New line amount').fill(a);
    await page.getByLabel('New line amount').press('Enter');
  }
  const week = () => page.getByTestId('week-card').innerText();
  check('left over = income minus the plan', /Left over\s*\$400/.test(await week()));
  check('the savings line shows the goal pace', /Per week\s*\$100/.test(await page.getByTestId('savings-card').innerText()));
  await page.getByLabel('Paid this week: Savings').click();
  check('ticking the savings line adds it to the goal', (await savedAmt()) === '$600');
  check('...and shows it in Recent as coming from your week', /from your week/.test(await page.getByTestId('recent-deposits').innerText()));
  await page.getByLabel('Paid this week: Savings').click();
  check('unticking takes it back out', (await savedAmt()) === '$500');
  await page.getByLabel('Paid this week: Rent').click();
  check('paid count goes up', /Paid\s*1 of 2/.test(await week()));
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await page.getByRole('button', { name: 'Delete Rent' }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  check('a plan line can be deleted', !(await week()).includes('Rent'));

  console.log('\n--- Budget: edit the goal ---');
  await page.getByRole('button', { name: 'Edit goal' }).click();
  await page.getByLabel("What you're saving for").fill('Car');
  await page.getByLabel('Goal amount').fill('2000');
  await page.getByLabel('Correct saved amount').fill('50');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  check('the goal name, amount and a fixed saved total all save together',
    (await page.getByTestId('goal-name').innerText()) === 'Car' && (await savedAmt()) === '$50'
    && /of \$2,000/.test(await page.getByTestId('savings-card').innerText()));

  console.log('\n--- Budget: Undo ---');
  const undoBar = () => page.getByTestId('budget-undo');
  const undoIt = () => undoBar().getByRole('button', { name: 'Undo', exact: true }).click();
  const recent = () => page.getByTestId('recent-deposits').innerText().catch(() => '');
  await page.getByRole('button', { name: 'Add $25 to savings' }).click();
  check('adding savings shows an Undo bar that says what happened', /\$25 added to savings/.test(await undoBar().innerText()));
  await undoIt();
  check('Undo takes the deposit back out of the total and the list',
    (await savedAmt()) === '$50' && !/\$25/.test(await recent()));
  check('the Undo bar goes away after undoing', (await undoBar().count()) === 0);

  await page.getByRole('button', { name: 'Add $10 to savings' }).click();
  await page.getByRole('button', { name: /^Undo \$10/ }).click(); // the x in Recent
  check('removing a deposit offers Undo too', /\$10 removed from savings/.test(await undoBar().innerText()));
  await undoIt();
  check('...and Undo puts it back', (await savedAmt()) === '$60' && /\$10/.test(await recent()));
  await page.getByRole('button', { name: /^Undo \$10/ }).click();

  await page.getByLabel('Paid this week: Savings').click();
  check('ticking the savings line can be undone...', /Savings marked paid/.test(await undoBar().innerText()));
  await undoIt();
  check('...which unticks it and takes the money back out',
    (await savedAmt()) === '$50' && !(await page.getByLabel('Paid this week: Savings').getAttribute('aria-pressed') === 'true'));

  await page.getByRole('button', { name: 'Edit plan' }).click();
  await page.getByRole('button', { name: 'Delete Savings' }).click();
  check('deleting a plan line offers Undo', /Savings deleted/.test(await undoBar().innerText()));
  await undoIt();
  check('...and Undo brings the line back', await page.getByRole('button', { name: 'Delete Savings' }).isVisible());

  const income = page.getByLabel('Weekly income'); // only shown while editing the plan
  await income.fill('');
  await income.pressSequentially('950');
  check('typing a new income shows one Undo', (await income.inputValue()) === '950' && /Income changed/.test(await undoBar().innerText()));
  await undoIt();
  check('Undo puts back the whole old number, not just the last keystroke', (await income.inputValue()) === '800');
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  await page.getByRole('button', { name: 'Edit goal' }).click();
  await page.getByLabel('Goal amount').fill('3000');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await undoIt();
  check('editing the goal can be undone', /of \$2,000/.test(await page.getByTestId('savings-card').innerText()));

  await page.getByRole('button', { name: 'Add $10 to savings' }).click();
  await page.waitForTimeout(6600);
  check('the Undo bar disappears by itself after a few seconds', (await undoBar().count()) === 0);
  await page.getByRole('button', { name: /^Undo \$10/ }).click();
  await nav(page, 'Home');
  check('the Undo bar only shows on the Budget tab', (await undoBar().count()) === 0);
  await nav(page, 'Budget');
  await undoIt(); // put the $10 back...
  await page.getByRole('button', { name: /^Undo \$10/ }).click(); // ...and remove it for good
  await settle(page);
  await page.reload();
  await habitTile(page).waitFor({ timeout: 5000 }).catch(() => {});
  await nav(page, 'Budget');
  check('undone changes stay undone after reopening the app',
    (await savedAmt()) === '$50' && /Coming in each week\s*\$800/.test(await week())
    && /of \$2,000/.test(await page.getByTestId('savings-card').innerText()));

  console.log('\n--- Notes: save a note ---');
  await nav(page, 'Notes');
  await page.locator('textarea').first().fill('Remember the milk');
  await page.getByRole('button', { name: 'Save note' }).click();
  check('the note is listed', await page.getByText('Remember the milk').first().isVisible());
  const noteCards = () => page.getByTestId('note');
  await page.getByLabel('New note').fill('Call the bank about the card');
  await page.getByRole('group', { name: 'Note tag' }).getByRole('button', { name: 'Money' }).click();
  await page.getByRole('button', { name: 'Save note' }).click();
  const todayGroup = await page.getByTestId('notes-group-Today').innerText().catch(e => 'ERR ' + e.message);
  check('notes are grouped under Today', /Today · 2/i.test(todayGroup));
  if (!/Today · 2/i.test(todayGroup)) console.log('Today group:', JSON.stringify(todayGroup.slice(0, 80)));
  await page.getByLabel('Search notes').fill('bank');
  check('search finds the matching note only', (await noteCards().count()) === 1 && /bank/.test(await noteCards().first().innerText()));
  await page.getByLabel('Clear search').click();
  await page.getByRole('group', { name: 'Filter notes' }).getByRole('button', { name: /Money/ }).click();
  check('the Money filter shows only money notes', (await noteCards().count()) === 1);
  await page.getByRole('group', { name: 'Filter notes' }).getByRole('button', { name: /^All/ }).click();
  await noteCards().filter({ hasText: 'milk' }).getByRole('button', { name: 'Edit note' }).click();
  await page.getByRole('textbox', { name: 'Edit note' }).fill('Remember the oat milk');
  await page.getByRole('button', { name: 'Idea' }).last().click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  check('editing changes the text and the tag', /Remember the oat milk[\s\S]*Idea/.test(await noteCards().filter({ hasText: 'oat milk' }).innerText()));
  await noteCards().filter({ hasText: 'bank' }).getByRole('button', { name: 'Delete note' }).click();
  check('deleting a note removes it', (await noteCards().filter({ hasText: 'bank' }).count()) === 0);
  await page.getByRole('button', { name: 'Undo' }).click();
  check('Undo brings it back', (await noteCards().filter({ hasText: 'bank' }).count()) === 1);
  await noteCards().filter({ hasText: 'bank' }).getByRole('button', { name: 'Pin note' }).click();
  check('a pinned note moves to Pinned', /bank/.test(await page.getByTestId('notes-group-Pinned').innerText()));

  console.log('\n--- Home: act on today ---');
  await nav(page, 'Home');
  check('pinned notes show on Home', /bank/.test(await page.getByTestId('home-pinned').innerText()));
  const before = await habitCount(page);
  await page.getByTestId('home-today').getByRole('button', { name: /^Done today: Drink water/ }).click();
  const after = await habitCount(page);
  check('ticking a habit on Home counts it', before !== after);
  await page.getByTestId('home-today').getByRole('button', { name: /^Done today: Drink water/ }).click();
  check('...and unticking puts it back', (await habitCount(page)) === before);
  await page.getByRole('group', { name: "Today's mood" }).getByRole('button', { name: 'Good' }).click();
  check('mood can be logged from Home', /feeling: Good/.test(await page.getByTestId('home-mood').innerText()));
  check('Get started is gone once everything is set up', (await page.getByTestId('get-started').count()) === 0);
  await page.getByTestId('home-gym').click();
  await page.getByText('Log a set').first().waitFor({ timeout: 5000 }).catch(() => {}); // the tab loads on demand
  check('the Gym row opens the Gym tab', await page.getByText('Log a set').first().isVisible());

  console.log('\n--- Edit Home ---');
  await nav(page, 'Home');
  await page.getByRole('button', { name: /Edit Home/ }).click();
  await page.getByTestId('edit-home').getByRole('button', { name: /Quote/ }).click();
  await page.getByTestId('edit-home').getByRole('button', { name: /Mood/ }).click();
  check('hiding Mood removes it from Home', await page.getByTestId('home-mood').count() === 0);
  check('habits always stay on Home', await page.getByTestId('home-today').count() === 1);
  await page.getByTestId('edit-home').getByRole('button', { name: 'Done' }).click();
  await page.reload();
  await page.getByTestId('home-today').waitFor({ timeout: 8000 });
  check('hidden cards stay hidden after reopening', await page.getByTestId('home-mood').count() === 0);
  await page.getByRole('button', { name: /Edit Home/ }).click();
  await page.getByTestId('edit-home').getByRole('button', { name: /Mood/ }).click();
  await page.getByTestId('edit-home').getByRole('button', { name: /Quote/ }).click();
  await page.getByTestId('edit-home').getByRole('button', { name: 'Done' }).click();
  check('turning Mood back on shows it again', await page.getByTestId('home-mood').count() === 1);

  console.log('\n--- Backup reminder ---');
  check('no backup reminder on a brand-new profile', await page.getByTestId('backup-reminder').count() === 0);
  // Pretend this profile has been on the phone for 8 days with no backup.
  await page.evaluate(() => localStorage.setItem('reborn:backup:Tester', JSON.stringify({ first: Date.now() - 8 * 86400000 })));
  await page.reload();
  await page.getByTestId('home-today').waitFor({ timeout: 8000 });
  check('after a week without a backup, Home reminds you', await page.getByTestId('backup-reminder').isVisible());
  check('it says there has never been a backup', /Last backup: never/.test(await page.getByTestId('backup-reminder').innerText()));
  await page.getByRole('button', { name: 'Back up now' }).click();
  check('"Back up now" asks for the profile password (it locks the file)', await page.getByLabel('Profile password for the backup').waitFor({ timeout: 5000 }).then(() => true, () => false));
  await page.getByLabel('Profile password for the backup').fill('not-my-password');
  await page.getByRole('button', { name: 'Save backup' }).click();
  check('a wrong password is refused', await page.getByTestId('backup-reminder').getByText('Wrong password.').waitFor({ timeout: 5000 }).then(() => true, () => false));
  await page.getByLabel('Profile password for the backup').fill('pw1');
  const [backupFile] = await Promise.all([
    page.waitForEvent('download', { timeout: 8000 }),
    page.getByRole('button', { name: 'Save backup' }).click(),
  ]);
  const savedText = await (await import('node:fs/promises')).readFile(await backupFile.path(), 'utf8');
  const lockedFile = JSON.parse(savedText);
  check('"Back up now" saves a LOCKED backup file', lockedFile.format === 'reborn-backup-encrypted-v1' && lockedFile.name === 'Tester');
  check('nothing private is readable in the file', !/habits|notes-data|passHash|pbkdf2/.test(savedText));
  const saved = await decryptBackup(lockedFile, 'pw1');
  check('it unlocks with the profile password into a real profile backup', saved.format === 'reborn-profile-v1' && saved.name === 'Tester' && Object.keys(saved.data).length > 0);
  await page.getByTestId('backup-reminder').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
  check('the reminder goes away after backing up', await page.getByTestId('backup-reminder').count() === 0);
  // 31 days later it comes back; "Later" hides it again.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('reborn:backup:Tester'));
    localStorage.setItem('reborn:backup:Tester', JSON.stringify({ ...s, last: Date.now() - 31 * 86400000 }));
  });
  await page.reload();
  await page.getByTestId('home-today').waitFor({ timeout: 8000 });
  check('a month later it reminds you again', /31 days ago/.test(await page.getByTestId('backup-reminder').innerText()));
  await page.getByTestId('backup-reminder').getByRole('button', { name: 'Later' }).click();
  check('"Later" hides it', await page.getByTestId('backup-reminder').count() === 0);

  console.log('\n--- Weekly is gone ---');
  check('no Weekly tab', (await page.getByRole('button', { name: 'Weekly' }).count()) === 0);

  console.log('\n--- Everything survives a reload (stays signed in) ---');
  await settle(page);
  await page.reload();
  await habitTile(page).waitFor({ timeout: 5000 }).catch(() => {});
  check('reload reopens the profile without asking for the password',
    !(await page.getByText("Who's this?").isVisible()));
  check('habit count survived the reload', (await habitCount(page)) === '0/1');
  check('reminder time survived the reload', await (async () => { await nav(page, 'Routine'); return (await page.getByLabel('Reminder time for Drink water').inputValue()) === '09:15'; })());
  await nav(page, 'Budget');
  check('fixed savings amount survived the reload', (await page.getByTestId('saved-amount').innerText()) === '$50');

  console.log('\n--- Phone out of space: nothing is lost silently ---');
  await nav(page, 'Notes');
  await settle(page);
  const disk = () => page.evaluate(() => localStorage.getItem('ops-log:__all__'));
  const diskBefore = await disk();
  // Make the phone "full": saving the app's data now fails, like a real quota error.
  await page.evaluate(() => {
    window.__realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'ops-log:__all__') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      return window.__realSetItem.call(this, k, v);
    };
  });
  await page.getByLabel('New note').fill('Written while the phone was full');
  await page.getByRole('button', { name: 'Save note' }).click();
  await settle(page);
  check('a "Not saved" warning appears', await page.getByTestId('save-problem').isVisible());
  check('the new note still shows while the app is open', await page.getByText('Written while the phone was full').first().isVisible());
  // A rename moves data: copy to the new name, then delete the old. While full
  // that must not leave the phone with the old copy deleted and no new copy.
  const moved = await page.evaluate(async () => {
    const old = await window.storage.get('p:Tester:notes-data');
    await window.storage.set('p:Renamed:notes-data', old.value);
    await window.storage.delete('p:Tester:notes-data');
    const seen = await window.storage.get('p:Renamed:notes-data');
    return !!seen && seen.value === old.value;
  });
  check('while full, the app still sees moved data', moved);
  check('while full, nothing is half-written to the phone', (await disk()) === diskBefore);
  await page.getByRole('button', { name: 'Try again' }).click();
  check('"Try again" while still full says so', await page.getByText(/Still full/).isVisible());
  // Space freed: put the move back the way it was, then Try again.
  await page.evaluate(async () => {
    Storage.prototype.setItem = window.__realSetItem;
    const moved = await window.storage.get('p:Renamed:notes-data');
    await window.storage.set('p:Tester:notes-data', moved.value);
    await window.storage.delete('p:Renamed:notes-data');
  });
  await page.getByTestId('save-problem').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
  check('the warning goes away once saving works again', (await page.getByTestId('save-problem').count()) === 0);
  await settle(page);
  await page.reload();
  await habitTile(page).waitFor({ timeout: 5000 }).catch(() => {});
  await nav(page, 'Notes');
  check('the note written while full was saved after all', await page.getByText('Written while the phone was full').first().isVisible());
  check('no leftover data under the temporary name', !(await disk()).includes('p:Renamed:'));
  await page.getByTestId('note').filter({ hasText: 'Written while the phone was full' }).getByRole('button', { name: 'Delete note' }).click();
  await settle(page);

  console.log('\n--- Profile lock ---');
  await page.getByTitle('Switch profile').click();
  await page.getByTestId('menu-switch').click();
  await page.getByRole('button', { name: 'Tester' }).click();
  await page.getByPlaceholder('Password', { exact: true }).fill('wrong');
  await page.getByPlaceholder('Password', { exact: true }).press('Enter');
  await page.getByRole('button', { name: /unlock/i }).click().catch(() => {});
  // PBKDF2 is slow on purpose, so the answer can take a moment.
  check('wrong password is refused', await page.getByText('Wrong password.').waitFor({ timeout: 5000 }).then(() => true, () => false));
  const codeBox = page.getByPlaceholder('Password', { exact: true });
  check('the profile code is hidden as dots...', await codeBox.evaluate(e => getComputedStyle(e).webkitTextSecurity === 'disc'));
  check('...but is not a login field, so phones stop asking "Save Password?"',
    await codeBox.evaluate(e => e.type !== 'password' && e.autocomplete === 'off'));
  await page.getByText('Forgot password?').click();
  check('without accounts, "Forgot password?" explains it can\'t be recovered',
    await page.getByText(/can't be recovered/).isVisible());
  await page.getByRole('button', { name: 'Back' }).click();

  console.log('\n--- Profile names ---');
  {
    const N = await newDevice();
    await N.page.goto(BASE);
    await N.page.getByText('+ New profile').click();
    await N.page.getByPlaceholder('Name').fill('a:b');
    await N.page.getByPlaceholder('Password', { exact: true }).fill('pw');
    await N.page.getByPlaceholder('Confirm password').fill('pw');
    await N.page.getByRole('button', { name: 'Create' }).click();
    check('a name with ":" is refused (it could mix up two profiles)', await N.page.getByText(/can’t contain “:”/).isVisible());
    await N.ctx.close();
  }

  console.log('\n--- Backup file restores on a brand-new device ---');
  await page.getByText('Export backup').click();
  await page.getByPlaceholder('Password', { exact: true }).fill('pw1');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /export|download/i }).last().click(),
  ]);
  const backupPath = await download.path();
  check('export produced a file', !!backupPath);

  const B = await newDevice();
  await B.page.goto(BASE);
  await B.page.locator('input[type=file]').setInputFiles(backupPath);
  check('importing a locked backup asks for its password', await B.page.getByText('Import Tester').waitFor({ timeout: 5000 }).then(() => true, () => false));
  await B.page.getByLabel('Backup password').fill('wrong');
  await B.page.getByRole('button', { name: 'Unlock and import' }).click();
  check('a wrong backup password is refused', await B.page.getByText(/Wrong password/).waitFor({ timeout: 5000 }).then(() => true, () => false));
  await B.page.getByLabel('Backup password').fill('pw1');
  await B.page.getByRole('button', { name: 'Unlock and import' }).click();
  await B.page.getByRole('button', { name: 'Tester' }).click();
  await B.page.getByPlaceholder('Password', { exact: true }).fill('pw1');
  await B.page.getByPlaceholder('Password', { exact: true }).press('Enter');
  await B.page.getByRole('button', { name: /unlock/i }).click().catch(() => {});
  await habitTile(B.page).waitFor({ timeout: 5000 }).catch(() => {});
  check('restored profile has the habit', (await habitCount(B.page)) === '0/1');
  await nav(B.page, 'Notes');
  check('restored profile has the note', await B.page.getByText(/Remember the (oat )?milk/).first().isVisible());
  check('no JavaScript errors on the new device', B.errors.length === 0);

  console.log('\n--- Black & gold theme on every phone ---');
  const bgIn = async scheme => {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(BASE);
    // Compared against the palette's own --bg, so a change of shade doesn't
    // fail here — what matters is that both schemes get the same bright page.
    const bg = await p.evaluate(() => {
      const el = document.createElement('div');
      el.style.backgroundColor = 'var(--bg)';
      document.body.appendChild(el);
      const want = getComputedStyle(el).backgroundColor;
      el.remove();
      const got = getComputedStyle(document.body).backgroundColor;
      const light = got.match(/\d+/g).slice(0, 3).every(n => Number(n) > 215);
      return { got, want, light };
    });
    const pickers = await p.getByRole('button', { name: /^(noir|ivory|midnight)$/i }).count();
    await ctx.close();
    return { ...bg, pickers };
  };
  const light = await bgIn('light'), dark = await bgIn('dark');
  check('a phone in Light Mode gets the bright theme', light.got === light.want && light.light);
  check('a phone in Dark Mode still gets the bright theme', dark.got === dark.want && dark.light && dark.got === light.got);
  check('no theme picker any more', light.pickers === 0 && dark.pickers === 0);

  console.log('\n--- Fits a small phone screen (no sideways scrolling) ---');
  const S = await browser.newContext({ viewport: { width: 320, height: 640 } });
  const sp = await S.newPage();
  await sp.goto(BASE);
  await createProfile(sp, 'Small', 'pw');
  const overflow = [];
  for (const t of ['Home', 'Gym', 'Routine', 'Budget', 'Notes']) {
    await nav(sp, t);
    await sp.waitForTimeout(150);
    if (await sp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) overflow.push(t);
  }
  check('every tab fits a 320px-wide phone', overflow.length === 0);
  if (overflow.length) console.log('       too wide:', overflow.join(', '));
  await S.close();

  console.log('\n--- Works offline after the first visit ---');
  const C = await newDevice();
  await C.page.goto(BASE);
  // Wait until the service worker has installed and taken control.
  await C.page.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise(r =>
    navigator.serviceWorker.controller ? r() : navigator.serviceWorker.addEventListener('controllerchange', r))));
  const cached = await C.page.evaluate(async () => {
    const keys = await caches.keys();
    const c = await caches.open(keys.find(k => k.startsWith('reborn-') && k !== 'reborn-auth'));
    return (await c.keys()).map(r => new URL(r.url).pathname);
  });
  check('every built JS file was saved on the first visit',
    cached.some(p => p.startsWith('/assets/') && p.endsWith('.js')));
  await C.ctx.setOffline(true);
  await C.page.reload();
  check('app opens with no network', await C.page.getByText('Start with one small thing.').isVisible());
  await C.page.goto(BASE + '/some/deep/link').catch(() => {});
  check('any URL falls back to the saved app offline', await C.page.getByText('Start with one small thing.').isVisible());
  await C.ctx.setOffline(false);

  check('no JavaScript errors on the first device', A.errors.length === 0);
  check('the app has safety rules (Content Security Policy)',
    (await A.page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content') || '').includes("object-src 'none'"));
  if (A.errors.length || B.errors.length) console.log('errors:', [...A.errors, ...B.errors]);
} catch (e) {
  failures++;
  console.log('  FAIL test crashed: ' + e.message);
} finally {
  await browser.close();
  await server.close();
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall UI checks passed');
process.exit(failures ? 1 : 0);
