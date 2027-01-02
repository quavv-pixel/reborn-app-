// Makes everything the App Store and Google Play ask for, into store/:
//   store/ios/       6 screenshots, 1290 x 2796 (iPhone 6.7"/6.9" size)
//   store/android/   6 screenshots, 1080 x 2160, plus the 1024 x 500
//                    feature graphic and the 512 x 512 Play icon
// Each screenshot is the real app (the store build) with sample data, under
// a short caption, each in its own tab's colour.
// Run:  npm run store:assets   (builds the store version first)
// Needs Playwright's Chromium (already used by the e2e tests).
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'fs';
import { startStaticServer } from '../test/e2e/static-server.mjs';
import { sampleData } from './sample-data.mjs';
import { markSvg } from '../src/lib/logoMark.js';

const OUT = 'store';
for (const d of ['ios', 'android']) mkdirSync(`${OUT}/${d}`, { recursive: true });

const font = f => `data:font/woff2;base64,${readFileSync(`node_modules/@fontsource-variable/${f}/files/${f}-latin-wght-normal.woff2`).toString('base64')}`;
const FONTS = `@font-face{font-family:Outfit;src:url(${font('outfit')}) format('woff2');font-weight:100 900}
@font-face{font-family:Nunito;src:url(${font('nunito')}) format('woff2');font-weight:200 1000}`;

// What each screenshot says. Keep every claim true to the app.
const SHOTS = [
  { key: 'home', bg: ['#1a7ec2', '#8fd3ff'], ink: '#fff', tab: 'Home', title: 'Your whole day, one screen', sub: 'Habits, mood, gym and money at a glance' },
  { key: 'routine', bg: ['#6336bd', '#a98bf7'], ink: '#fff', tab: 'Routine', title: 'Build habits that stick', sub: 'Tick them off, keep your streak, get reminders' },
  { key: 'gym', bg: ['#ff8a4c', '#ffc08a'], ink: '#1d2233', tab: 'Gym', title: 'Log a set in seconds', sub: 'Pick a muscle and an exercise. Rest timer included' },
  { key: 'build', bg: ['#1d2233', '#4b5a8f'], ink: '#fff', title: 'Watch your score level up', sub: 'It grows with every habit, lift and dollar saved' },
  { key: 'budget', bg: ['#1a68b8', '#56b48a'], ink: '#fff', tab: 'Budget', title: 'Save for what matters', sub: 'A weekly plan, your bills and a savings goal' },
  { key: 'notes', bg: ['#f58bb6', '#ffc2b0'], ink: '#1d2233', tab: 'Notes', title: 'Keep every thought', sub: 'Quick notes with tags, pins and search' },
];

const server = await startStaticServer('.native-build', 0);
const browser = await chromium.launch();
const errors = [];

// 1. Real app screens at iPhone size (430 x 932 points, 3x pixels).
const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, colorScheme: 'light', isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(e.message));
await page.goto(server.url);
await page.getByText('+ New profile').click();
await page.getByPlaceholder('Name').fill('Alex');
await page.getByPlaceholder('Password', { exact: true }).fill('sample-pw');
await page.getByPlaceholder('Confirm password').fill('sample-pw');
await page.getByRole('button', { name: 'Create' }).click();
await page.getByTitle('Switch profile').waitFor();
await page.waitForTimeout(900);
await page.evaluate(data => {
  const all = JSON.parse(localStorage.getItem('ops-log:__all__') || '{}');
  for (const [k, v] of Object.entries(data)) all[k] = JSON.stringify(v);
  all['p:Alex:guide'] = JSON.stringify({ tour: true, tips: { home: true, gym: true, routine: true, budget: true, notes: true, build: true } });
  delete all['device:build-seen:Alex'];
  localStorage.setItem('ops-log:__all__', JSON.stringify(all));
}, sampleData('Alex'));
await page.reload();
await page.getByTitle('Switch profile').waitFor();

const cobble = await page.locator('.cobble svg').last().evaluate(n => n.outerHTML);   // for the Play banner

