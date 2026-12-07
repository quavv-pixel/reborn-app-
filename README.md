# REBORN — standalone app

> **New:** accounts + cross-device sync, payments, crash reports, offline mode
> and privacy/terms pages are built in and switched off until you add their
> keys. **Start with [SETUP_GUIDE.md](SETUP_GUIDE.md).** Part 1 must be done
> before merging, because the login gate no longer has a default password.

This is your REBORN tracker pulled out of Claude into a real, ordinary
website project. Once deployed it runs on a real server 24/7 — your phone
and your computer are never involved in keeping it "on."

## What's included

- **Local-first storage**: `src/storage.js` keeps data in the current browser and
  works offline. Profiles, workouts, habits, challenges, budget, and notes remain
  available without an account.
- **Optional accounts and cross-device sync**: set the Supabase build variables
  to show the account panel. Data is synced through the policies and RPC in
  `supabase/schema.sql`; without those variables, the app stays local-only.
- **Optional paid access**: Stripe Payment Links and the webhook can mark
  accounts as Pro. Payment enforcement is controlled by the database
  `app_config.require_payment` setting.
- **Optional crash reports**: configure `VITE_SENTRY_DSN` to enable Sentry.
- **Offline PWA**: the service worker caches the production app. Privacy and
  terms pages are in `public/`.
- **Optional background push**: the `server/` service is a separate
  self-hosted deployment; Vercel's static hosting does not run its scheduler.

See [SETUP_GUIDE.md](SETUP_GUIDE.md) before deploying. It lists the required
password-gate variables, optional Supabase/Stripe/Sentry setup, and checks to
run before making the app public.

## Gym book and Gym Progress

- **Gym book** (Gym tab): 302 exercises, each drawn in three frames that loop
  to show the movement. Search by name, filter by muscle group or equipment,
  tap one to see it, then **Log this exercise** to fill in "Log a set". The
  exercise you're logging also shows a small "how to" drawing. The drawings
  live in `public/workout-guide/` and are re-imported with
  `node scripts/import-workout-guide.mjs <path to packages/workout-guide>`.
  They're CC BY-SA 4.0 (Workout Guide by Bryl Lim, from Everkinetic poses);
  the licence and attribution files sit next to them and the credit is shown
  in the app — keep both if you change anything.
- **Gym Progress** (`/gym-progress/`, also the 📈 button on the Gym tab): a
  separate app, installable to the home screen on its own, that shows
  everything from the Gym tab — sessions, week streak, weekly volume, a
  16-week consistency map, muscle balance, strength-over-time charts per
  exercise (top weight, estimated 1-rep max, volume, reps), every personal
  record, and CSV/JSON export. It's on the same site, so it reads the same
  data: a lift logged in REBORN appears there within seconds, with no setup.
  With accounts turned on it also pulls from the cloud, so it's current on
  any device you're signed in on. It asks for the profile's REBORN password
  when the profile has one. It only reads — logging stays in REBORN.

## Deploy it (about 20–30 minutes, all free)

**1. Get a GitHub account** (skip if you have one): github.com → Sign up.

**2. Create a new repository**
   - On github.com, click **New repository**, name it `reborn`, keep it
     Public or Private (either works), click **Create repository**.

**3. Upload this folder**
   - On the new repo's page, click **uploading an existing file**.
   - Drag in every file from this folder (keep the folder structure —
     `src/`, `public/`, `package.json`, etc.).
   - Commit the upload.

**4. Get a Vercel account**: vercel.com → **Sign up** → choose
   **Continue with GitHub** (this links the two automatically).

**5. Import the project**
   - In Vercel, click **Add New → Project**.
   - Pick your `reborn` repo from the list → **Import**.
   - Vercel auto-detects Vite. Leave the defaults. Click **Deploy**.
   - Wait ~1 minute. You'll get a URL like `reborn-yourname.vercel.app`.

**6. Put it on your phone**
   - Open that URL on your phone's browser.
   - iPhone (Safari): Share button → **Add to Home Screen**.
   - Android (Chrome): ⋮ menu → **Add to Home screen** / **Install app**.
   - You now have an app icon that opens full-screen, no browser bar.

From here on, every time you want to update the app: change the code,
upload the changed files to the same GitHub repo (or push via `git` if
you're comfortable with it), and Vercel automatically redeploys within
about a minute. Nothing on your end needs to stay running.

## Accounts and cross-device sync

This is implemented, not a future step. To enable it, configure the Supabase
project and build variables using [SETUP_GUIDE.md](SETUP_GUIDE.md). Without
those variables the app remains local-only and no account panel is shown.

## Real push notifications (a different, self-hosted deploy)

The bell icon in the header always works one way: foreground notifications
via the browser's plain `Notification` API, which only fire while this tab
is open. That's true whether you're running this locally or on Vercel above
— nothing about it changed.

`server/` adds a second, optional path to real background push — reminders
that arrive even with the app fully closed, the way a native app's
notifications do. This **cannot run on Vercel's static/serverless
deploy** above: it needs one persistent Node process holding a 30-second
scheduler loop and writing local files, which serverless functions don't
provide. Think of it as a separate, self-hosted sibling of the static site —
same UI, same code, run differently. Regimen-app
(github.com/VIP5O9/Regimen-app) is the reference this was built from; if
you're comfortable running that, this works the same way.

### Quick start

```bash
npm install
npm run build
npm start
```

The server prints a sign-in URL with an access token in it:

```
http://localhost:3131/?token=xxxxxxxxxxxxxxxxxxxxxxxx
```

Open that once — the token saves itself into the browser and drops out of
the address bar; every visit after that is just `http://localhost:3131`.
Then tap the bell. If a backend is reachable, it registers a service worker
and arms real push instead of the foreground fallback; the header tooltip
tells you which one is active.

### Configuration

Copy `.env.example` to `.env` and uncomment what you need — everything is
optional, but push stays disabled until `REBORN_CONTACT` is set:

| Variable | Default | What it does |
|----------|---------|---------------|
| `REBORN_CONTACT` | *unset* | VAPID subject for Web Push. **Push is off until you set this.** Must be a real `mailto:` or `https:` URL you control — Apple 403s on anything else. |
| `REBORN_TOKEN` | auto | API access token. Unset means a random one is generated into `data/token.json` and printed at startup. |
| `PORT` | `3131` | HTTP port. |
| `REBORN_HOST` | `0.0.0.0` | Bind address. Set `127.0.0.1` for loopback only. |
| `REBORN_DATA_DIR` | `./data` | Where state, tokens, and keys live. |

### Getting it onto your phone

Two things are non-negotiable, same as any Web Push setup:

1. **HTTPS.** Service workers and Web Push refuse to run over plain `http`
   (`localhost` is the one exception, and only on the machine itself).
2. **`REBORN_CONTACT` must be set**, or push stays disabled.

Getting HTTPS to your phone is your choice — Tailscale, Cloudflare Tunnel,
ngrok, or a reverse proxy with a real certificate. Once you have an HTTPS
URL: open `https://<your-host>/?token=<your token>`, add it to your home
screen, open it from there (push only works from the installed app), and
tap the bell.

### Security

The API is never open — every `/api/*` route requires the bearer token,
reads included, since the schedule and subscription list are a log of your
day. `/api/subscribe` validates the endpoint URL before storing it (blocking
localhost, private ranges, and cloud metadata addresses), so the server
can't be turned into an SSRF relay. Token comparison is constant-time.

Run the security tests with `npm test`.

### What stays private

Never committed, all gitignored: `data/token.json`, `data/vapid.json`,
`data/subs.json`, `data/schedule.json`, `data/state.json`, and `.env`.
