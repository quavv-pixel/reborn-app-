// Type audit: walks every visible piece of text on each tab (phone size, 360px)
// and counts font sizes, weights and families, so "is the text big and clear
// enough, and do headings look different from body text?" has numbers.
// Run:  npm run build && node scripts/type-audit.mjs [out.json]
import { chromium, devices } from 'playwright';
import { writeFileSync } from 'fs';
import { startStaticServer } from '../test/e2e/static-server.mjs';
import { sampleData } from './sample-data.mjs';

const out = process.argv[2] || '';
const server = await startStaticServer('dist', 0);
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, colorScheme: 'dark' });
const page = await ctx.newPage();
await page.goto(server.url);
await page.waitForTimeout(500);
await page.getByText('+ New profile').click();
await page.getByPlaceholder('Name').fill('Alex');
await page.getByPlaceholder('Password', { exact: true }).fill('sample-pw');
await page.getByPlaceholder('Confirm password').fill('sample-pw');
await page.getByRole('button', { name: 'Create' }).click();
await page.getByTitle('Switch profile').waitFor();
await page.waitForTimeout(1200);
await page.evaluate(data => {
  const all = JSON.parse(localStorage.getItem('ops-log:__all__') || '{}');
  for (const [k, v] of Object.entries(data)) all[k] = JSON.stringify(v);
  all['p:Alex:guide'] = JSON.stringify({ tour: true, tips: { home: true, gym: true, routine: true, budget: true, notes: true, build: true } });
  localStorage.setItem('ops-log:__all__', JSON.stringify(all));
  localStorage.setItem('reborn:install-dismissed', '1');
}, sampleData('Alex'));
await page.reload();
await page.getByTitle('Switch profile').waitFor();

const collect = () => page.evaluate(() => {
  const rows = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent.trim();
    if (!text) continue;
    const el = n.parentElement;
    if (!el || el.closest('script,style,svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    rows.push({ text: text.slice(0, 40), size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), family: cs.fontFamily.split(',')[0].replace(/['"]/g, ''), tag: el.tagName.toLowerCase(), words: text.split(/\s+/).length });
  }
  return rows;
});

const all = [];
for (const t of ['Home', 'Routine', 'Gym', 'Budget', 'Notes']) {
  await page.locator('nav button, button', { hasText: t }).last().click();
  await page.waitForTimeout(700);
  for (const r of await collect()) all.push({ tab: t, ...r });
}
await browser.close();
await server.close?.();

const countBy = (rows, f) => rows.reduce((m, r) => { const k = f(r); m[k] = (m[k] || 0) + 1; return m; }, {});
const total = all.length;
const pct = n => `${Math.round((n / total) * 100)}%`;
const under = px => all.filter(r => r.size < px).length;
const heads = all.filter(r => /^h[1-3]$/.test(r.tag));
const summary = {
  textPieces: total,
  smallest: Math.min(...all.map(r => r.size)),
  under12: `${under(12)} (${pct(under(12))})`,
  under14: `${under(14)} (${pct(under(14))})`,
  under16: `${under(16)} (${pct(under(16))})`,
  bySize: Object.fromEntries(Object.entries(countBy(all, r => r.size)).sort((a, b) => a[0] - b[0])),
  byWeight: countBy(all, r => r.weight),
  byFamily: countBy(all, r => r.family),
  headings: { count: heads.length, weights: countBy(heads, r => r.weight), sizes: countBy(heads, r => r.size), families: countBy(heads, r => r.family) },
  bodyWeightMostCommon: Object.entries(countBy(all.filter(r => r.family.startsWith('Nunito')), r => r.weight)).sort((a, b) => b[1] - a[1])[0],
  smallestExamples: all.filter(r => r.size < 12).slice(0, 8).map(r => `${r.tab}: "${r.text}" ${r.size}px`),
};
console.log(JSON.stringify(summary, null, 2));
if (out) writeFileSync(out, JSON.stringify({ summary, all }, null, 1));
