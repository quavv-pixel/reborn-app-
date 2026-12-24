/* Browser checks for bugs found in the Tester bug hunt. Each one failed before its fix.
   Run with:  npm run test:e2e   (it builds first, then serves dist/) */
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('dist', 0);
const BASE = server.url;
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});

async function newDevice(viewport = { width: 390, height: 800 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  return { ctx, page, errors };
}
const nav = async (page, label) => {
  await page.locator('button', { hasText: label }).last().click();
  await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
};
const skipTour = async page => {
  await page.getByTestId('guide-tour').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByTestId('guide').waitFor({ state: 'detached' });
};
async function fillNewProfile(page, name, pw) {
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill(name);
  await page.getByPlaceholder('Password', { exact: true }).fill(pw);
  await page.getByPlaceholder('Confirm password').fill(pw);
  await page.getByRole('button', { name: 'Create' }).click();
}
async function createProfile(page, name, pw) {
  await fillNewProfile(page, name, pw);
  await page.getByTitle('Switch profile').waitFor();
  await skipTour(page);
}

try {
  console.log('\n--- An unsaved note does not follow you to another profile ---');
  {
    const { page, errors } = await newDevice();
    await page.goto(BASE);
    await createProfile(page, 'Ann', 'pw1');
    await nav(page, 'Notes');
    await page.getByLabel('New note').fill('ANN PRIVATE DRAFT');
    await page.getByTitle('Switch profile').click();
  await page.getByRole('menuitem', { name: /Switch profile/ }).click();
    await createProfile(page, 'Ben', 'pw2');
    await nav(page, 'Notes');
    check('the next profile starts with an empty note box', (await page.getByLabel('New note').inputValue()) === '');
    check('no JavaScript errors', errors.length === 0);
  }

  console.log('\n--- A silly savings goal does not break the Budget tab ---');
  {
    const { page, errors } = await newDevice();
    await page.goto(BASE);
    await createProfile(page, 'Cat', 'pw1');
    await nav(page, 'Budget');
    await page.getByRole('button', { name: 'Set a goal' }).click();
    await page.getByLabel('Goal amount').fill('1000000000000');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByLabel('Add $10 to savings').click();
    await page.waitForTimeout(300);
    check('Budget still shows the goal after a $1 trillion target', await page.getByTestId('savings-card').isVisible());
    check('no "Something went wrong" screen', !(await page.getByText('Something went wrong').isVisible()));
    await page.waitForTimeout(800);
    await page.reload();
    await nav(page, 'Budget');
    check('and it still opens after the app is restarted', await page.getByTestId('savings-card').isVisible());
    check('no JavaScript errors', errors.length === 0);
  }

  console.log('\n--- Passwords on a connection where the browser cannot check them ---');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    // Plain http:// on a home network has no crypto.subtle, like this:
    await ctx.addInitScript(() => { Object.defineProperty(window, 'crypto', { value: { getRandomValues: c => c, randomUUID: () => 'x' } }); });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await fillNewProfile(page, 'Dan', 'secret');
    await page.waitForTimeout(500);
    check('a profile is NOT created with a password that cannot be checked', !(await page.getByTitle('Switch profile').isVisible().catch(() => false)));
    check('the person is told why', await page.getByText(/https/).first().isVisible().catch(() => false));
    const list = await page.evaluate(() => (JSON.parse(localStorage.getItem('ops-log:__all__') || '{}'))['profiles-list'] || '[]');
    check('nothing half-made is saved', JSON.parse(list).length === 0);
    await ctx.close();
  }

  console.log('\n--- The header fits a 320px phone, even with a long profile name ---');
  for (const name of ['Sam', 'Alexander-Montgomery', 'A'.repeat(80)]) {
    const { page } = await newDevice({ width: 320, height: 640 });
    await page.goto(BASE);
    await createProfile(page, name, 'pw');
    const box = await page.getByTitle('Switch profile').boundingBox();
    check(`profile button stays on screen (name: ${name.slice(0, 12)}${name.length > 12 ? '…' : ''})`, box && box.x >= 0 && box.x + box.width <= 320.5);
  }

  console.log('\n--- A backup file whose profile name has a colon is refused ---');
  {
    const { page } = await newDevice();
    await page.goto(BASE);
    const evil = { format: 'reborn-profile-v1', name: 'a:b', salt: 's', passHash: 'x', data: { 'notes-data': '{"notes":[]}' } };
    await page.locator('input[type=file]').setInputFiles({ name: 'evil.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(evil)) });
    await page.waitForTimeout(500);
    check('import says no', await page.getByText(/“:”/).first().isVisible().catch(() => false));
    check('no profile "a:b" appears', !(await page.getByRole('button', { name: 'a:b' }).isVisible().catch(() => false)));
  }

  console.log('\n--- A profile saved without a password check can\'t be opened with any password ---');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    await ctx.addInitScript(() => { Object.defineProperty(window, 'crypto', { value: { getRandomValues: c => c, randomUUID: () => 'x' } }); });
    // A profile made before the fix: its password hash is empty (null).
    await ctx.addInitScript(() => {
      if (localStorage.getItem('ops-log:__all__')) return;
      localStorage.setItem('ops-log:__all__', JSON.stringify({ 'profiles-list': JSON.stringify([{ name: 'Eve', passHash: null, salt: 's' }]) }));
    });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.getByRole('button', { name: 'Eve' }).click();
    await page.getByPlaceholder('Password', { exact: true }).fill('any-wrong-guess');
    await page.getByPlaceholder('Password', { exact: true }).press('Enter');
    await page.waitForTimeout(500);
    check('a wrong password does NOT open it', !(await page.getByTitle('Switch profile').isVisible().catch(() => false)));
    await ctx.close();
  }
  console.log('\n--- Routine rows all lay out the same way on a phone ---');
  {
    const { page, errors } = await newDevice({ width: 375, height: 800 });
    await page.goto(BASE);
    await createProfile(page, 'Rows', 'pw');
    await nav(page, 'Routine');
    for (const name of ['Water', 'Read ten pages of a good book before bed, every single night', 'Stretch']) {
      await page.getByPlaceholder('New habit').fill(name);
      await page.getByPlaceholder('New habit').press('Enter');
    }
    await page.getByRole('button', { name: /Stretch/, pressed: false }).first().click(); // one done (no Skip button)
    await page.waitForTimeout(300);
    const rows = await page.getByTestId('habit-row').evaluateAll(els => els.map(r => {
      const name = r.querySelector('button').getBoundingClientRect();
      const ctl = r.querySelector('[data-testid="habit-controls"]').getBoundingClientRect();
      const del = r.querySelector('[aria-label^="Delete"]').getBoundingClientRect();
      return { nameBottom: name.bottom, ctlTop: ctl.top, ctlLeft: Math.round(ctl.left), ctlRight: Math.round(ctl.right), delW: del.width, delH: del.height };
    }));
    check('3 habit rows', rows.length === 3);
    check('every row puts its buttons on a line under the name', rows.every(r => r.ctlTop >= r.nameBottom - 1));
    check('the button line starts and ends in the same place on every row', new Set(rows.map(r => r.ctlLeft)).size === 1 && new Set(rows.map(r => r.ctlRight)).size === 1);
    check('delete buttons are 44px to tap', rows.every(r => r.delW >= 44 && r.delH >= 44));
    const longName = await page.getByText(/Read ten pages/).first().evaluate(el => getComputedStyle(el).webkitLineClamp);
    check('a long habit name wraps to 2 lines instead of being cut to "Read..."', longName === '2');
    check('no JavaScript errors', errors.length === 0);
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall bug-hunt e2e checks passed');
process.exit(failures ? 1 : 0);
