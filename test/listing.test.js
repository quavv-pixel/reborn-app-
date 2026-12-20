/* Store listing text (store/LISTING.md) stays within each store's limits. */
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';

// Windows checkouts may turn line endings into CRLF; read the text the same either way.
const md = readFileSync(new URL('../store/LISTING.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const field = name => {
  const m = md.match(new RegExp(`<!-- ${name} -->\\r?\\n([\\s\\S]*?)\\r?\\n<!-- /${name} -->`));
  assert.ok(m, `missing <!-- ${name} --> section`);
  return m[1].trim();
};
// Apple and Google limits (characters).
const LIMITS = { name: 30, subtitle: 30, promo: 170, keywords: 100, short: 80, description: 4000, review: 4000 };

let passed = 0, failed = 0;
for (const [name, max] of Object.entries(LIMITS)) {
  try {
    const len = [...field(name)].length;
    assert.ok(len > 0 && len <= max, `${name}: ${len} characters (max ${max})`);
    passed++; console.log(`  ok   ${name}: ${len}/${max}`);
  } catch (e) { failed++; console.log('  FAIL ' + e.message); }
}
try {
  const kw = field('keywords');
  assert.ok(!/,\s/.test(kw), 'keywords: no spaces after commas (they count toward the 100)');
  passed++; console.log('  ok   keywords format');
} catch (e) { failed++; console.log('  FAIL ' + e.message); }

console.log(`\nlisting: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
