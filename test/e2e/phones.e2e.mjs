// Every phone shape, and a way back from every screen.
//  1. All tabs on 12 screens: nothing wider than the phone, nothing in the top bar cut off
//     or overlapping, the menu on screen.
//  2. As an iPhone Home Screen app: the strip behind the clock wears the screen's colour,
//     the logo starts below the haze, pulling down opens no gap.
//  3. Every screen that covers the app has a visible button that closes it.
// SHOTS=<folder> also saves pictures.
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';
import { sampleData } from '../../scripts/sample-data.mjs';

let failures = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? '  ok  ' : '  FAIL'} ${name}${ok ? '' : ` ${more}`}`); if (!ok) failures++; };
const server = await startStaticServer('dist', 0), browser = await chromium.launch(), errors = [];
const SHOTS = process.env.SHOTS, TABS = ['Home', 'Gym', 'Routine', 'Budget', 'Notes'];

async function open(width, height, { iosApp = false, name = 'Alex', dark = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 900, deviceScaleFactor: SHOTS ? 2 : 1 });
  if (iosApp) await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(server.url);
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill(name);
  await page.getByPlaceholder('Password', { exact: true }).fill('pw-123456');
  await page.getByPlaceholder('Confirm password').fill('pw-123456');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTestId('guide-tour').waitFor();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.waitForTimeout(650);
  await page.evaluate(([d, n, dk]) => {
    const all = JSON.parse(localStorage.getItem('ops-log:__all__'));
    for (const [k, v] of Object.entries(d)) all[k] = JSON.stringify(v);
    all[`p:${n}:guide`] = JSON.stringify({ tour: true, tips: { home: true, gym: true, routine: true, budget: true, notes: true, build: true } });
    localStorage.setItem('ops-log:__all__', JSON.stringify(all));
    localStorage.setItem('reborn:install-dismissed', '1'); if (dk) localStorage.setItem('reborn:mode', 'dark');
  }, [sampleData(name), name, dark]);
  await page.reload(); await page.getByTestId('home-hero').waitFor();
  return { ctx, page };
}
const nav = async (page, tab) => { await page.locator('nav:visible button', { hasText: tab }).first().click(); await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden' }).catch(() => {}); await page.waitForTimeout(220); };

const measure = () => {
  const w = innerWidth, h = innerHeight, bad = [], seen = n => { const r = n.getBoundingClientRect(); return r.width && r.height ? r : null; };
  if (document.documentElement.scrollWidth > w) bad.push(`page is ${document.documentElement.scrollWidth}px wide`);
  const box = document.querySelector('.app-scroll'); if (box && box.scrollWidth > box.clientWidth + 1) bad.push(`content is ${box.scrollWidth}px wide`);
  const items = [...document.querySelectorAll('.app-header > div > *, .app-header > div > div > button')].filter(n => seen(n) && !n.querySelector('button')).map(n => [n.getAttribute('aria-label') || n.textContent.slice(0, 20), seen(n)]).sort((a, b) => a[1].left - b[1].left);
  items.forEach(([n, r], i) => { if (r.left < -0.5 || r.right > w + 0.5) bad.push(`top bar: ${n} is cut off`); if (i && r.left < items[i - 1][1].right - 0.5) bad.push(`top bar: ${items[i - 1][0]} runs into ${n}`); });
  for (const n of document.querySelectorAll('.app-header .brand-text')) if (n.scrollWidth > n.clientWidth + 1 && n.clientWidth) bad.push('top bar: name is cut off');
  const menu = [...document.querySelectorAll('.bottom-nav button, .app-header nav button')].filter(seen);
  if (menu.length !== 5 || menu.some(b => { const r = seen(b); return r.bottom > h + 0.5 || r.right > w + 0.5; })) bad.push('menu is not fully on screen');
  if (box && box.clientHeight < 120) bad.push(`only ${box.clientHeight}px left for the page`);
  return bad;
};
const SIZES = [['iPhone SE 1', 320, 568], ['small Android', 360, 640], ['iPhone mini', 375, 812], ['iPhone SE', 375, 667], ['iPhone 15', 393, 852], ['Pixel', 412, 915], ['iPhone Pro Max', 430, 932], ['Fold, closed', 344, 882], ['Fold, open', 673, 841], ['iPad mini', 768, 1024], ['sideways phone', 844, 390], ['sideways small phone', 568, 320]];
console.log('--- Every phone shape ---');
const shapes = SIZES.map(s => async () => {
  const [name, w, h] = s, { ctx, page } = await open(w, h, { iosApp: w < 500 }), bad = [];
  for (const tab of TABS) {
    await nav(page, tab); bad.push(...(await page.evaluate(measure)).map(b => `${tab}: ${b}`));
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${w}x${h}-${tab}.png` });
  }
  await page.getByTestId('avatar-menu').click(); await page.getByTestId('me-settings').click(); await page.waitForTimeout(300);
  for (const id of ['settings-screen']) { const over = await page.getByTestId(id).evaluate(n => [...n.querySelectorAll('button, a, p, h2')].filter(x => x.getBoundingClientRect().right > innerWidth + 1).length); if (over) bad.push(`${id}: ${over} things go past the edge`); }
  check(`${name} (${w} x ${h})`, !bad.length, bad.join('; ')); await ctx.close();
});
for (let i = 0; i < shapes.length; i += 4) await Promise.all(shapes.slice(i, i + 4).map(f => f()));

