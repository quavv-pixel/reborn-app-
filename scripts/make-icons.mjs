// Draws the Trackrise app icons from the logo (a gold track that falls
// back and still reaches the top, on black), the same drawing as src/components/Logo.jsx (both
// read src/lib/logoMark.js).
// Run after changing the logo:  node scripts/make-icons.mjs
// Needs Playwright's Chromium (already used by the e2e tests).
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import { markSvg } from '../src/lib/logoMark.js';

const out = f => fileURLToPath(new URL(`../public/${f}`, import.meta.url));

// rx: corner rounding in viewBox units. Home-screen icons are full squares
// (the phone rounds them itself, and "maskable" icons must fill the square),
// with the mark shrunk a little so a circle-shaped mask never clips it.
// The browser-tab icon gets its own rounded corners and a full-size mark.
const svg = (rx, scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">${markSvg({ rx, scale })}</svg>`;

const icons = [
  { file: 'icon-512.png', size: 512, rx: 0, scale: 0.76 },
  { file: 'icon-192.png', size: 192, rx: 0, scale: 0.76 },
  { file: 'apple-touch-icon.png', size: 180, rx: 0, scale: 0.92 },
  { file: 'favicon.png', size: 32, rx: 22, scale: 1 },
];

const browser = await chromium.launch();
for (const { file, size, rx, scale } of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(rx, scale)}</body></html>`);
  await page.screenshot({ path: out(file), omitBackground: true });
  await page.close();
  console.log('wrote', file);
}
await browser.close();
