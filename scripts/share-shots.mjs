// Screenshots of the shareable cards: the player card (from My Build) and the
// challenge invite (from Routine), at 360px wide, plus the raw full-size pictures.
// Run:  npm run build && node scripts/share-shots.mjs [outDir]
import { chromium, devices } from 'playwright';
import { mkdirSync, writeFileSync } from 'fs';
import { startStaticServer } from '../test/e2e/static-server.mjs';
import { sampleData } from './sample-data.mjs';

const outDir = process.argv[2] || 'screenshots-share';
mkdirSync(outDir, { recursive: true });
const server = await startStaticServer('dist', 0);
const browser = await chromium.launch();
const errors = [];
const pad = n => String(n).padStart(2, '0');
const dayStr = offset => { const d = new Date(); d.setDate(d.getDate() - offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

async function open(name, challengeDay) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, colorScheme: 'dark' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(`${name} console: ${m.text()}`); });
  await page.goto(server.url);
  await page.waitForTimeout(500);
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill(name);
  await page.getByPlaceholder('Password', { exact: true }).fill('sample-pw');
  await page.getByPlaceholder('Confirm password').fill('sample-pw');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTitle('Switch profile').waitFor();
  await page.waitForTimeout(1200);
  const data = sampleData(name);
  const routine = data[`p:${name}:routine-data`];
  if (challengeDay) routine.challenge = { id: 'winter-arc', name: 'Winter Arc', emoji: '❄️', days: 90, start: dayStr(challengeDay - 1), habitIds: ['h1', 'h2', 'h3'], createdIds: [] };
  await page.evaluate(({ d, name }) => {
    const all = JSON.parse(localStorage.getItem('ops-log:__all__') || '{}');
    for (const [k, v] of Object.entries(d)) all[k] = JSON.stringify(v);
    all[`p:${name}:guide`] = JSON.stringify({ tour: true, tips: { home: true, gym: true, routine: true, budget: true, notes: true, build: true } });
    delete all[`device:build-seen:${name}`];
    localStorage.setItem('ops-log:__all__', JSON.stringify(all));
    localStorage.setItem('reborn:install-dismissed', '1');
  }, { d: data, name });
  await page.reload();
  await page.getByTitle('Switch profile').waitFor();
  await page.waitForTimeout(700);
  return { page, ctx };
}

// Save the picture itself (what actually gets shared), not just the screen.
async function saveImage(page, file) {
  const b64 = await page.getByTestId('share-image').evaluate(img => {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/png').split(',')[1];
  });
  writeFileSync(`${outDir}/${file}.png`, Buffer.from(b64, 'base64'));
}

// 1. Player card, with a challenge running ("Day 30 of Winter Arc"). Private by default,
//    then the same card with the first name switched on.
{
  const { page, ctx } = await open('Alex', 30);
  await page.getByRole('button', { name: /OVR/ }).first().click();
  await page.getByTestId('build-screen').waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${outDir}/build-with-share-button.png` });
  await page.getByTestId('build-share').click();
  await page.getByTestId('share-image').waitFor({ timeout: 8000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${outDir}/player-sheet.png` });
  await saveImage(page, 'player-card-private');
  const alt = await page.getByTestId('share-image').getAttribute('alt');
  console.log(/Alex/.test(alt) ? 'FAIL name in alt text while private' : 'ok   private card: alt text has no name: ' + alt);
  if (/Alex/.test(alt)) errors.push('name leaked in alt');
  await page.getByTestId('share-name-switch').click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${outDir}/player-sheet-name-on.png` });
  await saveImage(page, 'player-card-challenge');
  const alt2 = await page.getByTestId('share-image').getAttribute('alt');
  console.log(/Alex/.test(alt2) ? 'ok   name on: alt text has the first name' : 'FAIL name missing after switch');
  await ctx.close();
}
// 2. Player card, no challenge, a long name switched on (checks the name shrinks to fit, first name only)
{
  const { page, ctx } = await open('Alexandria-Montgomery-Jones Smith', 0);
  await page.getByRole('button', { name: /OVR/ }).first().click();
  await page.getByTestId('build-share').click();
  await page.getByTestId('share-image').waitFor({ timeout: 8000 });
  await page.getByTestId('share-name-switch').click();
  await page.waitForTimeout(900);
  await saveImage(page, 'player-card-long-name');
  await ctx.close();
}
// 3. Challenge invite
{
  const { page, ctx } = await open('Alex', 12);
  await page.locator('nav button, button', { hasText: 'Routine' }).last().click();
  await page.getByTestId('challenge-invite').waitFor();
  await page.getByTestId('challenge-invite').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${outDir}/routine-invite-button.png` });
  await page.getByTestId('challenge-invite').click();
  await page.getByTestId('share-image').waitFor({ timeout: 8000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${outDir}/challenge-sheet.png` });
  await saveImage(page, 'challenge-card');
  // Keyboard: Escape closes the sheet.
  await page.keyboard.press('Escape');
  await page.getByTestId('share-sheet').waitFor({ state: 'detached', timeout: 3000 });
  await ctx.close();
}

await browser.close();
await server.close?.();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
console.log('saved to', outDir);
