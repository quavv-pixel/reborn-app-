// Settings: every choice does what it says, sticks after closing the app, and
// changing a name, a password or deleting a profile never loses or leaks data.
// SHOTS=<folder> also saves pictures.
import { chromium } from 'playwright';
import pkg from '@axe-core/playwright';
import { startStaticServer } from './static-server.mjs';
import { sampleData } from '../../scripts/sample-data.mjs';
const AxeBuilder = pkg.default || pkg;

let failures = 0;
const check = (name, ok) => { console.log(`${ok ? '  ok  ' : '  FAIL'} ${name}`); if (!ok) failures++; };
const server = await startStaticServer('dist', 0), browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
// Headless Chromium always blocks notifications; this phone allows them. Count beeps and buzzes too.
await ctx.addInitScript(() => {
  window.Notification = class { static permission = 'granted'; static requestPermission = async () => 'granted'; };
  window.__buzz = 0; navigator.vibrate = () => { window.__buzz++; return true; };
});
const page = await ctx.newPage(), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
const t = id => page.getByTestId(id);
const shot = async name => { if (process.env.SHOTS) { await page.waitForTimeout(350); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
const openSettings = async () => { await t('avatar-menu').click(); await t('me-settings').click(); await t('settings-screen').waitFor(); await page.waitForTimeout(300); };
const closeAll = async () => { await page.keyboard.press('Escape'); await t('me-screen').waitFor(); await page.keyboard.press('Escape'); await t('me-screen').waitFor({ state: 'detached' }); };
const restart = async () => { await page.waitForTimeout(700); await page.reload(); await t('home-hero').waitFor(); await page.waitForTimeout(300); };
const on = id => t(id).getAttribute('aria-checked').then(v => v === 'true');
const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('ops-log:__all__')));
const data = (all, name) => Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith(`p:${name}:`) && !/:guide$/.test(k)).map(([k, v]) => [k.split(':')[2], v]));

// A real profile with a real password, then a believable amount of data.
await page.goto(server.url);
await page.getByText('+ New profile').click();
await page.getByPlaceholder('Name').fill('Alex');
await page.getByPlaceholder('Password', { exact: true }).fill('old-pw');
await page.getByPlaceholder('Confirm password').fill('old-pw');
await page.getByRole('button', { name: 'Create' }).click();
await page.getByTestId('guide-tour').waitFor();
await page.getByRole('button', { name: 'Skip' }).click();
await page.waitForTimeout(700);
await page.evaluate(d => {
  const all = JSON.parse(localStorage.getItem('ops-log:__all__'));
  for (const [k, v] of Object.entries(d)) all[k] = JSON.stringify(v);
  localStorage.setItem('ops-log:__all__', JSON.stringify(all));
}, sampleData('Alex'));
await page.reload(); await t('home-hero').waitFor();

