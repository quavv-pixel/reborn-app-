# Cloud backup plan for the REBORN database (Supabase free plan)

**The problem:** Supabase's free plan has **no backups**. If the project is deleted, corrupted, or a
bad update wipes the table, the cloud copy is gone. (Phones keep their own full copy — the app is
"local first" — so users would still have their data and re-sync it. But accounts, payment status
and anything on a phone that was wiped would be lost.)

**The plan (free):** a GitHub Action (`.github/workflows/backup-supabase.yml`) runs every night,
dumps the database, checks the dump is readable, **locks it with a key only you hold**, and saves it
for 30 days. You add two secrets once (about 15 min), then do one practice restore (about 20 min).

> Honest status: the workflow's YAML and shell syntax are checked, but the real dump has **not** been
> run against your Supabase project (the team never has your database address). Your first
> **Run workflow** click is the real test. Don't trust the plan until Step 4 (the restore practice) works.

## Why this design

| Choice | Reason |
|---|---|
| `pg_dump` (the standard Postgres exporter) | Gets everything, restores with the standard `pg_restore`. No custom code to go wrong. |
| **age** public-key encryption | The repo is public, so artifacts can be seen. The workflow only holds the *public* key (which can only lock, not unlock). Your *private* key never leaves you. Even if someone steals the workflow's secrets they can't read old backups. |
| Dumps `public` + `auth` | `public` = REBORN's data (`kv`, `app_config`, `entitlements`). `auth` = accounts (emails and password hashes). Losing `auth` would mean everyone must re-register. |
| Skips sign-in session tables | Short-lived junk; makes the file small. Users just sign in again. |
| Checks `public.kv` is in the dump | A "successful" run that saved an empty file is worse than a red failure. |
| Shows **skipped** until the secrets exist | A green tick must mean a backup was really saved. |
| 30 days of artifacts | GitHub deletes them after that. Download one a month to your own cloud drive (see Step 5). |

## Cheaper vs. better — your options

| Option | Cost | What you get | Catch |
|---|---|---|---|
| **This Action (recommended now)** | $0 | Nightly, encrypted, 30 days | You must keep your private key safe; occasionally download a copy |
| Supabase **Pro** plan | $25/month | Supabase makes daily backups (7 days) and one-click restore | Money; not needed until you have customers |
| Manual export (Supabase → Table Editor → Export CSV) | $0 | Fast one-off before risky changes | Doesn't include accounts; easy to forget |
| Users' own backup file (already in the app) | $0 | Each person can save their data | Not a safety net for *you* |

Move to Pro when paying customers arrive (it's also the end of the "free project pauses" issue).
Keep this Action running anyway: an off-site copy you control is still good practice.

---

## Owner steps (about 15 min, free)

Rule: **secrets go only into GitHub's secret form. Never paste them in chat.**

### Step 1 — Make your lock-and-key pair (5 min)

On your Windows computer, open **PowerShell** and run:

```
winget install FiloSottile.age
```

Close and reopen PowerShell, then:

```
age-keygen -o reborn-backup-key.txt
```

It prints a line `Public key: age1…`. That's the **public** key (safe to copy). The file
`reborn-backup-key.txt` holds your **private** key (starts `AGE-SECRET-KEY-`).

- Move `reborn-backup-key.txt` into your **password manager** (as a note/attachment) and keep one more
  copy offline (USB stick). **If you lose it, every backup is unreadable forever.**
- Delete it from Downloads/Desktop afterwards.
- Never put the private key in GitHub, Vercel or chat.

### Step 2 — Get the database address (3 min)

1. supabase.com → your project → click **Connect** (top bar).
2. Choose **Session pooler** (not "Direct connection": GitHub's computers can't reach that one on the
   free plan because it needs IPv6).
3. Copy the connection string. It looks like
   `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-0-….pooler.supabase.com:5432/postgres`.
4. Replace `[YOUR-PASSWORD]` with your **database password** (the one you saved when you made the
   project; if lost: Project Settings → Database → Reset database password — then update anything that
   used the old one).
5. Also note the Postgres version: Project Settings → **Infrastructure**. If it isn't 17, tell Hermes
   so Ops can change `PG_MAJOR` in the workflow file.

### Step 3 — Add the two GitHub secrets (3 min)

Repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, twice:

| Name (exact) | Value |
|---|---|
| `SUPABASE_DB_URL` | the full connection string from Step 2 (with your password in it) |
| `BACKUP_AGE_PUBLIC_KEY` | the `age1…` public key from Step 1 |

Then repo → **Actions** → **Supabase backup** → **Run workflow** → green button.
Wait ~2 minutes. ✅ A green run with an artifact `reborn-backup-…` means it works.
❌ Red: click it, read the last red lines, and send Hermes a screenshot (it never shows your password;
GitHub hides secret values in logs).

### Step 4 — Practice restore (20 min — do this once, don't skip)

A backup you've never restored is a hope, not a backup.

1. Actions → the green run → **Artifacts** → download `reborn-backup-…zip`, unzip → you get
   `reborn-YYYY-MM-DD.dump.age`.
2. Unlock it:
   ```
   age -d -i reborn-backup-key.txt -o reborn.dump reborn-YYYY-MM-DD.dump.age
   ```
3. Make a **second, throwaway** Supabase project (free; you can have two) and run
   `supabase/schema.sql` in its SQL Editor so the tables exist.
4. Get that project's Session-pooler string (as in Step 2) and from a computer with Postgres tools
   installed (`pg_restore`), restore **accounts first, then data**:
   ```
   pg_restore --data-only --disable-triggers -t auth.users -t auth.identities -d "<throwaway-url>" reborn.dump
   pg_restore --data-only --disable-triggers --schema=public -d "<throwaway-url>" reborn.dump
   ```
5. In the throwaway project's Table Editor: `kv` has rows, Authentication → Users lists your accounts.
6. Delete the throwaway project and `reborn.dump` (it's **not** locked anymore).

If step 4 errors, send Hermes the message. Ops will adjust this page. Better to learn now than on a bad day.

> Windows tip: `pg_restore` comes with the free PostgreSQL installer from postgresql.org (tick
> "Command Line Tools" only). Or ask Hermes for a click-only way if that feels heavy.

### Step 5 — Keep it going (2 min a month)

- GitHub emails you if a scheduled run fails. Don't ignore it.
- Once a month: download the newest artifact and save the `.age` file to your own cloud drive. (GitHub
  deletes them after 30 days; yours stays.) It is safe to keep: it's locked.
- If the project is **paused** on supabase.com, the run fails until you click **Restore project**.
- Before big changes (new `schema.sql`, switching on payments): click **Run workflow** first.
- If GitHub pauses scheduled jobs after 60 quiet days (it does that for inactive repos), open
  Actions → Supabase backup → **Enable workflow**.

## Privacy note

The backup holds people's emails and password *hashes* (scrambled; not readable passwords) and their
synced data. It's locked with your key before leaving GitHub's machine. The privacy page
(`public/privacy.html`) should say you keep encrypted backups for up to 30 days (Checklist Step 7).

## What stays the same

Nothing in the app changes. No new keys in the website code. The service-role key is **not** used
here. The workflow can read the database but nobody else can read the result.
