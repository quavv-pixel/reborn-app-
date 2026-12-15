/* Tests for the Supabase keep-alive. No real network calls. */
import assert from 'node:assert/strict';
import handler, { supabaseFrom } from '../api/keep-alive.js';

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
let calls = [], reply = () => new Response('[]', { status: 200 });
globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return reply(); };
const reset = (env = {}) => {
  for (const k of Object.keys(process.env)) if (/SUPABASE|CRON_SECRET/.test(k)) delete process.env[k];
  Object.assign(process.env, env); calls = []; reply = () => new Response('[]', { status: 200 });
};
const req = (auth) => new Request('https://reborn.test/api/keep-alive', { headers: auth ? { authorization: auth } : {} });
const CFG = { VITE_SUPABASE_URL: 'https://demo.supabase.co/', VITE_SUPABASE_ANON_KEY: 'anon-key' };

await test('reads the URL and key under every name the app accepts', () => {
  assert.deepEqual(supabaseFrom({ NEXT_PUBLIC_SUPABASE_URL: 'https://a.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'k' }),
    { url: 'https://a.supabase.co', key: 'k' });
  assert.deepEqual(supabaseFrom({}), { url: '', key: '' });
});

await test('not configured: does nothing and makes no request', async () => {
  reset();
  const res = await handler(req());
  assert.equal(res.status, 200); assert.equal(calls.length, 0);
  assert.match(await res.text(), /not configured/);
});

await test('asks the database one read-only question with the public key', async () => {
  reset(CFG);
  const res = await handler(req());
  assert.equal(res.status, 200);
  assert.match(await res.text(), /awake/);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://demo.supabase.co/rest/v1/app_config?select=id&limit=1');
  assert.equal(calls[0].init.method, undefined); // GET only — never writes
  assert.equal(calls[0].init.headers.apikey, 'anon-key');
});

await test('a "not allowed" answer still counts as awake', async () => {
  reset(CFG); reply = () => new Response('{}', { status: 401 });
  assert.equal((await handler(req())).status, 200);
});

await test('unreachable project reports 502 with a restore hint', async () => {
  reset(CFG); reply = () => { throw new TypeError('fetch failed'); };
  const res = await handler(req());
  assert.equal(res.status, 502); assert.match(await res.text(), /restore it/);
});

await test('with CRON_SECRET set, only the scheduler gets in', async () => {
  reset({ ...CFG, CRON_SECRET: 'cron-secret-123' });
  assert.equal((await handler(req())).status, 403);
  assert.equal((await handler(req('Bearer wrong'))).status, 403);
  assert.equal(calls.length, 0);
  assert.equal((await handler(req('Bearer cron-secret-123'))).status, 200);
});

process.env = originalEnv; globalThis.fetch = originalFetch;
console.log(`\nkeep-alive: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
