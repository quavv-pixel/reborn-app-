# Protect the REBORN code on GitHub — owner clicks

Only you can do these (they are GitHub **settings** on your account). Nothing here costs money.
Total time: **about 20 minutes**. Do the parts in order; each one is safe to stop after.

Where: `https://github.com/quavv-pixel/reborn-app-` (sign in as `quavv-pixel`).
You need the **Settings** tab at the top of the repo page. If you don't see it, you're not signed in.

**Why bother?** Right now anyone with your GitHub login on this computer (that includes the team's
agents, which use your login) can push straight to `main`, and `main` is what Vercel puts on the live
site. These clicks add a safety lock: nothing reaches `main` unless the tests are green and it came
through a pull request.

---

## Part A — Turn on Dependabot alerts + security updates (3 min, free)

**What it does:** GitHub watches the libraries REBORN uses. When one has a known security hole it
(1) tells you and (2) opens a pull request with the fix. Today both are OFF; only the monthly
"version updates" file exists.

1. Repo → **Settings** → left menu **Advanced Security** (on some accounts it's called
   **Code security**).
2. **Dependabot alerts** → click **Enable**.
3. **Dependabot security updates** → click **Enable**.
4. (Optional, nice) **Grouped security updates** → Enable.
5. **Private vulnerability reporting** → Enable (lets a stranger tell you about a hole privately
   instead of posting it publicly).
6. Leave **Secret scanning** and **Push protection** as they are (already ON).
7. Leave **Code scanning → CodeQL analysis** alone. Don't click "Set up → Default". REBORN has its own
   CodeQL file (`.github/workflows/codeql.yml`), and having both makes them collide.

✅ Check: Security tab → **Dependabot** shows "Enabled".

## Part B — Lock `main` (10 min, free)

**Order matters:** do this **after** the CodeQL/Tests files are merged and have run at least once, because
the check names only show up in the picker after they've run. (Hermes will tell you when.)

1. Repo → **Settings** → left menu **Rules** → **Rulesets**.
2. **New ruleset** → **New branch ruleset**.
3. **Ruleset name:** `Protect main`. **Enforcement status:** `Active`.
4. **Bypass list:** leave it **empty**. (An empty list means the lock applies to everybody, including you
   and the agents. That's the point. See "If you get stuck" below.)
5. **Target branches** → **Add target** → **Include default branch**.
6. Under **Rules**, tick:
   - ✅ **Restrict deletions** (already on)
   - ✅ **Block force pushes** (already on) — nobody can rewrite history.
   - ✅ **Require a pull request before merging** → set **Required approvals** to **0**
     (you're the only person; GitHub won't let you approve your own PR, so 1 would lock you out).
   - ✅ **Require status checks to pass** → **Add checks**, then pick these four
     (search by the first word):
     - `Unit tests (login gate, sync rules, Stripe webhook)`
     - `Browser tests (every tab, offline, two-phone sync)`
     - `Database rules (supabase/schema.sql on real Postgres)`
     - `Skinny Week app (unit + browser)`
     - After CodeQL has run once on a pull request, also add `Analyze (javascript-typescript)` and
       `Analyze (actions)`.
     - ❌ Do **not** add `Android app…` / `iPhone app…`. Those only run when phone-app files change.
       A required check that never runs blocks the pull request forever.
   - Leave **Require branches to be up to date** OFF (it forces constant rebasing; not worth it yet).
7. Click **Create**.

✅ Check: Open any pull request → the merge button says "Required checks must pass" until they're green.
Trying `git push origin main` from a terminal is now refused.

**If you get stuck** (a flaky test won't go green and you must ship a fix): first click
**Re-run failed jobs** on the check. If it's still blocked: Settings → Rules → Rulesets → `Protect main`
→ set Enforcement to **Disabled**, merge, then set it back to **Active**. Tell the team you did it.

## Part C — Safer GitHub Actions on a public repo (3 min, free)

1. Repo → **Settings** → **Actions** → **General**.
2. **Fork pull request workflows from outside collaborators** → choose **Require approval for all
   external contributors**. (Strangers can open pull requests on a public repo; this stops their code
   from running on GitHub's computers until you click approve.)
3. **Workflow permissions** → **Read repository contents and packages permissions** (not "Read and write").
   Our workflow files ask for anything extra themselves.
4. **Save**.

## Part D — After the CodeQL file is merged (2 min)

1. Repo → **Security** tab → **Code scanning**. After the first run (a few minutes after the merge)
   you'll see findings or "No alerts".
2. Open each finding → it explains the problem in words. Don't fix it yourself: copy the link to
   Hermes/Reborn.
3. Expect a few "low" or "false alarm" items on the first scan. That's normal. Dismiss only with
   the reason "false positive", after a teammate agrees.

---

## Should the repo be private? (read, decide, no rush)

**Short answer: keep it public for now.** Making it private would *remove* free protections you just
turned on. If you later want the code hidden, plan to spend a little money.

*Plain words:* "public" = anyone on the internet can read the code. Your **passwords and keys are not in
the code** (they live in Vercel), so reading the code does not let anyone into the app.

| | Stay **public** | Make it **private** |
|---|---|---|
| **Cost** | $0 | $0 to flip, but see the rows below: some free protections stop working |
| **Copycats** | Anyone can read and copy how REBORN works (no licence file exists, so legally they shouldn't reuse it, but nobody can stop them technically) | Code hidden |
| **CodeQL scanner** | Free | **Not free.** Needs GitHub Code Security (about $30 per person per month) |
| **Secret scanning + push protection** (blocks accidental key pastes) | Free, ON now | **Paid** add-on |
| **Dependabot alerts / updates** | Free | Free |
| **Lock `main` (rulesets)** | Free | **Needs a paid plan** (GitHub Pro, about $4/month, at the time of writing) |
| **GitHub Actions minutes** (tests) | Unlimited | **2,000 min/month** on Free. Our test run takes roughly 15–20 min and runs on every push and pull request, and the iPhone build uses a Mac (counts 10×). You could run out within a month. Then tests stop until the next month or you pay |
| **Vercel** | Works | Works. Vercel Hobby supports private GitHub repos. Re-check that the next push still deploys (the Vercel GitHub app must keep access to the repo) |
| **GitHub Pages** | Not switched on, and the workflow is manual only, so nothing breaks today | Pages on a private repo needs a paid plan. If you ever run that workflow while private on Free, it fails. Nothing breaks today because nothing runs it |
| **Stars / forks** | 0 / 0, nothing to lose | — |
| **Old copies** | — | Anyone who already copied the code keeps it. History is never "un-published" |

⚠️ **One thing to check either way:** the setup guide says an old version of the code contained a
default password. That's in the public git history forever. Make sure your real `REBORN_PASS` and
`REBORN_ROTATE_SECRET` (Checklist Step 1) are long, new, and different from anything the code ever
had. If you set them after that old version, you're fine.

**What I'd do:** stay public until REBORN has paying customers; do Parts A–D; add a LICENSE file
(Hermes can draft "all rights reserved" so people know they can't reuse it). When money comes in,
decide again with a budget of roughly $4–34/month and re-read this table with current prices
(GitHub changes them; check github.com/pricing before deciding).

---

## When you're done

Tell Hermes "security clicks done". Ops will re-check the settings (read-only) and tick it off in
`ROADMAP.md`.
