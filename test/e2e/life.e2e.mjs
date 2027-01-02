/* Browser checks for the Mended One, the sunrise, coloured habits, the muscle map, the
   savings climb, paper notes and "pick a habit first". Screenshots go to $SHOTS if it is set.
   Run with:  npm run test:e2e   (it builds first, then serves dist/) */
import { chromium } from 'playwright';
import pkg from '@axe-core/playwright';
const AxeBuilder = pkg.default || pkg;
import { startStaticServer } from './static-server.mjs';

let failures = 0;
const check = (label, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + label); if (!cond) failures++; };
const server = await startStaticServer('dist', 0);
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const pad = n => String(n).padStart(2, '0');
const day = o => { const d = new Date(); d.setDate(d.getDate() + o); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

async function open(options = {}, seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...options });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  if (seed) await page.addInitScript(s => { if (!localStorage.getItem('ops-log:__all__')) localStorage.setItem('ops-log:__all__', s); }, JSON.stringify(seed));
  await page.goto(server.url);
  return { ctx, page, errors,
    nav: async n => { await page.locator('nav button', { hasText: n }).last().click(); await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden' }).catch(() => {}); },
    shot: async n => { if (process.env.SHOTS) { await page.waitForTimeout(1200); await page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); } },
    form: () => page.locator('[data-testid=home-hero] .mascot').getAttribute('data-stage'),
    sun: () => page.locator('[data-testid=home-hero] .sunrise').getAttribute('data-light') };
}
// Every shape of every visible character must sit inside its own drawing (mirrored parts once flew off).
const loose = page => page.evaluate(() => [...document.querySelectorAll('.mascot')].filter(v => v.getBoundingClientRect().width).flatMap(v => {
  const b = v.getBoundingClientRect(), p = b.width * 0.08;
  return [...v.querySelectorAll('path, ellipse, rect')].filter(e => { const r = e.getBoundingClientRect(); return r.left < b.left - p || r.right > b.right + p || r.bottom > b.bottom + p; });
}).length);
const store = data => ({ 'profiles-list': JSON.stringify([{ name: 'Sam', passHash: 'x', salt: 's' }]), 'device:last-profile': JSON.stringify('Sam'),
  ...Object.fromEntries(Object.entries({ guide: { tour: true, ovr: true, tips: { home: true, gym: true, routine: true, budget: true, notes: true } }, ...data }).map(([k, v]) => [`p:Sam:${k}`, JSON.stringify(v)])) });
const misses = [5, 11, 12, 19, 33, 34, 35, 47], shown = Array.from({ length: 58 }, (_, i) => i + 1).filter(n => !misses.includes(n)); // 50 days
const full = store({
  'routine-data': { friend: 'Koa', schedule: [], moodLog: { [day(0)]: 3 }, skips: {}, restDays: [], habits: [{ id: 'w', name: 'Walk for 10 minutes', category: 'health' }, { id: 'r', name: 'Read 10 pages', category: 'personal' }, { id: 'b', name: 'Make my bed', category: 'personal', time: '07:30' }], logs: Object.fromEntries(shown.map(n => [day(-n), ['w', 'r', 'b']])) },
  'gym-data': { split: ['Push', 'Pull', 'Legs', 'Rest', 'Push', 'Legs', 'Rest'].map((type, i) => ({ day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i], type })), favorites: [], workouts: [[-2, 'Squat', 185], [-3, 'Bench Press', 135], [-3, 'Barbell Row', 115], [-9, 'Squat', 175], [-16, 'Squat', 165], [-23, 'Squat', 155]].map(([o, exercise, weight], i) => ({ id: 'g' + i, date: day(o), exercise, muscle: '', sets: '3', reps: '5', weight: String(weight) })) },
  'budget-data': { transactions: [], weeklyIncome: 600, weeklyPlan: [], bills: [], billPayments: {}, goal: { name: 'Car', target: 3000, saved: 1145, targetDate: day(200), history: [200, 150, 300, 125, 370].map((amount, i) => ({ id: 'd' + i, amount, date: day(-40 + i * 9) })) } },
  'notes-data': { notes: [['Ask about the Saturday shift', 'General', true], ['Squat felt easy at 185. Try 190.', 'Gym'], ['Gift idea: that blue scarf', 'Idea'], ['Car insurance quote: $92 a month', 'Money']].map(([text, tag, pinned], i) => ({ id: 'n' + i, text, tag, pinned: !!pinned, createdAt: day(0) })) },
});

