// Supabase keep-alive — Vercel Edge Function at /api/keep-alive.
//
// Supabase's free plan pauses a project after 7 days without activity. A
// paused project means nobody can sign in, sync, or reset a password (the
// app showed "Load failed"). Vercel runs this once a day (see "crons" in
// vercel.json): it asks the database one tiny read-only question so the
// project always counts as active.
//
// It reads, writes and returns no one's data: it uses the PUBLIC anon key
// (the same one in the app's code), and the table it reads only lets
// signed-in users see rows, so the answer is always an empty list. Any
// database answer at all (even "not allowed") means the database is awake.
//
// It uses the Supabase settings Vercel already has for the app:
//   VITE_SUPABASE_URL      (or NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL)
//   VITE_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY /
//                           NEXT_PUBLIC_SUPABASE_ANON_KEY)
// Optional: CRON_SECRET. If set, Vercel's scheduler sends it automatically
// and every other caller is refused.
//
// It CANNOT wake a project that is already paused: restore it once in the
// Supabase dashboard; from then on this keeps it awake.

import { timingSafeEqual } from '../middleware.js';
import { callDb, serverDb } from './report-crash.js';

export const config = { runtime: 'edge' };

export function supabaseFrom(env) {
  const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
  const key = env.VITE_SUPABASE_ANON_KEY
    || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return { url: url ? String(url).replace(/\/+$/, '') : '', key: key || '' };
}

export default async function handler(request) {
  const env = (typeof process !== 'undefined' && process.env) || {};

  if (env.CRON_SECRET) {
    const m = /^Bearer\s+(\S+)\s*$/i.exec(request.headers.get('authorization') || '');
    if (!m || !timingSafeEqual(m[1], env.CRON_SECRET)) return new Response('forbidden', { status: 403 });
  }

  // Crash reports are kept 90 days (privacy policy); this clears older ones.
  const db = serverDb(env);
  if (db) await callDb(db, 'forget_old_crashes', {}).catch(() => {});

  const { url, key } = supabaseFrom(env);
  if (!url || !key) {
    return new Response('Cloud not configured (no Supabase URL / anon key) — nothing to keep awake.', { status: 200 });
  }

  try {
    const res = await fetch(`${url}/rest/v1/app_config?select=id&limit=1`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    });
    // Any reply from the database means it is awake and the visit counted.
    if (res.status < 500) return new Response(`awake (database answered ${res.status})`, { status: 200 });
    return new Response(`database answered ${res.status}: the project may be paused — restore it in Supabase`, { status: 502 });
  } catch (e) {
    return new Response("can't reach Supabase: the project may be paused or deleted — restore it in the Supabase dashboard", { status: 502 });
  }
}
