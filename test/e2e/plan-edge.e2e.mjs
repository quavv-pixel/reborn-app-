/* "My plan" in a real browser: things a person does that the happy-path test doesn't. Each check failed before its fix.
   Run with:  npm run test:e2e   (it builds first) */
import { chromium } from 'playwright';
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };
const server = await startStaticServer('dist', 0);
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});

async function fresh(width = 390) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.goto(server.url);
  await page.getByText('+ New profile').click();
  await page.getByPlaceholder('Name').fill('Pat');
  await page.getByPlaceholder('Password', { exact: true }).fill('pw1');
  await page.getByPlaceholder('Confirm password').fill('pw1');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByTitle('Switch profile').waitFor();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByTestId('guide').waitFor({ state: 'detached' });
  return { ctx, page, errors };
}
async function openPlan(page, paste) {
  await page.locator('button', { hasText: 'Gym' }).last().click();
  await page.getByTestId('gym-plan-add').click();
  await page.getByTestId('plan-screen').waitFor();
  await page.getByTestId('plan-paste').fill(paste);
  await page.getByTestId('plan-save').click();
  await page.getByTestId('plan-today').waitFor();
}

try {
  console.log('\n--- Typing a grocery price with cents ---');
  {
    const { ctx, page, errors } = await fresh();
    await openPlan(page, 'Groceries\nMilk\t1\t$3.00');
    await page.getByTestId('plan-edit').click();
    const price = page.getByLabel('Price').first();
    await price.fill('');
    await price.pressSequentially('2.50');
    check('typing 2.50 shows 2.50 (not 250)', (await price.inputValue()) === '2.50');
    await price.fill('');
    await price.pressSequentially('0.5');
    check('typing 0.5 shows 0.5 (not 5)', (await price.inputValue()) === '0.5');
    await page.getByTestId('plan-edit').click();
    check('the total uses the typed price', /\$0\.50/.test(await page.getByTestId('plan-grocery-total').innerText()));
    check('no JavaScript errors', errors.length === 0);
    await ctx.close();
  }

  console.log('\n--- Escape while editing keeps what was typed ---');
  {
    const { ctx, page } = await fresh();
    await openPlan(page, 'Mon\tPush\tBench 4x6');
    await page.getByTestId('plan-edit').click();
    const box = page.getByLabel('Monday exercises, one per line');
    await box.click();
    await box.fill('Bench 4x6\nSquat 5x5');
    await page.keyboard.press('Escape');
    await page.getByTestId('plan-screen').waitFor({ state: 'detached' });
    await page.locator('button', { hasText: 'Gym' }).last().click();
    await page.getByText('Open plan').click();
    await page.getByTestId('plan-screen').waitFor();
    check('the new exercise is still there', /Squat/.test(await page.getByTestId('plan-week').textContent()));
    await ctx.close();
  }

  console.log('\n--- Very long words on a 320px phone ---');
  {
    const { ctx, page } = await fresh(320);
    const w = 'W'.repeat(70);
    await openPlan(page, `${'T'.repeat(80)} plan\nDaily targets\n${w} · ${w}\nMon\t${w}\t${w} 4x6, ${'E'.repeat(70)}\nFood\nWhen\tEat\tCook?\n${'x'.repeat(60)}\t${'y'.repeat(200)}\tYes\nGroceries\nItem\tBuy\tPrice\n${'g'.repeat(60)}\t${'q'.repeat(40)}\t$9.99\nPrep: ${'p'.repeat(300)}`);
    await page.waitForTimeout(300);
    const wide = await page.evaluate(() => { const el = document.querySelector('[data-testid=plan-screen] .max-w-md'); return el.scrollWidth - el.clientWidth; });
    check('the plan does not scroll sideways', wide <= 1);
    await ctx.close();
  }

  console.log('\n--- What you type is what is saved ---');
  {
    const { ctx, page } = await fresh();
    await openPlan(page, 'Daily targets\n2,000 calories · 150 g protein');
    await page.getByTestId('plan-edit').click();
    const box = page.getByLabel('Daily targets, one per line');
    await box.click();
    await box.fill('c'.repeat(100));
    await page.getByTestId('plan-edit').click();
    const shown = ((await page.getByTestId('plan-today').innerText()).match(/c+/) || [''])[0].length;
    check('a target longer than the limit is cut right away, not after a restart', shown <= 60);
    await ctx.close();
  }

  console.log('\n--- Delete plan can be undone ---');
  {
    const { ctx, page, errors } = await fresh();
    await openPlan(page, 'Daily targets\n2,000 calories · 150 g protein');
    await page.getByTestId('plan-delete').click();
    await page.getByTestId('plan-undo').waitFor({ timeout: 3000 });
    check('after Delete the plan is gone', (await page.getByTestId('plan-today').count()) === 0);
    check('an Undo bar says "Plan deleted"', /Plan deleted/.test(await page.getByTestId('plan-undo').innerText()));
    await page.getByTestId('plan-undo').getByRole('button', { name: 'Undo' }).click();
    await page.getByTestId('plan-today').waitFor({ timeout: 3000 });
    check('Undo brings the plan back, with its targets', /2,000 calories/.test(await page.getByTestId('plan-today').innerText()));
    check('the Undo bar goes away', (await page.getByTestId('plan-undo').count()) === 0);
    await page.reload();
    check('no JavaScript errors', errors.length === 0);
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall plan edge-case checks passed');
process.exit(failures ? 1 : 0);