console.log('--- Getting there and back ---');
await openSettings();
check('focus moves into Settings', await page.evaluate(() => !!document.activeElement.closest('[data-testid=settings-screen]')));
check('nothing hangs off the side', await page.evaluate(() => { const s = document.querySelector('[data-testid=settings-scroll]'); return s.scrollWidth <= s.clientWidth; }));
const small = await t('settings-screen').locator('button, a').evaluateAll(els => els.filter(e => e.getBoundingClientRect().height < 43.5).map(e => e.textContent));
check(`every control is at least 44px tall ${small.join(' | ')}`, small.length === 0);
const { violations } = await new AxeBuilder({ page }).include('[data-testid=settings-screen]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
for (const v of violations) console.log(`       ${v.id}: ${v.nodes[0].html.slice(0, 160)}`);
check('readable, and every control has a name', violations.length === 0);
await shot('settings-1');
await t('set-calm').scrollIntoViewIfNeeded(); await shot('settings-2');
await t('set-delete').scrollIntoViewIfNeeded(); await shot('settings-3');

console.log('--- Each choice works and is remembered ---');
await t('home-looks').getByRole('button', { name: 'Gems' }).click();
await t('settings-screen').getByRole('button', { name: /Quote/ }).click();
check('a part of Home can be hidden here', await t('settings-screen').getByRole('button', { name: /Quote/ }).getAttribute('aria-pressed') === 'false');
await t('set-rest').getByText('2:00').click();
check('reminders start on when the phone allows them', await on('set-reminders'));
await t('set-reminders').click();
check('reminders switch off', !(await on('set-reminders')));
await t('set-sound').click(); await t('set-buzz').click();
await t('set-confetti').click();
await closeAll();
check('Home changes look straight away', await page.locator('.look-gems').count() > 0);
await restart();
check('the look is still there after closing the app', await page.locator('.look-gems').count() > 0);
await openSettings();
check('reminders stay off after closing the app', !(await on('set-reminders')));
check('rest time, sound, vibration and confetti stick too', await t('set-rest').getByText('2:00').getAttribute('aria-checked') === 'true' && !(await on('set-sound')) && !(await on('set-buzz')) && !(await on('set-confetti')));
const before = await page.evaluate(() => window.__buzz);
await t('set-buzz').click();
check('switching Vibrate on lets you feel it', await page.evaluate(() => window.__buzz) === before + 1);
await t('set-calm').click();
check('less movement stops the animations and holds confetti off', await page.evaluate(() => 'calm' in document.documentElement.dataset) && await t('set-confetti').isDisabled());
await restart();
check('less movement is on from the first moment after a restart', await page.evaluate(() => 'calm' in document.documentElement.dataset));
await openSettings(); await t('set-calm').click(); await t('set-confetti').click();
check('and both switch back', !(await page.evaluate(() => 'calm' in document.documentElement.dataset)) && await on('set-confetti'));
await t('set-tips').click(); await t('set-times').click();
check('Reminder times goes to Routine, and its tip is back', await page.locator('.look-tip').count() === 1 && await page.evaluate(() => document.querySelector('.app-shell').dataset.tab === 'routine'));

console.log('--- Name ---');
await openSettings();
const was = data(await store(), 'Alex');
await t('set-rename').click();
const sheet = t('profile-sheet');
await sheet.getByLabel('New name').fill('Sam:2'); await sheet.getByLabel('Your password').fill('old-pw'); await sheet.getByRole('button', { name: 'Save name' }).click();
check('a name that could mix up two profiles is refused', /can’t contain/.test(await sheet.getByRole('alert').innerText()));
await sheet.getByLabel('New name').fill('Sam'); await sheet.getByLabel('Your password').fill('nope'); await sheet.getByRole('button', { name: 'Save name' }).click();
await sheet.getByText('Wrong password.').waitFor();
check('the wrong password changes nothing', JSON.stringify(data(await store(), 'Alex')) === JSON.stringify(was));
await shot('settings-name');
await page.keyboard.press('Escape');
check('Esc closes only the little box', await sheet.count() === 0 && await t('settings-screen').count() === 1);
// Tick something, then rename at once: the tick is still waiting to be saved.
await closeAll(); await page.locator('nav button', { hasText: 'Notes' }).last().click();
await page.getByPlaceholder(/remember|note/i).first().fill('written just before the rename'); await page.getByRole('button', { name: /^(Add|Save|Stick)/ }).first().click();
await openSettings(); await t('set-rename').click();
await sheet.getByLabel('New name').fill('Sam'); await sheet.getByLabel('Your password').fill('old-pw'); await sheet.getByRole('button', { name: 'Save name' }).click();
await sheet.waitFor({ state: 'detached' }); await page.waitForTimeout(900);
const all = await store(), now = data(all, 'Sam');
check('everything moved to the new name, nothing is left under the old one', Object.keys(data(all, 'Alex')).length === 0 && Object.keys(was).every(k => k in now) && JSON.stringify(JSON.parse(now['gym-data']).workouts) === JSON.stringify(JSON.parse(was['gym-data']).workouts));
check('even the note written a moment before', now['notes-data'].includes('written just before the rename'));
await restart();
check('still signed in under the new name, with the same Home look', /\(Sam\)/.test(await t('avatar-menu').getAttribute('aria-label')) && await page.locator('.look-gems').count() > 0);

console.log('--- Password ---');
await openSettings(); await t('set-password').click();
await sheet.getByLabel('Password now').fill('old-pw'); await sheet.getByLabel('New password', { exact: true }).fill('new-pw'); await sheet.getByLabel('New password again').fill('typo');
await sheet.getByRole('button', { name: 'Save password' }).click();
check('a typo in the new password is caught', /don’t match/.test(await sheet.getByRole('alert').innerText()));
await sheet.getByLabel('New password again').fill('new-pw'); await sheet.getByRole('button', { name: 'Save password' }).click();
await sheet.waitFor({ state: 'detached' });
await t('set-backup').click();
await t('backup-sheet').waitFor(); await page.keyboard.press('Escape');
check('Esc on the backup box keeps Settings open', await t('backup-sheet').count() === 0 && await t('settings-screen').count() === 1);
await page.keyboard.press('Escape'); await t('menu-lock').click();
await page.getByPlaceholder('Password').fill('old-pw'); await page.getByRole('button', { name: 'Unlock' }).click();
await page.getByText('Wrong password.').waitFor();
check('the old password no longer opens it', true);
await page.getByPlaceholder('Password').fill('new-pw'); await page.getByRole('button', { name: 'Unlock' }).click();
await t('home-hero').waitFor();
check('the new one does', true);

console.log('--- Delete ---');
await openSettings(); await t('set-delete').click();
await sheet.getByLabel('Your password').fill('old-pw'); await sheet.getByRole('button', { name: 'Delete forever' }).click();
await sheet.getByText('Wrong password.').waitFor();
check('deleting needs the right password', Object.keys(data(await store(), 'Sam')).length > 0);
await sheet.getByLabel('Your password').fill('new-pw'); await sheet.getByRole('button', { name: 'Delete forever' }).click();
await page.getByText('+ New profile').waitFor(); await page.waitForTimeout(900);
check('then it is really gone, and nothing is written back', Object.keys(await store()).every(k => !k.startsWith('p:')) && await page.evaluate(() => !Object.keys(localStorage).some(k => /:(Sam|Alex)$/.test(k))));
check(`no errors ${errors.join(' | ')}`, errors.length === 0);

await browser.close(); await server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall settings checks passed');
process.exit(failures ? 1 : 0);