try {
  console.log('\n--- A brand-new person: a habit first, a profile after ---');
  {
    const a = await open(); const { page } = a;
    await page.getByText('Start with one small thing.').waitFor();
    check('the first screen offers habits, and does not ask who you are', (await page.getByTestId('first-pick').count()) === 7 && (await page.getByText("Who's this?").count()) === 0);
    await a.shot('1-first-visit');
    await page.getByTestId('first-pick').filter({ hasText: 'Walk for 10 minutes' }).click();
    await page.getByTestId('first-pick').filter({ hasText: 'Read 10 pages' }).click();
    check('it says what is next', /2 picked\. Make a profile to keep them\./.test(await page.getByTestId('first-pick-next').innerText()));
    await page.getByText('+ New profile').click();
    await page.getByPlaceholder('Name').fill('Alex'); await page.getByPlaceholder('Password', { exact: true }).fill('pw'); await page.getByPlaceholder('Confirm password').fill('pw');
    await page.getByRole('button', { name: 'Create' }).click();
    await page.getByTestId('home-headline').waitFor();
    check('the picked habits are waiting on Home', (await page.getByTestId('home-today').locator('li').count()) === 2 && /Let’s go, Alex/.test(await page.getByTestId('home-headline').innerText()));
    check('it lies in pieces before sunrise', await a.form() === 'shards' && await a.sun() === '0.00');
    await page.getByRole('button', { name: 'Done today: Walk for 10 minutes' }).click();
    check('the first tick gets it up with one gold crack, and the sun starts to rise', await a.form() === 'risen' && await a.sun() === '0.50' && (await page.locator('[data-testid=home-hero] .seam').count()) === 1);
    await page.getByRole('button', { name: 'Done today: Read 10 pages' }).click();
    check('all done: full sun, happy, said plainly', await a.sun() === '1.00' && (await page.locator('[data-testid=home-hero] .mascot').getAttribute('data-mood')) === 'happy' && /You did it/.test(await page.getByTestId('home-headline').innerText()));
    await page.waitForTimeout(5500); await page.locator('.app-scroll').evaluate(e => { e.scrollTop = 0; }); await a.shot('2-first-day-done');
    await page.waitForTimeout(800); await page.reload();
    await page.getByTestId('home-headline').waitFor();
    check('it is all still there after a reload', await a.form() === 'risen');
    check('no JavaScript errors', a.errors.length === 0); a.errors.forEach(e => console.log('      ', e));
    await a.ctx.close();
  }

  console.log('\n--- Fifty days in ---');
  {
    const a = await open({}, full); const { page } = a;
    await page.getByTestId('crack-line').waitFor();
    check('day 50: crowned, 8 of 10 cracks, next in 10 days', await a.form() === 'crowned' && /8 of 10 cracks are gold\. The next one heals in 10 more days\./.test(await page.getByTestId('crack-line').innerText()));
    check('the bar agrees (two thirds of the way from 30 to 60)', /^66\./.test(await page.getByTestId('crack-bar').evaluate(b => b.style.width)));
    check('the character is in one piece', await loose(page) === 0);
    check('today’s habits come straight after the scene, on the first screen', await page.getByTestId('home-today').evaluate(e => e.previousElementSibling.dataset.testid === 'home-hero' && e.getBoundingClientRect().bottom <= [...document.querySelectorAll('nav')].pop().getBoundingClientRect().top + 1));
    await a.shot('3-home');
    await a.nav('Gym');
    check('the muscle map shows what was trained', /quads/.test(await page.locator('.body-map').getAttribute('aria-label')) && /chest/.test(await page.locator('.body-map').getAttribute('aria-label')));
    await page.getByRole('group', { name: 'Muscle groups', exact: true }).getByRole('button', { name: 'Legs' }).click();
    await page.getByTestId('exercise-chips').getByRole('button', { name: 'Squat', exact: true }).click();
    check('the strength chart runs from the first lift to the last', /from 155 lb to 185 lb/.test(await page.getByTestId('strength-chart').locator('svg').getAttribute('aria-label')));
    await a.shot('4-gym');
    await a.nav('Routine'); await a.shot('5-routine');
    await a.nav('Budget');
    check('the climb matches the savings', (await page.locator('.climb').getAttribute('aria-label')) === '38% of the way up');
    await a.shot('6-budget');
    await a.nav('Notes'); check('notes are on paper', (await page.locator('.paper').count()) === 4); await a.shot('7-notes');
    await page.getByTestId('ovr-pill').click(); await page.getByTestId('build-screen').waitFor();
    check('Score: every stat name can be read in full', await page.getByTestId('stat-name').evaluateAll(els => els.length === 6 && els.every(e => e.scrollWidth <= e.clientWidth)));
    await a.shot('8-score');
    await page.getByRole('button', { name: 'Close my build' }).click();
    await a.nav('Home'); await page.getByTestId('open-me').click();
    const card = page.getByTestId('friend-card');
    check('its name and five forms, one still locked', /Koa/.test(await card.innerText()) && (await card.locator('.forms li').count()) === 5 && (await card.locator('.locked').count()) === 1);
    check('all five forms are in one piece', await loose(page) === 0);
    await page.getByLabel('Give it your own name').fill('Rocky');
    await a.shot('9-me'); await page.getByTestId('me-scroll').evaluate(e => { e.scrollTop = 9999; }); await a.shot('9-me-more');
    await page.getByRole('button', { name: 'Close Me' }).click();
    await page.waitForTimeout(800); await page.reload(); await page.getByTestId('crack-line').waitFor();
    check('the new name is remembered', /^Rocky/.test(await page.locator('[data-testid=home-hero] .mascot').getAttribute('aria-label')));

    console.log('\n--- Days shown up never go down ---');
    await a.nav('Routine');
    for (const n of ['Walk for 10 minutes', 'Read 10 pages', 'Make my bed']) { await page.getByRole('button', { name: `Delete ${n}` }).click(); await page.getByRole('button', { name: `Delete ${n}` }).waitFor({ state: 'detached' }); }
    await a.nav('Home');
    check('deleting every habit keeps all 50 days and all 8 gold cracks', /8 of 10 cracks/.test(await page.getByTestId('crack-line').innerText()) && /^50 days shown up/.test(await page.getByTestId('shown-up').getAttribute('aria-label')));
    check('no JavaScript errors', a.errors.length === 0); a.errors.forEach(e => console.log('      ', e));
    await a.ctx.close();
  }

  console.log('\n--- Nine habits, nine balloons ---');
  {
    const names = ['WAKE UP EARLY', 'WORK OUT', 'CARDIO', 'SLEEP EARLY', 'OMAD', 'NO JUNK FOOD', 'Read 10 pages', 'Drink 8 glasses of water', 'No phone after 11pm'];
    const times = ['09:30', '10:00', '11:30', '23:30'];
    const habits = names.map((name, i) => ({ id: 'h' + i, name, category: 'health', ...(times[i] ? { time: times[i] } : {}) }));
    const a = await open({}, store({ 'routine-data': { schedule: [], moodLog: {}, habits, logs: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [day(-i - 1), habits.filter((_, k) => (k + i) % 3).map(h => h.id)])) } })); const { page } = a;
    await page.getByTestId('home-headline').waitFor();
    const up = () => page.locator('.balloon[data-on="1"]').count(), lift = () => page.locator('.rig').getAttribute('data-lift');
    check('all nine are on Home, none hidden away', (await page.getByTestId('home-today').getByRole('button', { name: /^Done today: / }).count()) === 9);
    check('every one is on the first screen, above the menu', await page.evaluate(() => { const nav = [...document.querySelectorAll('nav')].pop().getBoundingClientRect().top; return [...document.querySelectorAll('.balloon-btn .name')].every(e => e.getBoundingClientRect().bottom <= nav); }));
    check('no balloons and no lift yet', await up() === 0 && await lift() === '0.00'); await a.shot('11-nine-0');
    for (const [i, n] of names.entries()) {
      await page.getByRole('button', { name: `Done today: ${n}` }).click();
      if (i === 3) { check('four ticks: four balloons, and Cobble is on the way up', await up() === 4 && await lift() === '0.44'); await page.waitForTimeout(5200); await a.shot('12-nine-4'); }
    }
    check('nine ticks: nine balloons, all the way up', await up() === 9 && await lift() === '1.00' && /made it to the sunshine/.test(await page.getByTestId('home-hero').innerText()));
    await page.waitForTimeout(5200);
    check('the balloons stay clear of the headline', await page.evaluate(() => { const top = Math.min(...[...document.querySelectorAll('.balloon ellipse:first-of-type')].map(e => e.getBoundingClientRect().top)); return top >= document.querySelector('.look-head').getBoundingClientRect().bottom - 6; }));
    await a.shot('13-nine-9');
    await page.getByRole('button', { name: 'Done today: OMAD' }).click();
    check('unticking lets one balloon go', await up() === 8);
    for (const look of ['Records', 'Gems', 'Buddies', 'Balloons']) {
      await page.getByRole('button', { name: /Edit Home/ }).click(); await page.getByTestId('home-looks').getByRole('button', { name: look }).click(); await page.getByTestId('edit-home').getByRole('button', { name: 'Done' }).click();
      if (look === 'Records') await page.getByTestId('home-today').locator('li button').filter({ hasText: 'OMAD' }).click();
      const tick = page.getByRole('button', { name: 'Done today: OMAD' });
      await tick.click(); const on = await tick.getAttribute('aria-pressed'), all = await page.getByText('9/9 habits done today').count(); await page.locator('.app-scroll').evaluate(e => { e.scrollTop = 0; }); await page.waitForTimeout(700); await a.shot('14-look-' + look);
      await tick.click();
      check(`${look}: ticks and unticks a habit, fits the width`, on === 'true' && all === 1 && (await tick.getAttribute('aria-pressed')) === 'false' && await page.evaluate(() => { const s = document.querySelector('.app-scroll'); return s.scrollWidth <= s.clientWidth; }));
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze(); violations.forEach(v => v.nodes.forEach(n => console.log('      ', v.id, n.html.slice(0, 130), (n.any[0] || {}).message)));
      check(`${look}: no accessibility violations`, violations.length === 0);
      await page.waitForTimeout(700); await page.reload(); await page.getByTestId('home-headline').waitFor({ state: 'attached' });
      check(`${look}: still there after reopening`, (await page.locator('.look').getAttribute('class')).includes(look.toLowerCase()));
    }
    await a.nav('Gym'); check('each tab wears its own colour', await page.evaluate(() => document.documentElement.dataset.look === 'gym' && document.querySelector('meta[name="theme-color"]').content === '#ff8a4c'));
    check('no JavaScript errors', a.errors.length === 0); await a.ctx.close();
  }

  console.log('\n--- Day 7 ---');
  {
    const a = await open({}, store({ 'routine-data': { schedule: [], moodLog: {}, habits: [{ id: 'w', name: 'Walk for 10 minutes', category: 'health' }], logs: Object.fromEntries([1, 2, 3, 4, 5, 6].map(n => [day(-n), ['w']])) } }));
    await a.page.getByRole('button', { name: 'Done today: Walk for 10 minutes' }).click();
    await a.page.getByTestId('milestone').waitFor();
    check('the milestone shows it standing', (await a.page.getByTestId('milestone').locator('.mascot').getAttribute('data-stage')) === 'standing');
    await a.shot('10-day-7'); await a.ctx.close();
  }

  console.log('\n--- A tick made while a deleted habit slides away is kept ---');
  {
    const a = await open({}, store({ 'routine-data': { schedule: [], moodLog: {}, habits: [{ id: 'w', name: 'Walk' }, { id: 'r', name: 'Read' }], logs: {} } }));
    await a.page.waitForTimeout(2600);   // the slide only runs once the animation helper has loaded
    await a.nav('Routine');
    await a.page.getByRole('button', { name: 'Delete Walk' }).waitFor();
    const during = await a.page.evaluate(async () => {
      document.querySelector('[aria-label="Delete Walk"]').click();
      await new Promise(r => setTimeout(r, 60));
      const sliding = !!document.querySelector('[data-habit-id=w]');
      document.querySelector('[data-habit-id=r] button[aria-pressed]').click();
      return sliding;
    });
    await a.page.getByTestId('habit-undo').waitFor(); await a.page.waitForTimeout(800);
    const saved = await a.page.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem('ops-log:__all__'))['p:Sam:routine-data']));
    check('the tap really landed mid-slide', during);
    check('Walk is deleted and the tick on Read is still there', saved.habits.length === 1 && (saved.logs[day(0)] || []).includes('r'));
    await a.page.getByTestId('habit-undo').getByRole('button', { name: 'Undo' }).click(); await a.page.waitForTimeout(800);
    const back = await a.page.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem('ops-log:__all__'))['p:Sam:routine-data']));
    check('Undo brings Walk back and keeps the tick', back.habits.length === 2 && (back.logs[day(0)] || []).includes('r'));
    await a.ctx.close();
  }

  console.log('\n--- Incomplete saved data still opens ---');
  {
    const a = await open({}, store({ 'gym-data': {}, 'budget-data': { goal: { name: 'Car', target: 500, saved: 20 } }, 'notes-data': { notes: [{ id: '1' }] }, 'routine-data': { habits: [{ id: 'w', name: 'Walk' }], logs: { [day(-1)]: ['w'], [day(-2)]: null } } }));
    await a.page.getByTestId('home-headline').waitFor();
    for (const t of ['Gym', 'Routine', 'Budget', 'Notes', 'Home']) await a.nav(t);
    check('every tab opens, and the good part of the data is still there', (await a.page.getByText('Something went wrong').count()) === 0 && /^1 day shown up/.test(await a.page.getByTestId('shown-up').getAttribute('aria-label')) && a.errors.length === 0);
    await a.nav('Notes'); await a.page.getByTestId('avatar-menu').click(); await a.page.getByTestId('menu-switch').click();
    await a.page.getByText('+ New profile').click(); await a.page.getByPlaceholder('Name').fill('Two'); await a.page.getByPlaceholder('Password', { exact: true }).fill('p'); await a.page.getByPlaceholder('Confirm password').fill('p'); await a.page.getByRole('button', { name: 'Create' }).click();
    check('the next profile opens on Home, not on the last person’s tab', await a.page.getByTestId('home-headline').waitFor().then(() => true, () => false));
    await a.ctx.close();
  }

  console.log('\n--- The top bar, with the Score arrow showing ---');
  {
    const a = await open({}, full); const tight = [];
    check('the Score arrow is showing (the widest the bar gets)', /[▲▼]/.test(await a.page.getByTestId('ovr-pill').innerText()));
    for (const width of [320, 344, 360, 375, 390, 393, 412, 430]) {
      await a.page.setViewportSize({ width, height: 700 }); await a.page.waitForTimeout(80);
      const gap = await a.page.locator('.app-header').evaluate(h => { const [logo, tools] = h.firstElementChild.children, r = tools.getBoundingClientRect(); return r.right > innerWidth - 8 ? -1 : r.left - Math.max(...[...logo.children].map(c => c.getBoundingClientRect().right)); });
      if (gap < 6) tight.push(`${width}px (gap ${Math.round(gap)})`);
    }
    check(`the name never touches the buttons, on any phone width ${tight.join(', ')}`, tight.length === 0); await a.ctx.close();
  }

  for (const width of [320, 390]) {
    console.log(`\n--- Fits ${width}px ---`);
    const a = await open({ viewport: { width, height: 640 } }, full);
    for (const t of ['Home', 'Gym', 'Routine', 'Budget', 'Notes']) {
      await a.nav(t);
      const wide = await a.page.evaluate(() => { const s = document.querySelector('.app-scroll'); return s.scrollWidth - s.clientWidth; });
      check(`${t}: nothing sticks out`, wide <= 0);
      if (t === 'Routine') check('Routine: every habit name can be read in full', await a.page.getByTestId('habit-name').evaluateAll(els => els.length === 3 && els.every(e => e.clientWidth > 90 && e.scrollHeight <= e.clientHeight + 2)));
      if (width === 320) await a.shot(`s-${t.toLowerCase()}`);
    }
    await a.ctx.close();
  }
  {
    const long = 'Supercalifragilistic'.repeat(4), logs = Object.fromEntries(Array.from({ length: 120 }, (_, i) => [day(-i - 1), ['w']]));
    const x = await open({ viewport: { width: 320, height: 640 } }, store({ 'routine-data': { friend: 'W'.repeat(20), habits: [{ id: 'w', name: long }], logs }, 'gym-data': { workouts: [[0, '185'], [-9, '100']].map(([o, weight], i) => ({ id: 'g' + i, date: day(o), exercise: long, sets: '3', reps: '5', weight })) },
      'budget-data': { weeklyIncome: 99999999, goal: { name: long, target: 123456789, saved: 98765432.1, history: [] } }, 'notes-data': { notes: [{ id: 'n', text: long, tag: 'Idea', pinned: true, createdAt: day(0) }] } }));
    const wide = []; for (const t of ['Home', 'Gym', 'Routine', 'Budget', 'Notes']) { await x.nav(t); if (await x.page.evaluate(() => { const s = document.querySelector('.app-scroll'); return s.scrollWidth > s.clientWidth; })) wide.push(t); }
    check(`very long words and huge amounts still fit 320px ${wide.join(' ')}`, wide.length === 0); await x.ctx.close();
    const a = await open({ viewport: { width: 320, height: 640 } });
    await a.page.getByTestId('first-pick').first().waitFor();
    check('first screen fits 320px', await a.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await a.shot('s-first'); await a.ctx.close();
    const calm = await open({ reducedMotion: 'reduce' }, full);
    await calm.page.getByRole('button', { name: 'Done today: Read 10 pages' }).click(); await calm.page.waitForTimeout(200);
    check('Reduce Motion: the scene is completely still', (await calm.page.getByTestId('home-hero').evaluate(e => e.getAnimations({ subtree: true }).length)) === 0);
    await calm.ctx.close();
  }
} catch (e) { console.log('  FAIL test crashed: ' + e.message.split('\n').slice(0, 3).join(' ')); failures++; }
finally { await browser.close(); await server.close(); }
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall life e2e checks passed');
process.exit(failures ? 1 : 0);
