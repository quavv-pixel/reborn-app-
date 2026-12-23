// Builds the app the way production is (Supabase + Sentry + Stripe switched on, with fake
// addresses) into .csp-build/, then runs the Content-Security-Policy browser test on it.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = {
  ...process.env,
  VITE_SUPABASE_URL: 'https://abcdefgh.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'fake-anon-key',
  VITE_SENTRY_DSN: 'https://publickey@o123456.ingest.us.sentry.io/789',
  VITE_STRIPE_PAYMENT_LINK: 'https://buy.stripe.com/test_fake',
  VITE_STRIPE_PORTAL_URL: 'https://billing.stripe.com/p/login/test_fake',
};
const steps = [
  ['node_modules/vite/bin/vite.js', ['build', '--outDir', '.csp-build', '--emptyOutDir']],
  ['scripts/copy-car-fund.js', ['.csp-build']],
  ['scripts/build-sw.js', ['.csp-build']],
  ['test/e2e/csp.e2e.mjs', []],
];
for (const [script, args] of steps) {
  const r = spawnSync(process.execPath, [resolve(root, script), ...args], { cwd: root, env, stdio: 'inherit' });
  if (r.error) { console.error(`Could not start ${script}: ${r.error.message}`); process.exit(1); }
  if (r.status !== 0) process.exit(r.status ?? 1);
}
