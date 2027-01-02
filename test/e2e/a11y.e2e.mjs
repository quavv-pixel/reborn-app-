/* Accessibility checks (WCAG 2.1 A and AA) on every tab, with axe-core.

   Why this test exists: a web app that people with disabilities cannot use is a
   legal risk in the United States, and thousands of ADA Title III website suits
   are filed every year. The cheap protection is not an audit once before
   launch; it is a check that runs on every change, so a regression is caught
   the day it is written instead of in a demand letter.

   It also makes the app better for everyone: the same rules cover readable
   contrast, names that match what is on screen, and labels on every control.

   Run with:  npm run test:e2e:a11y   (it builds first, then serves dist/) */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { startStaticServer } from './static-server.mjs';
import { sampleData } from '../../scripts/sample-data.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('dist', 0);
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();

await page.goto(server.url);
await page.getByText('+ New profile').click();
await page.getByPlaceholder('Name').fill('Alex');
await page.getByPlaceholder('Password', { exact: true }).fill('sample-pw');
await page.getByPlaceholder('Confirm password').fill('sample-pw');
await page.getByRole('button', { name: 'Create' }).click();
await page.getByTestId('guide-tour').waitFor({ timeout: 8000 });
await page.getByRole('button', { name: 'Skip' }).click();
await page.waitForTimeout(400);

// Fill the app with a believable amount of data: an empty screen has far fewer
// controls than a used one, so an empty-app pass proves very little.
await page.evaluate(d => {
  const all = JSON.parse(localStorage.getItem('ops-log:__all__') || '{}');
  for (const [k, v] of Object.entries(d)) all[k] = JSON.stringify(v);   // the app stores each record as text
  localStorage.setItem('ops-log:__all__', JSON.stringify(all));
}, sampleData('Alex'));
await page.reload();
await page.waitForTimeout(1500);
const tour = page.getByTestId('guide-tour');
if (await tour.count()) { await page.getByRole('button', { name: 'Skip' }).click(); await page.waitForTimeout(400); }

check('the sample data really loaded (an empty app proves little)', /2\/4 habits/.test(await page.getByText(/habits done today$/).innerText()));
console.log('--- WCAG 2.1 A and AA, every tab ---');
for (const tab of ['Home', 'Gym', 'Routine', 'Budget', 'Notes']) {
  if (tab !== 'Home') {
    await page.locator('button', { hasText: new RegExp(`^${tab}$`) }).last().click();
    await page.waitForTimeout(600);
  }
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  for (const v of violations) {
    console.log(`       [${v.impact}] ${v.id}: ${v.help}`);
    console.log(`       ${v.nodes.length} element(s), e.g. ${v.nodes[0].html.slice(0, 120)}`);
  }
  check(`${tab}: no accessibility violations`, violations.length === 0);
}

// Voice control reads a button by the words on it. If the spoken name does not
// contain the visible text, "tap Score 40" does nothing. This is the specific
// rule that the score pill broke.
console.log('--- Spoken names match the visible words ---');
const pill = page.getByTestId('ovr-pill');
const seen = (await pill.innerText()).replace(/[▲▼]/g, '').trim();
const spoken = await pill.getAttribute('aria-label');
check(`score pill says "${seen}" and is called "${spoken}"`,
  spoken.toLowerCase().includes(seen.toLowerCase().replace(/\s+/g, ' ')));

await browser.close();
await server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall accessibility checks passed');
process.exit(failures ? 1 : 0);
