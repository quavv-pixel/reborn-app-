// Discord hourly-code poster — Vercel Edge Function at /api/discord-post.
// When pinged (by a free external cron like cron-job.org, or by hand), it
// posts the current hourly guest code into a Discord channel via a channel
// webhook. Lock the channel to your Patreon supporter role and subscribers
// get the fresh code every hour without you (or Claude credits) involved.
//
// Setup (see PORTED_SETUP.md):
//   1. Discord channel -> Edit channel -> Integrations -> Webhooks -> New
//      Webhook -> Copy Webhook URL
//   2. Env vars on Vercel: DISCORD_WEBHOOK_URL (that URL) and CRON_KEY
//      (any random string you make up)
//   3. cron-job.org (free): schedule an hourly GET to
//      https://<your-app>/api/discord-post
//      at minute 0 of every hour, and under the job's Advanced settings add
//      the request header   Authorization: Bearer <CRON_KEY>
//
// Why a header: a key inside the web address (?key=...) gets written into
// request logs (Vercel's and the cron service's). Headers aren't. The old
// ?key= form still works so a running cron job doesn't break, but its reply
// says to switch.
//
// The middleware deliberately skips /api/*; this endpoint authenticates
// with CRON_KEY instead so Discord/cron traffic never sees the login box.

import { hourlyCode, rotateSecretFrom, timingSafeEqual } from '../middleware.js';

export const config = { runtime: 'edge' };

const HOUR_MS = 3600000;

const URL_KEY_WARNING = '\nWarning: the key is in the web address, which gets saved in logs. '
  + 'Remove ?key=... from the address and send the header "Authorization: Bearer <CRON_KEY>" instead '
  + '(see PORTED_SETUP.md).';

// The cron key, preferably from the Authorization header. The ?key= form is
// still accepted for cron jobs set up before the header existed.
export function cronKeyFrom(request) {
  const m = /^Bearer\s+(\S+)\s*$/i.exec(request.headers.get('authorization') || '');
  if (m) return { key: m[1], inUrl: false };
  let key = '';
  try { key = new URL(request.url).searchParams.get('key') || ''; } catch {}
  return { key, inUrl: !!key };
}

export default async function handler(request) {
  const env = (typeof process !== 'undefined' && process.env) || {};
  const webhook = env.DISCORD_WEBHOOK_URL;
  const cronKey = env.CRON_KEY;
  if (!webhook || !cronKey) {
    return new Response('Discord poster not configured (set DISCORD_WEBHOOK_URL and CRON_KEY).', { status: 200 });
  }

  const { key, inUrl } = cronKeyFrom(request);
  if (!key || !timingSafeEqual(key, cronKey)) return new Response('forbidden', { status: 403 });
  const note = inUrl ? URL_KEY_WARNING : '';

  const secret = rotateSecretFrom(env);
  if (!secret) return new Response('REBORN_ROTATE_SECRET is not set — no guest code to post.', { status: 500 });
  const now = Date.now();
  const code = await hourlyCode(secret, now, 0);
  const minsLeft = Math.max(1, 60 - Math.floor((now % HOUR_MS) / 60000));

  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        content: `🔑 **Trackrise guest code** — this hour: \`${code}\`\nSign in with any name + this code. Changes in ${minsLeft} min.`,
      }),
    });
    return new Response((res.ok ? 'posted' : `discord answered ${res.status}`) + note, { status: res.ok ? 200 : 502 });
  } catch (e) {
    return new Response('could not reach discord', { status: 502 });
  }
}
