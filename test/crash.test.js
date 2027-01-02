/* Crash reports: what leaves the phone, and what the server lets in. No real network. */
import assert from 'node:assert/strict';
import { cleanMessage, crashReport, deviceKind } from '../src/lib/crash.js';
import handler from '../api/report-crash.js';
let passed = 0, failed = 0;
const test = async (name, fn) => { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); } };

await test('a report says what broke and where, without the site address', () => {
  const e = new TypeError("Cannot read properties of undefined (reading 'name')");
  e.stack = `TypeError: x\n    at Home (https://site.app/assets/main-abc.js:1:200)\n    at my private words`;
  const r = crashReport(e, { version: '1.2', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Version/26.1 Mobile Safari', where: 'gym' });
  assert.equal(r.message, "TypeError: Cannot read properties of undefined (reading 'name')");
  assert.equal(r.stack, 'at Home (/assets/main-abc.js:1:200)');
  assert.equal(r.device, 'iPhone or iPad, iOS 26'); assert.equal(r.where, 'gym'); assert.equal(r.version, '1.2');
});
await test('nothing a person typed gets through', () => {
  for (const [msg, secret] of [
    ['Unexpected token \'c\', "call mom a"... is not valid JSON', 'mom'],
    ['"my private note" is not valid JSON', 'private'],
    ["Can't save 'Rent to John 900'", 'John'],
    ['bad user someone@example.com', 'someone'],
    ['https://x.app/#access_token=abcdef123&type=recovery', 'abcdef123'],
  ]) assert.ok(!cleanMessage(msg).includes(secret), `${msg} -> ${cleanMessage(msg)}`);
});
await test('lost connections and browser grumbles are not crashes', () => {
  for (const m of ['Failed to fetch', 'Load failed', 'ResizeObserver loop limit exceeded', 'Script error.', 'Failed to fetch dynamically imported module: x']) assert.equal(crashReport(new Error(m)), null);
});
await test('odd errors never throw', () => { for (const x of [null, undefined, 'text', {}, 5, { message: 'x'.repeat(1e5) }]) assert.ok(crashReport(x).message.length <= 300); });
await test('device kinds', () => { assert.equal(deviceKind('Linux; Android 16; Pixel 9'), 'Android 16'); assert.equal(deviceKind(''), 'Computer'); });

const env = { ...process.env }, realFetch = globalThis.fetch; let calls = [], reply = () => new Response('', { status: 204 });
globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return reply(); };
const post = (body, headers = {}) => handler(new Request('https://t.app/api/report-crash', { method: 'POST', body, headers: { origin: 'https://t.app', ...headers } }));
Object.assign(process.env, { REBORN_SUPABASE_URL: 'https://db.co/', REBORN_SUPABASE_SERVICE_ROLE_KEY: 'server-key' });
await test('a real report is saved, cut to size, and nothing comes back', async () => {
  const res = await post(JSON.stringify({ message: 'm'.repeat(900), stack: 's', where: 'gym', version: '1', device: 'd', extra: 'ignored' }));
  assert.equal(res.status, 204); assert.equal(await res.text(), ''); assert.equal(calls[0].url, 'https://db.co/rest/v1/rpc/log_crash');
  const sent = JSON.parse(calls[0].init.body); assert.equal(sent.p_message.length, 300); assert.ok(!('extra' in sent));
});
await test('other sites, wrong methods, junk and huge bodies are refused', async () => {
  calls = [];
  assert.equal((await post('{"message":"x"}', { origin: 'https://evil.app' })).status, 403);
  assert.equal((await handler(new Request('https://t.app/api/report-crash', { method: 'POST', body: '{}' }))).status, 403);
  assert.equal((await handler(new Request('https://t.app/api/report-crash'))).status, 405);
  for (const b of ['not json', 'null', '{}', '{"message":{"a":1}}']) assert.equal((await post(b)).status, 400);
  assert.equal((await post(JSON.stringify({ message: 'x', stack: 'y'.repeat(7000) }))).status, 413);
  assert.equal(calls.length, 0);
});
await test('a database problem stays on the server', async () => { const log = console.error; console.error = () => {}; reply = () => { throw new Error('down'); }; assert.equal((await post('{"message":"x"}')).status, 204); console.error = log; });
process.env = env; globalThis.fetch = realFetch;
console.log(`\ncrash: ${passed} passed, ${failed} failed`); if (failed) process.exit(1);