const raw = {};
for (const s of SHOTS) {
  if (s.tab) {
    await page.locator('nav button, button', { hasText: s.tab }).last().click();
    await page.locator('main').getByText('Loading…').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  } else {
    await page.locator('nav button, button', { hasText: 'Home' }).last().click();
    await page.getByTestId('ovr-pill').click();
  }
  await page.waitForTimeout(700);
  raw[s.key] = (await page.screenshot()).toString('base64');
  if (!s.tab) { await page.getByRole('button', { name: 'Close my build' }).click(); await page.waitForTimeout(300); }
}
await ctx.close();

// 2. Framed store screenshots: caption on top, the app below in a rounded frame.
async function frame(file, w, h, s) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  const u = w / 1290;                      // scale everything from the iPhone layout
  const shotW = Math.round(w * 0.72), shotH = Math.round(shotW * 932 / 430);
  await p.setContent(`<html><head><style>${FONTS}
    body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:linear-gradient(${s.bg[0]},${s.bg[1]});font-family:Nunito;color:${s.ink};display:flex;flex-direction:column;align-items:center}
    h1{font-family:Outfit;font-weight:800;font-size:${Math.round(92 * u)}px;line-height:1.05;margin:${Math.round(130 * u)}px ${Math.round(60 * u)}px 0;text-align:center;letter-spacing:-.01em}
    p{font-size:${Math.round(50 * u)}px;margin:${Math.round(36 * u)}px ${Math.round(110 * u)}px 0;text-align:center;font-weight:600;line-height:1.3}
    .shot{margin-top:${Math.round(80 * u)}px;width:${shotW}px;height:${shotH}px;border-radius:${Math.round(70 * u)}px;overflow:hidden;border:${Math.max(3, Math.round(10 * u))}px solid #fff;box-shadow:0 ${Math.round(40 * u)}px ${Math.round(110 * u)}px rgba(20,24,50,.28)}
    .shot img{width:100%;display:block}
  </style></head><body><h1>${s.title}</h1><p>${s.sub}</p><div class="shot"><img src="data:image/png;base64,${raw[s.key]}"></div></body></html>`);
  await p.waitForTimeout(150);
  await p.screenshot({ path: file });
  await p.close();
}
for (const [i, s] of SHOTS.entries()) {
  await frame(`${OUT}/ios/${i + 1}-${s.key}.png`, 1290, 2796, s);
  await frame(`${OUT}/android/${i + 1}-${s.key}.png`, 1080, 2160, s);
}

// 3. Google Play feature graphic (1024 x 500) and icon (512 x 512).
const art = await browser.newPage({ viewport: { width: 1024, height: 500 } });
await art.setContent(`<html><head><style>${FONTS}
  body{margin:0;width:1024px;height:500px;background:linear-gradient(#1a7ec2,#8fd3ff);display:flex;align-items:center;gap:56px;padding:0 90px;box-sizing:border-box;font-family:Nunito;color:#fff}
  .me{width:270px;flex:none} .me svg{width:100%;height:auto;display:block}
  h1{font-family:Outfit;font-weight:800;font-size:112px;margin:0;letter-spacing:.01em}
  p{font-size:36px;font-weight:700;margin:8px 0 0}
</style></head><body><div class="me">${cobble}</div>
<div><h1>Trackrise</h1><p>Every day is a fresh start.</p></div></body></html>`);
await art.waitForTimeout(150);
await art.screenshot({ path: `${OUT}/android/feature-graphic.png` });
await art.close();
const icon = await browser.newPage({ viewport: { width: 512, height: 512 } });
await icon.setContent(`<html><body style="margin:0;background:transparent"><svg viewBox="0 0 100 100" width="512" height="512">${markSvg({ rx: 0, scale: 0.86 })}</svg></body></html>`);
// 32-bit PNG with alpha, as Google Play asks (the icon itself is opaque).
await icon.screenshot({ path: `${OUT}/android/play-icon-512.png`, omitBackground: true });
await icon.close();

await browser.close();
await server.close?.();
console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'no page errors');
console.log(`saved to ${OUT}/ios and ${OUT}/android`);
