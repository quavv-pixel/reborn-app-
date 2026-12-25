/* Crash reports must never carry a login token (src/lib/scrub.js). */
import assert from 'node:assert/strict';
import { scrubText, scrubEvent, scrubBreadcrumb, REDACTED } from '../src/lib/scrub.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';

test('password-reset link: access and refresh tokens are removed, type stays', () => {
  const out = scrubText(`https://app.example/#access_token=${JWT}&expires_in=3600&refresh_token=abc123def&type=recovery`);
  assert.ok(!out.includes(JWT) && !out.includes('abc123def'), out);
  assert.ok(out.includes('type=recovery') && out.includes('expires_in=3600'), out);
  assert.ok(out.includes(`access_token=${REDACTED}`), out);
});

test('PKCE ?code= and token_hash are removed', () => {
  const out = scrubText('https://app.example/?code=9f8e7d6c-1234&next=/home&token_hash=pkce_abc');
  assert.equal(out, `https://app.example/?code=${REDACTED}&next=/home&token_hash=${REDACTED}`);
});

test('backend ?token= is removed', () => {
  assert.equal(scrubText('http://localhost:3131/?token=AbCdEf123456'), `http://localhost:3131/?token=${REDACTED}`);
});

test('a bare JWT or Bearer header inside an error message is removed', () => {
  assert.ok(!scrubText(`Request failed: ${JWT}`).includes(JWT));
  assert.equal(scrubText('auth: Bearer abcdefghijkl123'), `auth: Bearer ${REDACTED}`);
});

test('ordinary text is left alone', () => {
  const s = "Cannot read properties of undefined (reading 'map') at https://app.example/assets/main.js:1:200";
  assert.equal(scrubText(s), s);
  assert.equal(scrubText(''), '');
  assert.equal(scrubText(undefined), undefined);
});

test('a whole Sentry event is cleaned: url, headers, message, exceptions, breadcrumbs', () => {
  const ev = scrubEvent({
    message: `boom ${JWT}`,
    request: { url: `https://app/#access_token=${JWT}`, query_string: 'code=abc', headers: { Referer: 'https://app/?code=x', 'User-Agent': 'UA' }, cookies: 'a=b' },
    exception: { values: [{ type: 'Error', value: `bad token ${JWT}` }] },
    breadcrumbs: [{ category: 'navigation', data: { from: '/?code=abc', to: '/home' } }, { message: `fetch ${JWT}` }],
  });
  const all = JSON.stringify(ev);
  assert.ok(!all.includes(JWT), all);
  assert.ok(!all.includes('code=abc') && !all.includes('code=x'), all);
  assert.equal(ev.request.headers['User-Agent'], 'UA');
  assert.equal(ev.request.headers.Referer, REDACTED);
  assert.equal(ev.breadcrumbs[0].data.to, '/home');
});

test('scrubEvent never throws; strange input passes through or is dropped', () => {
  assert.equal(scrubEvent(null), null);
  const frozen = Object.freeze({ request: Object.freeze({ url: '?token=abcdef' }) });
  assert.doesNotThrow(() => scrubEvent(frozen));
  assert.deepEqual(scrubBreadcrumb({ category: 'ui.click' }), { category: 'ui.click' });
});

console.log(`\nscrub: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
