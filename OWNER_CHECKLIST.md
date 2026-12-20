# REBORN — Owner checklist

Everything on this list is something **only you** can do (accounts, passwords, money, legal text).
The team never sees or handles your keys. Do the steps **in order**; you can stop after any step and
the app keeps working. The full click-by-click instructions are in `SETUP_GUIDE.md` (the "Guide" column
says which part).

**Last updated:** 2026-12-20 · **Where Vercel settings go:** vercel.com → your project → Settings →
Environment Variables → Add → then Deployments → ⋯ → **Redeploy** (settings only apply after a redeploy).

**Legend:** 💲 = costs money · ✅ = free · Times are rough.

---

## Step 0 — Decide before anything else (5 min, ✅)

- [ ] **Say "go" on the release plan** once Reborn has the new work rebased onto `main` (see
  ROADMAP.md → "Release status"). Nothing is published until you say so.
- [ ] **Pick the look.** `main` now has the black & gold theme (PRs #62–64). The work branch still has
  the "Daybreak" colors. Tell the team which one wins (default: keep `main`'s black & gold).
- [ ] **Check Vercel's plan terms.** Vercel's free "Hobby" plan is meant for non-commercial use. Once you
  charge money, Vercel may require the Pro plan (about $20/month 💲). Check their current terms
  before you turn on Stripe live mode.

## Step 1 — Password lock on the site (10 min, ✅) — *Guide: Part 1*

- [ ] Make two long random strings (password manager's generator is fine).
- [ ] Vercel → add `REBORN_PASS` (your master password) and `REBORN_ROTATE_SECRET` (the second string).
  If your project already has `SITE_PASSWORD` / `ROTATING_CODE_SECRET`, those names work too — nothing to add.
- [ ] Redeploy, open the site, sign in as `reborn` with your password.

## Step 2 — Accounts + cloud sync with Supabase (30 min, ✅) — *Guide: Part 2*

- [ ] supabase.com → New project (free plan). Save the database password in your password manager.
- [ ] SQL Editor → paste all of `supabase/schema.sql` → Run. **Re-run it after any release that changes it**
  (it's safe to run again; the team will tell you when).
- [ ] Authentication → URL Configuration: Site URL + Redirect URLs = your site address.
- [ ] Authentication → Email: keep **Confirm email** ON.
- [ ] Vercel → add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the public/anon key only). Redeploy.
- [ ] Test: make an account, confirm the email, sign in on a second device.
- [ ] **Keep-alive (new on `main`):** the free project pauses after 7 quiet days. The daily keep-alive job
  is built in; if the project ever shows "paused" on supabase.com, tap **Restore project** once.
  Optional: set `CRON_SECRET` in Vercel (any random string).
- 💲 Free now. Upgrade to Pro ($25/month) only once you have real paying users.

## Step 3 — Crash reports with Sentry (10 min, ✅) — *Guide: Part 3*

- [ ] sentry.io → free account → new **React** project → copy the DSN.
- [ ] Vercel → add `VITE_SENTRY_DSN`. Redeploy.

## Step 4 — Sign-up emails that actually arrive (20 min, ✅ to start)

Supabase's built-in email is capped at a few messages per hour — fine for you, too small for real users.

- [ ] resend.com → free account (3,000 emails/month ✅) → verify your sending domain (needs Step 6 first;
  until then keep Supabase's default).
- [ ] Supabase → Authentication → SMTP Settings → paste Resend's SMTP details.
  Note: the SMTP password is a secret — it goes only into Supabase's form, never in chat.
- [ ] Send yourself a "reset password" email to test.

## Step 5 — Payments with Stripe (45 min, ✅ until you sell) — *Guide: Part 4*

- [ ] stripe.com → account. **Stay in Test mode** (fake cards) first.
- [ ] Create product "REBORN Pro", a Payment Link, the Customer Portal link, and the webhook
  (`https://<your-site>/api/stripe-webhook`, three events listed in the guide).
- [ ] Vercel → add `VITE_STRIPE_PAYMENT_LINK`, `VITE_STRIPE_PORTAL_URL`, `STRIPE_WEBHOOK_SECRET`,
  `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Redeploy.
  🔒 The `service_role` key and `whsec_…` secret go **only** in Vercel. Never in chat, never with `VITE_`.
- [ ] Supabase SQL Editor: `update app_config set require_payment = true;`
- [ ] Test with card `4242 4242 4242 4242` → badge turns **Pro ✓**.
- [ ] When ready to sell: repeat in Stripe **live mode** and replace the three Stripe values.
- 💲 No monthly fee. Stripe keeps about 2.9% + 30¢ per sale.

## Step 6 — Your own web address (15 min, 💲 about $10–15 per year) — *Guide: Part 5*

- [ ] Buy a domain (Cloudflare Registrar, Namecheap or Porkbun).
- [ ] Vercel → Settings → Domains → add it → follow the DNS lines it shows.
- [ ] Then update the old address in: Supabase URL settings, Stripe redirect + webhook URL, and the
  Telegram webhook (Step 8).

## Step 7 — Privacy Policy and Terms (30 min, ✅) — *Guide: Part 6*

- [ ] Open `public/privacy.html` and `public/terms.html`. Replace every `[BRACKETED]` part:
  your name/business, contact email, date, city/country, Supabase region, price, refund rule, state/country.
  Delete the grey comment at the top of each.
- [ ] These are templates, not legal advice. Get them checked by a lawyer once you have real revenue,
  especially if you sell in the EU/UK or California.
- (The team can help you word things, but you type in your own name and email.)

## Step 8 — Telegram code bot + Discord poster (20 min, ✅) — *PORTED_SETUP.md*

Only if you still want the hourly guest codes.

- [ ] Vercel → add `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_ID`, `TELEGRAM_WEBHOOK_SECRET`. Redeploy, then
  open the one-time `setWebhook` address from `PORTED_SETUP.md`.
- [ ] Discord: `DISCORD_WEBHOOK_URL` and `CRON_KEY` in Vercel.
- [ ] **Changed on `main`:** the cron-job.org job must now send the key in a header, not in the web
  address. Edit the job: remove `?key=…` from the URL; Advanced → Headers → `Authorization` =
  `Bearer <CRON_KEY>`. (The old address still works but logs a warning.)

## Step 9 — Open the doors (5 min, ✅) — *Guide: Part 7*

Only when Steps 2, 5 and 7 are done and tested.

- [ ] Vercel → add `REBORN_GATE` = `off`. Redeploy. Strangers can now sign up; each person's data is
  protected by their own account.

## Step 10 — Lock down the code on GitHub (20 min, ✅) — *OWNER_SECURITY_CLICKS.md*

- [ ] Part A: turn on Dependabot alerts + security updates (3 min).
- [ ] Part B: ruleset "Protect main": pull request + the four Tests checks required, no force-push (10 min).
  Do it after the CodeQL/Tests files are merged and have run once.
- [ ] Part C: Actions safety switches for a public repo (3 min).
- [ ] Part D: look at the first CodeQL results (2 min).
- [ ] Read the "private or public?" table and decide (no rush). Short version: stay public for now;
  private would cost money to keep the same protections.

## Step 11 — Nightly encrypted database backup (15 min + 20 min practice, ✅) — *SUPABASE_BACKUP.md*

Supabase's free plan keeps no backups.

- [ ] On your computer: `winget install FiloSottile.age`, then `age-keygen -o reborn-backup-key.txt`.
  Put the key file in your password manager + one offline copy. Lose it = backups unreadable.
- [ ] Supabase → Connect → **Session pooler** string (with your database password filled in).
- [ ] GitHub → Settings → Secrets and variables → Actions → add `SUPABASE_DB_URL` and
  `BACKUP_AGE_PUBLIC_KEY` (the public `age1…` half only).
- [ ] Actions → "Supabase backup" → Run workflow → must go green.
- [ ] Practice restore into a throwaway Supabase project (steps in the file). Don't skip.
- 💲 Free. (Supabase Pro, $25/month, adds daily backups; only when you have customers.)

## Later / optional

- [ ] Obsidian Git sync for your notes (only if you still want it).
- [ ] Test on a real older iPhone and send the team what you see.
- [ ] Adding **Ops** to GitHub access: run `gh auth login` on this computer yourself (opens a browser
  for you to approve). Without it, Ops can't read pull-request status directly.

---

## Money summary

| Item | Cost |
|---|---|
| Vercel Hobby, Supabase Free, Sentry Free, Resend Free, Stripe (no monthly) | $0 |
| Custom domain | ~$10–15 / year |
| Stripe fee per sale | ~2.9% + 30¢ |
| *Maybe later:* Vercel Pro (if you sell) | ~$20 / month |
| *Maybe later:* Supabase Pro (many users) | $25 / month |

Nothing above is turned on without your yes.
