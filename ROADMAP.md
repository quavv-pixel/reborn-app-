# REBORN roadmap

A running list so each work session can pick up where the last one stopped.
Newest decisions at the top of each section.

## Release status (checked 2026-12-17)
- **PR #57 is already merged** (14 Dec, squashed into `main` as c502d04). It is no longer waiting.
- `main` has moved on by 13 commits since (#58-#68: black & gold theme, new logo, gym rest timer,
  backup reminder, security hardening, Supabase keep-alive, library updates).
- `reborn/refresh-and-fixes` (4 commits) was built on the *old, un-squashed* #57 work, so it
  **cannot merge cleanly now**: Git reports conflicts in about 24 files (look/theme, logo, guide, tabs,
  e2e tests). Unit tests on the branch pass (`npm test`, 14/14 in the last suite).
- **Plan:** Reborn rebases/cherry-picks the real new work (commit 5557aa0: the Routine freeze + date
  fixes, undo on habit delete, profile-name fix, 44px buttons) onto current `main`. The owner decides
  which look wins (see OWNER_CHECKLIST.md, Step 0). Ops then opens the PR. Nothing is published
  before the owner says yes.
- `gh` is not logged in on this machine, so PR state came from GitHub's public data (read-only).

## Waiting for the owner
- Everything only the owner can do is in **`OWNER_CHECKLIST.md`** (ordered, with time and cost):
  Vercel variables, Supabase, Sentry, email, Stripe, domain, Privacy/Terms text, Telegram/Discord.
- Decisions: which look to keep (Daybreak vs black & gold); say "go" on the release PR; OK for the Weekly targets spec.
- New since the last roadmap: the Discord cron job must send its key in a header (not the web address);
  see OWNER_CHECKLIST.md Step 8.

## Team round 1 (started 2026-12-17)
Who is doing what right now:

| Who | Doing | Branch / output |
|---|---|---|
| `@designer` | Polish: long habit names wrapping, spacing, contrast, tap sizes, one consistent look | `designer/polish` |
| `@tester` | Bug hunt: clicking through every tab like a real user, plus new automated checks | `tester/bughunt` |
| `@planner` | Weekly-targets spec ("Gym 4x a week") in simple words | spec doc, no code |
| `@growth` | Onboarding flow, ad ideas (TikTok/Instagram/Meta), influencer plan | notes/docs, no code |
| `@reborn` | Integrating: rebasing the work branch onto `main`, merging designer/tester work | `reborn/refresh-and-fixes` |
| `@ops` | Release prep, owner checklist, this roadmap, PR once the owner says go | `ops/release-prep` |

Next up after round 1: release PR, owner setup steps, then build weekly targets (once the owner OKs the spec).

## Done in `reborn/refresh-and-fixes`
- Fixed: the Routine tab froze for good after the clocks changed (US Eastern, Nov 1). Streaks,
  challenge "Day N", goal runs, the week summary and the "Yesterday" note group were also off by
  a day around clock changes. All date math now moves by calendar days (`addDays` /
  `daysBetween` in `src/lib/utils.js`), checked by `test/dates.test.js`.
- Fixed: deleting a habit wiped its whole history with no way back. It now has Undo.
- Fixed: a profile name containing ":" could let deleting one profile delete another's data.
- Fixed: a change made less than half a second before closing the app could be lost.
- Fixed: small delete, pin and edit buttons are now 44px to tap. The Budget "+" has a proper label.
- New look: "daily ring" logo, "Daybreak" colors, Figtree + Bricolage Grotesque fonts. The
  My Build (OVR) screen, note tags and habit categories now use the theme (no more neon).
- Routine: today's habits come first; challenges and goal runs moved below them.
- `scripts/screenshots.mjs`: phone screenshots of every tab, dark and light, with sample data.

## Feature ideas (owner picks), from consumer research
Sources: app-store review analyses and Reddit threads (see research notes, Dec 2026).
Order set by Planner (2026-12-17):
1. **Weekly targets** (NEXT), e.g. "Gym 4x a week" or "Read 3 hours a week", with an on-track color.
   Status: **spec written, waiting for the owner's OK.** Spec: `specs/weekly-targets.md` in the
   team lessons folder (`C:/Users/never/Documents/reborn-lessons/specs/`). The most-asked-for thing
   REBORN doesn't have yet.
2. **30/90-day history calendar** for each habit (a heatmap), so a missed day doesn't feel
   like starting over. People who quit trackers often say streak resets made them give up.
3. **Faster logging**: one tap "+1" on Home for counted habits (water, pages), and
   "same as last time" for a whole workout.
Already strong (keep it that way): free, private, works offline, backup file, skip/rest days.

## Polish backlog
- Long habit names get cut off on the Routine list (e.g. "Read 10..."). Let them wrap to two lines.
- "Correct saved amount" on Budget doesn't change money goal runs (they count deposits). Explain this on the run card.
- Weekly gym and money stats still use their own week math. They look fine, but move them to the shared date helpers.
- Check the app on a real older iPhone. So far it has only been tested in a simulated iPhone 13.
