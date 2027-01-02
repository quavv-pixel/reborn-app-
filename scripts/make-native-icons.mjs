// Draws the App Store / Google Play icons and launch screens from the logo
// (src/lib/logoMark.js), into the native projects made by Capacitor.
// Run after changing the logo:  node scripts/make-native-icons.mjs
// Needs Playwright's Chromium (already used by the e2e tests).
import { chromium } from 'playwright';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { markSvg } from '../src/lib/logoMark.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const res = `${root}android/app/src/main/res`;
const BG = '#FFFFFF'; // the app's background when it opens

const pngSize = f => { const b = readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

const browser = await chromium.launch();
async function draw(file, w, h, body, transparent = false) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<html><body style="margin:0;width:${w}px;height:${h}px;background:${transparent ? 'transparent' : BG};display:flex;align-items:center;justify-content:center">${body}</body></html>`);
  await page.screenshot({ path: file, omitBackground: transparent });
  await page.close();
}
const svg = (opts, size = '100%') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${markSvg(opts)}</svg>`;

// Android: legacy square + round icons, and the adaptive-icon foreground
// (the mark alone, kept inside the 66/108 "safe zone" every mask shape keeps).
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(dens)) {
  const s = Math.round(48 * k), f = Math.round(108 * k);
  await draw(`${res}/mipmap-${d}/ic_launcher.png`, s, s, svg({ rx: 12, scale: 0.86 }), true);
  await draw(`${res}/mipmap-${d}/ic_launcher_round.png`, s, s, svg({ rx: 50, scale: 0.8 }), true);
  await draw(`${res}/mipmap-${d}/ic_launcher_foreground.png`, f, f, svg({ tile: false, scale: 0.58 }), true);
}

// Launch screens (Android splash.png in every size, iOS Splash): white with
// the logo in the middle, at the sizes Capacitor's template already uses.
const splashes = readdirSync(res).filter(d => d.startsWith('drawable')).map(d => `${res}/${d}/splash.png`).filter(existsSync);
const iosSplash = `${root}ios/App/App/Assets.xcassets/Splash.imageset`;
if (existsSync(iosSplash)) splashes.push(...readdirSync(iosSplash).filter(f => f.endsWith('.png')).map(f => `${iosSplash}/${f}`));
for (const f of splashes) {
  const { w, h } = pngSize(f);
  await draw(f, w, h, svg({ rx: 24 }, `${Math.round(Math.min(w, h) * 0.32)}px`));
}

// iOS: one 1024 x 1024 icon, a full square with no transparency (Apple
// rounds the corners itself and rejects icons with see-through pixels).
const iosIcon = `${root}ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`;
if (existsSync(iosIcon)) await draw(iosIcon, 1024, 1024, svg({ rx: 0, scale: 0.92 }));

await browser.close();
console.log(`icons and ${splashes.length} launch screens written`);
