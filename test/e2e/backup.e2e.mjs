/* Browser checks for stronger passwords (PBKDF2) and locked backups:
   profiles and backups made by OLDER versions of REBORN must keep working.
   Run with:  npm run test:e2e   (it builds first, then serves dist/) */
import { chromium } from 'playwright';
import { createHash } from 'crypto';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };

const server = await startStaticServer('dist', 0);
const BASE = server.url;
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});

// What older versions stored: one round of SHA-256 over "salt:password".
const oldHash = (pw, salt) => createHash('sha256').update(salt + ':' + pw).digest('hex');
const OLD_SALT = 'm2k9x1lq8abc';
const oldEntry = { name: 'Oldie', salt: OLD_SALT, passHash: oldHash('pw1', OLD_SALT) };
const routine = JSON.stringify({ habits: [{ id: 'h1', name: 'Old habit', category: 'personal' }], logs: {}, skips: {}, restDays: [] });

async function deviceWith(seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  if (seed) {
    await ctx.addInitScript(s => {
      if (!localStorage.getItem('ops-log:__all__')) localStorage.setItem('ops-log:__all__', s);
    }, JSON.stringify(seed));
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  return { ctx, page, errors };
}
const storedList = page => page.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem('ops-log:__all__'))['profiles-list']));
async function unlock(page, name, pw) {
  await page.getByRole('button', { name }).click();
  await page.getByPlaceholder('Password', { exact: true }).fill(pw);
  await page.getByRole('button', { name: 'Unlock' }).click();
}
async function isIn(page) {
  const ok = await page.getByTitle('Switch profile').waitFor({ timeout: 6000 }).then(() => true, () => false);
  // A restored profile may show the welcome tour first; close it.
  if (ok && await page.getByTestId('guide-tour').waitFor({ timeout: 3000 }).then(() => true).catch(() => false)) {
    await page.getByTestId('guide').getByRole('button', { name: 'Skip' }).click();
    await page.getByTestId('guide').waitFor({ state: 'detached' });
  }
  return ok;
}

try {
  console.log('\n--- An old profile still unlocks, then gets the stronger password hash ---');
  {
    const { ctx, page, errors } = await deviceWith({
      'profiles-list': JSON.stringify([oldEntry]),
      'p:Oldie:routine-data': routine,
      'p:Oldie:guide': JSON.stringify({ tour: true, tips: {} }),
    });
    await page.goto(BASE);
    await unlock(page, 'Oldie', 'wrong');
    check('a wrong password is still refused', await page.getByText('Wrong password.').waitFor({ timeout: 5000 }).then(() => true, () => false));
    await page.getByPlaceholder('Password', { exact: true }).fill('pw1');
    await page.getByRole('button', { name: 'Unlock' }).click();
    check('the old password opens the old profile', await isIn(page));
    await page.waitForTimeout(600); // the profile list is saved after unlocking
    const after = (await storedList(page)).find(p => p.name === 'Oldie');
    check('the saved hash was upgraded to PBKDF2 (210,000 rounds)', /^pbkdf2-sha256\$210000\$[0-9a-f]{64}$/.test(after.passHash));
    check('with a new random salt', after.salt !== OLD_SALT && /^[0-9a-f]{32}$/.test(after.salt));

    // Gym progress page uses the same password check.
    const gp = await ctx.newPage();
    await gp.goto(BASE + '/gym-progress/');
    const lock = gp.getByLabel('Profile password');
    if (await lock.isVisible({ timeout: 4000 }).catch(() => false)) {
      await lock.fill('pw1');
      await gp.getByRole('button', { name: 'Unlock' }).click();
      check('Gym progress page unlocks with the upgraded password', await lock.waitFor({ state: 'detached', timeout: 4000 }).then(() => true, () => false));
    } else {
      check('Gym progress page opens', true);
    }
    await gp.close();

    await page.getByTitle('Switch profile').click();
  await page.getByRole('menuitem', { name: /Switch profile/ }).click();
    await unlock(page, 'Oldie', 'pw1');
    check('after the upgrade the same password still opens it', await isIn(page));
    check('no JavaScript errors', errors.length === 0);
    await ctx.close();
  }

  console.log('\n--- An old plain backup file still imports ---');
  {
    const { ctx, page, errors } = await deviceWith(null);
    await page.goto(BASE);
    const plain = {
      format: 'reborn-profile-v1', exportedAt: '2026-11-01T12:00:00.000Z', name: 'Oldie',
      passHash: oldEntry.passHash, salt: OLD_SALT,
      data: { 'routine-data': routine, guide: JSON.stringify({ tour: true, tips: {} }) },
    };
    await page.locator('input[type=file]').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(plain)) });
    await page.getByRole('button', { name: 'Oldie' }).waitFor({ timeout: 4000 });
    check('the plain backup imports without asking for a backup password', await page.getByRole('button', { name: 'Oldie' }).isVisible());
    await unlock(page, 'Oldie', 'pw1');
    check('and opens with its old password', await isIn(page));
    check('no JavaScript errors', errors.length === 0);
    await ctx.close();
  }

  console.log('\n--- A locked backup made from an old profile imports on a new phone ---');
  {
    const A = await deviceWith({
      'profiles-list': JSON.stringify([oldEntry]),
      'p:Oldie:routine-data': routine,
      'p:Oldie:guide': JSON.stringify({ tour: true, tips: {} }),
    });
    await A.page.goto(BASE);
    await A.page.getByRole('button', { name: 'Oldie' }).click();
    await A.page.getByText('Export backup').click();
    await A.page.getByPlaceholder('Password', { exact: true }).fill('pw1');
    const [download] = await Promise.all([
      A.page.waitForEvent('download'),
      A.page.getByRole('button', { name: 'Download backup' }).click(),
    ]);
    const path = await download.path();
    const text = await (await import('node:fs/promises')).readFile(path, 'utf8');
    check('the exported file is locked', JSON.parse(text).format === 'reborn-backup-encrypted-v1' && !text.includes('Old habit') && !text.includes(oldEntry.passHash));

    const B = await deviceWith(null);
    await B.page.goto(BASE);
    await B.page.locator('input[type=file]').setInputFiles(path);
    await B.page.getByLabel('Backup password').fill('pw1');
    await B.page.getByRole('button', { name: 'Unlock and import' }).click();
    await B.page.getByRole('button', { name: 'Oldie' }).waitFor({ timeout: 6000 });
    const entry = (await storedList(B.page)).find(p => p.name === 'Oldie');
    check('importing with the right password also upgrades the old hash', /^pbkdf2-sha256\$/.test(entry.passHash));
    await unlock(B.page, 'Oldie', 'pw1');
    check('the imported profile opens with the same password', await isIn(B.page));
    await B.page.locator('button', { hasText: 'Routine' }).last().click();
    await B.page.getByText('Old habit').first().waitFor({ timeout: 5000 }).catch(() => {});
    check('and has its habit', await B.page.getByText('Old habit').first().isVisible());
    check('no JavaScript errors', A.errors.length === 0 && B.errors.length === 0);
    await A.ctx.close(); await B.ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall backup/password e2e checks passed');
process.exit(failures ? 1 : 0);
