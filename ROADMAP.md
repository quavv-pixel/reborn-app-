# Trackrise roadmap

One short list, so every session starts from the truth. Last checked: 2 January 2027.

## Where the app is
- Live on the web (password-locked): habits, gym, budget, notes, Score, My plan, Settings.
- Bright look on every tab, dark mode, and Cobble. Gold is only in the logo.
- iPhone and Android versions build, but are not in the stores yet.
- Works offline. Optional account sync. Payments are built but switched off.

## Now: people, not features
1. The owner makes an account and checks that a second device shows the same habits.
2. 5 to 10 people use it for a week. Write down where they get stuck and who still opens it on day 7.
3. Fix what stops them. Nothing else gets built until then.

Rules: the look is frozen for 30 days unless testers say it confuses them. One picture, one yes, then publish.

## Waiting for the owner
Everything only the owner can do is in `OWNER_CHECKLIST.md`, in order.

## Next, once people use it
- App Store and Google Play: accounts, signing, listing (`store/LISTING.md`), refreshed pictures (`npm run store:assets`).
- Crash reports from the store apps (today only the website sends them, to `crash_reports` in Supabase).
- iPhone website reminders while the app is closed.
- Faster Notes tab with hundreds of notes.

## Decided
- No gold theme. Keep the logo, Cobble and the name until a lawyer has looked at the name.
- Streaks never punish: skip days, rest days, and a welcome back after a break.
- Free, no ads. A paid plan comes after people keep using it.
