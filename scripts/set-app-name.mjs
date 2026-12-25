// Changes the app's name everywhere a person can read it.
//   node scripts/set-app-name.mjs "Old name" "New name"
// It leaves alone the hidden names that would break something if they changed:
// REBORN_* settings in Vercel and GitHub, saved-data keys (all lower case), the
// store id com.rebornlife.app, the web address, and the name in the browser's
// password prompt (changing that makes phones forget the saved password).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error('Usage: node scripts/set-app-name.mjs "Old name" "New name"'); process.exit(1); }
const places = ['src', 'public', 'index.html', 'capacitor.config.json', 'android/app/src/main/res/values', 'ios/App/App/Info.plist', 'store', 'scripts', 'api', 'middleware.js', 'server', 'test'];
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', ...places], { encoding: 'utf8' }).split('\n')
  .filter(f => /\.(jsx?|mjs|css|html|json|xml|plist|md)$/.test(f) && !f.endsWith('set-app-name.mjs'));
const re = new RegExp(`(?<!realm=\\\\?")(?<![A-Za-z_])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z_])`, 'g');
let total = 0;
for (const f of files) {
  let s; try { s = readFileSync(f, 'utf8'); } catch { continue; }   // deleted but still listed
  const n = (s.match(re) || []).length;
  if (n) { writeFileSync(f, s.replace(re, () => to)); total += n; console.log(`${n}\t${f}`); }
}
console.log(`${total} places changed from ${from} to ${to}`);
