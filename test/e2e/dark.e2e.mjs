// Dark mode: the switch in Settings, that the choice sticks, that "Match my phone" follows the phone,
// and that every screen is readable in the dark (the same rules as a11y.e2e.mjs).
// SHOTS=<folder> also saves a picture of each screen.
import { chromium } from 'playwright';
import pkg from '@axe-core/playwright';
import { startStaticServer } from './static-server.mjs';
import { sampleData } from '../../scripts/sample-data.mjs';
const AxeBuilder = pkg.default || pkg;

let failures = 0;
const check = (name, ok) => { console.log(`${ok ? '  ok  ' : '  FAIL'} ${name}`); if (!ok) failures++; };
const server = await startStaticServer('dist', 0), browser = await chromium.launch();
const seed = { 'profiles-list': [{ name: 'Alex', passHash: 'x', salt: 's' }], 'device:last-profile': 'Alex', ...sampleData('Alex'),
  'p:Alex:guide': { tour: true, ovr: true, tips: { home: true, gym: true, routine: true, budget: true, notes: true, build: true } } };
const text = JSON.stringify(Object.fromEntries(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)])));

async function open({ mode, scheme = 'light', width = 390, height = 844, seeded = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: 'reduce' });
  await ctx.addInitScript(([s, m]) => {
    if (s && !localStorage.getItem('ops-log:__all__')) localStorage.setItem('ops-log:__all__', s);
    if (m && !localStorage.getItem('reborn:mode')) localStorage.setItem('reborn:mode', m);
  }, [seeded ? text : '', mode || '']);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });   // the test server has no Vercel scripts
  await page.goto(server.url);
  await (seeded ? page.getByTestId('home-hero') : page.getByText('+ New profile')).first().waitFor();
  return { ctx, page, errors };
}
// The page itself: the body behind it wears the colour of the scene on top (the strip behind the clock).
const isDark = page => page.evaluate(() => {
  const n = getComputedStyle(document.querySelector('.app-scroll') || document.body).backgroundColor.match(/\d+/g).slice(0, 3).map(Number);
  return document.documentElement.dataset.mode === 'dark' && n.every(v => v < 70);
});
const go = async (page, tab) => { await page.locator('nav button', { hasText: tab }).last().click(); await page.waitForTimeout(500); };
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
async function readable(page, name) {
  await page.waitForTimeout(300);
  await shot(page, name);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  for (const v of violations) for (const n of v.nodes.slice(0, 6)) console.log(`       ${v.id}: ${n.html.slice(0, 130)}\n         ${(n.any[0] || n.all[0] || {}).message || ''}`);
  check(`${name}: readable in the dark`, violations.length === 0);
}

async function theSwitch() {
  const { ctx, page, errors } = await open({ scheme: 'dark' });
  check('the app starts bright, even on a phone in Dark Mode', !(await isDark(page)));
  await page.getByTitle('Switch profile').click(); await page.getByTestId('me-settings').click();
  await page.getByTestId('mode-picker').getByText('Dark', { exact: true }).click();
  check('tapping Dark in Settings turns the app dark at once', await isDark(page));
  await page.reload(); await page.getByTestId('home-hero').waitFor();
  check('it is still dark after closing and opening the app', await isDark(page));
  await go(page, 'Gym');
  check('the phone’s top bar wears the night colour', await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content === '#7e2f3f'));
  await page.getByTitle('Switch profile').click(); await page.getByTestId('me-settings').click();
  await page.getByText('Match my phone').click();
  check('"Match my phone" is dark when the phone is dark', await isDark(page));
  await page.emulateMedia({ colorScheme: 'light' }); await page.waitForTimeout(150);
  check('…and bright again when the phone is', !(await isDark(page)));
  await page.keyboard.press('ArrowRight');
  check('the switch works with a keyboard too', await page.evaluate(() => localStorage.getItem('reborn:mode') === 'light' && document.activeElement.textContent === 'Light'));
  check('no errors', errors.length === 0); if (errors.length) console.log(errors);
  await ctx.close();
}
async function tabs() {
  const { ctx, page, errors } = await open({ mode: 'dark' });
  await readable(page, 'Home');
  for (const t of ['Gym', 'Routine', 'Budget', 'Notes']) { await go(page, t); await readable(page, t); }
  check('no errors on the tabs', errors.length === 0); if (errors.length) console.log(errors);
  await ctx.close();
}
async function looks() {
  const { ctx, page } = await open({ mode: 'dark' });
  for (const look of ['records', 'gems', 'buddies']) {
    await page.evaluate(l => localStorage.setItem('reborn:home-look:Alex', l), look);
    await page.reload(); await page.waitForFunction(l => document.documentElement.dataset.look === l, look);
    await readable(page, `Home ${look}`);
  }
  await ctx.close();
}
async function screens() {
  const { ctx, page } = await open({ mode: 'dark' });
  await page.getByTitle('Switch profile').click(); await page.getByTestId('me-screen').waitFor(); await readable(page, 'Me'); await page.getByTestId('me-settings').click(); await page.getByTestId('settings-screen').waitFor(); await readable(page, 'Settings'); await page.keyboard.press('Escape'); await page.getByTestId('me-screen').waitFor(); await page.keyboard.press('Escape');
  await page.getByTestId('guide-button').click(); await readable(page, 'Guide'); await page.keyboard.press('Escape');
  await page.getByTestId('ovr-pill').click(); await page.getByTestId('build-share').waitFor(); await readable(page, 'Score'); await page.keyboard.press('Escape');
  await go(page, 'Routine'); await page.getByRole('button', { name: /^Past days:/ }).first().click(); await readable(page, 'Past days'); await page.keyboard.press('Escape');
  await page.goto(`${server.url.replace(/\/$/, '')}/gym-progress/`); await page.waitForTimeout(500);
  check('All charts is dark too', await isDark(page)); await readable(page, 'All charts');
  await page.goto(`${server.url.replace(/\/$/, '')}/privacy.html`);
  check('the privacy page is dark too', await isDark(page)); await readable(page, 'Privacy');
  await ctx.close();
}
async function firstOpen() {
  const { ctx, page } = await open({ mode: 'dark', seeded: false });
  await readable(page, 'First open');
  await page.getByText('+ New profile').click(); await page.getByPlaceholder('Name').fill('Sam');
  await page.getByPlaceholder('Password', { exact: true }).fill('sample-pw'); await page.getByPlaceholder('Confirm password').fill('sample-pw');
  await page.getByRole('button', { name: 'Create' }).click(); await page.getByTestId('guide-tour').waitFor();
  await readable(page, 'Tour');
  await ctx.close();
}
await Promise.all([theSwitch(), tabs(), looks(), screens(), firstOpen()]);
await browser.close(); await server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall dark mode checks passed');
process.exit(failures ? 1 : 0);
