// Crash reports from the app — Vercel Edge Function at /api/report-crash.
//
// When something breaks on someone's phone, the app sends the error here and it lands in
// the crash_reports table (supabase/schema.sql), one row per kind of crash with a counter.
// The owner reads it in Supabase -> Table Editor -> crash_reports. No extra account needed.
//
// Anyone can call this address, so it gives nothing back, takes only small text fields, and
// the database keeps at most 300 kinds of crash for 90 days. It uses the same server-only
// settings as the payment webhook: REBORN_SUPABASE_URL + REBORN_SUPABASE_SERVICE_ROLE_KEY
// (or SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).
export const config = { runtime: 'edge' };

const MAX_BYTES = 6000;
const text = (v, max) => (typeof v === 'string' ? v.replace(/\u0000/g, '').slice(0, max) : '');
const done = status => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

export function serverDb(env) {
  const url = env.REBORN_SUPABASE_URL || env.SUPABASE_URL, key = env.REBORN_SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url: String(url).replace(/\/+$/, ''), key } : null;
}

export async function callDb(db, fn, args) {
  return fetch(`${db.url}/rest/v1/rpc/${fn}`, {
    method: 'POST', signal: AbortSignal.timeout(8000), body: JSON.stringify(args),
    headers: { apikey: db.key, authorization: `Bearer ${db.key}`, 'content-type': 'application/json' },
  });
}

export default async function handler(request) {
  if (request.method !== 'POST') return done(405);
  // Only our own pages. (A script can fake this; the limits above are the real protection.)
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return done(403);
  if (Number(request.headers.get('content-length') || 0) > MAX_BYTES) return done(413);
  const raw = await request.text();
  if (raw.length > MAX_BYTES) return done(413);
  let r; try { r = JSON.parse(raw); } catch { return done(400); }
  const message = text(r && r.message, 300);
  if (!message) return done(400);
  const db = serverDb((typeof process !== 'undefined' && process.env) || {});
  if (!db) return done(204);                       // not set up: quietly do nothing
  try {
    const res = await callDb(db, 'log_crash', { p_message: message, p_stack: text(r.stack, 1800), p_place: text(r.where, 40), p_version: text(r.version, 20), p_device: text(r.device, 40) });
    if (!res.ok) console.error(`crash report not saved: database answered ${res.status}`);
  } catch (e) { console.error(`crash report not saved: ${e.message}`); }
  return done(204);
}
