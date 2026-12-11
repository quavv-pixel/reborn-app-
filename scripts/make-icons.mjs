// Draws the REBORN app icons from the logo (a sun rising over the horizon on
// the sunrise gradient) — the same drawing as src/components/Logo.jsx.
// Run after changing the logo:  node scripts/make-icons.mjs
// Needs Playwright's Chromium (already used by the e2e tests).
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';

const out = f => fileURLToPath(new URL(`../public/${f}`, import.meta.url));

// rx: corner rounding in viewBox units. Home-screen icons are full squares
// (the phone rounds them itself, and "maskable" icons must fill the square);
// the browser-tab icon gets its own rounded corners.
const svg = rx => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4B3F8F"/><stop offset=".55" stop-color="#A9566F"/><stop offset="1" stop-color="#D98A5F"/>
    </linearGradient>
  </defs>
  <rect width="100" height="100" rx="${rx}" fill="url(#g)"/>
  <g fill="none" stroke="#fff" stroke-linecap="round">
    <path d="M50 22 V30 M27 31 L32.5 36.5 M73 31 L67.5 36.5 M17 52 H25 M83 52 H75" stroke-width="5.5"/>
    <path d="M22 62 H78" stroke-width="6"/>
    <path d="M33 73 H67" stroke-width="5" opacity=".75"/>
    <path d="M42 83 H58" stroke-width="4.5" opacity=".5"/>
  </g>
  <path d="M31 62 A19 19 0 0 1 69 62 Z" fill="#fff"/>
</svg>`;

const icons = [
  { file: 'icon-512.png', size: 512, rx: 0 },
  { file: 'icon-192.png', size: 192, rx: 0 },
  { file: 'apple-touch-icon.png', size: 180, rx: 0 },
  { file: 'favicon.png', size: 32, rx: 22 },
];

const browser = await chromium.launch();
for (const { file, size, rx } of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(rx)}</body></html>`);
  await page.screenshot({ path: out(file), omitBackground: true });
  await page.close();
  console.log('wrote', file);
}
await browser.close();