console.log('--- As an iPhone Home Screen app ---');
const { page } = await open(430, 873, { iosApp: true });
const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
for (const tab of TABS) {
  await nav(page, tab);
  const top = await page.evaluate(() => ({ bar: getComputedStyle(document.querySelector('.app-header')).backgroundColor, logo: document.querySelector('.app-header svg').getBoundingClientRect().top, pull: getComputedStyle(document.querySelector('.app-scroll')).overscrollBehaviorY }));
  check(`${tab}: the strip behind the clock matches the top bar`, (await bg()) === top.bar, `${await bg()} / ${top.bar}`);
  check(`${tab}: logo sits below the haze, and pulling down opens no gap`, top.logo >= 24 && top.pull === 'none', JSON.stringify(top));
}
await nav(page, 'Gym'); await page.getByTestId('avatar-menu').click(); await page.getByTestId('me-screen').waitFor();
check('Me: the strip turns white with the page', (await bg()) === 'rgb(255, 255, 255)', await bg());

console.log('--- A way back from every screen ---');
// The button must be on screen, big enough for a finger and really close the screen.
async function leaves(name, id, button) {
  const box = page.getByTestId(id); await box.waitFor(); await page.waitForTimeout(260);
  const b = box.getByRole('button', { name: button, exact: true }).first(), r = await b.boundingBox();
  const fits = !!r && r.x >= 0 && r.y >= 0 && r.y + r.height <= 873 && r.width >= 36 && r.height >= 36;
  await b.click(); await box.waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
  check(`${name}: "${button}" gets you out`, fits && !(await box.count()), JSON.stringify(r));
}
await page.getByTestId('me-settings').click(); await page.getByTestId('settings-screen').waitFor();
for (const [label, title] of [['Privacy', 'Privacy Policy'], ['Terms', 'Terms of Service']]) {
  await page.getByTestId('settings-screen').getByRole('link', { name: new RegExp(`^${label}`) }).click();
  await page.getByTestId('legal-page').getByRole('heading', { name: title }).waitFor();
  check(`${label} opens inside the app`, page.context().pages().length === 1 && page.url().startsWith(server.url));
  if (SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/legal-${label}.png` }); }
  await leaves(label, 'legal-page', 'Back');
  check(`...and Settings is still there`, await page.getByTestId('settings-screen').isVisible());
}
await page.getByTestId('settings-screen').getByRole('link', { name: /^Terms/ }).click();
await page.getByTestId('legal-page').getByRole('link', { name: 'Refund Policy' }).first().click();
await page.getByTestId('legal-page').getByRole('heading', { name: 'Refund Policy' }).waitFor();
await page.getByTestId('legal-page').getByRole('button', { name: 'Back' }).click();
await page.getByTestId('legal-page').getByRole('heading', { name: 'Terms of Service' }).waitFor(); check('Refunds, opened from Terms, goes back to Terms', true);
await page.keyboard.press('Escape'); check('the phone’s back button closes only Terms', !(await page.getByTestId('legal-page').count()) && await page.getByTestId('settings-screen').isVisible());
for (const id of ['set-rename', 'set-password', 'set-delete']) { await page.getByTestId(id).click(); await leaves(id, 'profile-sheet', 'Cancel'); }
await page.getByTestId('set-backup').click(); await leaves('Save a backup', 'backup-sheet', 'Cancel');
await page.getByTestId('set-guide').click(); await leaves('Guide, from Settings', 'guide', 'Close the guide');
if (!(await page.getByTestId('settings-screen').count())) { if (!(await page.getByTestId('me-screen').count())) await page.getByTestId('avatar-menu').click(); await page.getByTestId('me-settings').click(); }
await leaves('Settings', 'settings-screen', 'Back to Me'); await leaves('Me', 'me-screen', 'Close Me');
await page.getByTestId('ovr-pill').click(); await leaves('Score', 'build-screen', 'Close my build');
await page.getByTestId('guide-button').click(); await leaves('Guide', 'guide', 'Close the guide');

console.log('--- The pages on their own ---');
for (const f of ['privacy', 'terms', 'refund', 'delete-account']) {
  await page.goto(new URL(`${f}.html`, server.url).href); await page.locator('[data-back]').click(); await page.waitForURL(u => !u.pathname.endsWith('.html'));
  check(`${f}.html has a way back to the app`, true);
}
check('no errors on any screen', !errors.length, [...new Set(errors)].join(' | '));
await browser.close(); await server.close?.();
console.log(failures ? `\n${failures} phone check(s) failed` : '\nall phone checks passed'); process.exit(failures ? 1 : 0);
