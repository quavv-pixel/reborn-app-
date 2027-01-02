# Trackrise: App Store and Google Play listing

Everything to copy into App Store Connect and the Google Play Console. Every
claim here matches what the app really does today. Change the text freely, but
keep within the character limits (checked by `test/listing.test.js`, part of `npm test`).

Images: `store/ios/` (iPhone, 1290 x 2796) and `store/android/` (phone
1080 x 2160, feature graphic 1024 x 500, icon 512 x 512). Make them again with
`npm run store:assets` after the app changes.

---

## Name

The App Store needs a name no other app uses. "ReBorn" is already taken there.
Pick one (it can be the same on Google Play):

<!-- name -->
Trackrise: Habits, Gym & Money
<!-- /name -->

Other options: "Trackrise Life Tracker", "Trackrise: Level Up Daily".
Check it's free by searching the App Store, and ask a lawyer about the name
before you pay for anything with it on.

## App Store (Apple)

**Subtitle** (30 max)
<!-- subtitle -->
Habits, gym, budget and notes
<!-- /subtitle -->

**Promotional text** (170 max, can be changed any time without review)
<!-- promo -->
Every day is a fresh start. Tick your habits, log your lifts, plan your money and watch your Score level up. Works offline, no ads.
<!-- /promo -->

**Keywords** (100 max, commas, no spaces)
<!-- keywords -->
habit tracker,workout log,gym,budget,savings,streak,routine,fitness,planner,self improvement,notes
<!-- /keywords -->

**Primary category:** Health & Fitness. **Secondary:** Productivity.

**Age rating:** answer "None" to every content question. Result: 4+.

## Google Play

**Short description** (80 max)
<!-- short -->
Habits, workouts, budget and notes in one app. Level up a little every day.
<!-- /short -->

**Category:** Health & Fitness. **Tags:** Habit tracker, Workout tracker, Budget.

**Content rating (IARC questionnaire):** no violence, no sexual content, no
gambling, no user chat, no sharing of location. Result: Everyone.

**Target audience:** 13 and older (13-15, 16-17, 18+). The Terms already say
13+, and picking under-13 would add Google's Families rules.

## Description (both stores, 4000 max)

<!-- description -->
Trackrise is one app for the things that make you better every day: your habits, your workouts, your money and your notes. Small steps, every day. Every day is a fresh start.

YOUR DAY AT A GLANCE
• Home shows how today is going: a ring fills as you tick off habits
• Log your mood with one tap
• See today's gym plan and your savings at a glance
• Pin your important notes to Home

HABITS THAT STICK
• Add habits in seconds and give them a time for a daily reminder
• Reminders arrive even when the app is closed
• Keep your streak safe with skip days and rest days
• Take on challenges like Winter Arc, 75 Soft or Monk Mode
• Undo anything you tick by mistake

GYM LOG
• Log a set in three taps: muscle, exercise, weight x reps x sets
• Built-in rest timer
• Gym book with drawings of 302 exercises, and how to do each one
• Cardio, personal records and your weekly split
• Forgot to log yesterday? Pick the day and add it
• Got a weekly plan? Paste it in: targets, workouts, meals and groceries

MONEY
• Set a savings goal and watch it fill up
• Plan where each week's pay goes and tick lines off when paid
• Keep track of your bills
• Undo for budget changes

NOTES
• Quick notes with tags, pins and search
• Grouped by day so you can find them later

YOUR SCORE
Like a player rating for real life. Your overall score and six stats (Strength, Endurance, Discipline, Wealth, Mind, Recovery) go up as you train, tick habits, save money and write notes. Earn badges and level up.

PRIVATE BY DEFAULT
• Everything is saved on your phone. No account needed
• Works offline
• No ads, no tracking
• Several people can share a phone: each gets their own profile with a password
• Export a backup file any time
• Optional free account to sync between phones and keep your data safe if you change phones

New here? A short welcome tour and a ? help button explain every part of the app.
<!-- /description -->

## Links

- Privacy policy: https://reborn-app-nine.vercel.app/privacy.html
- Terms: https://reborn-app-nine.vercel.app/terms.html
- Support URL (Apple asks for one): the privacy page works until you have a
  support page or email. Apple and Google also ask for a **contact email**,
  which only you can give.

Fill in the blanks on the privacy and terms pages first (your name or business,
city and country, contact email). Both stores check that the privacy
page is real and matches these answers.

## Privacy answers

### Apple: App Privacy ("nutrition label")

- **Tracking:** No. The app doesn't track people across other apps or websites.
- **Data used to track you:** none.
- **Data linked to you** (only for people who make a cloud account):
  - Contact Info → Email Address → App Functionality
  - User Content → Other User Content (habits, workouts, budget, notes) → App Functionality
- **Crash data:** the store apps send none today, so leave it out. (Only the
  website version sends crash reports. That changes if you set `VITE_SENTRY_DSN`:
  then add Diagnostics → Crash Data → App Functionality, not linked to you.)
- **Data not linked to you:** Usage Data → Product Interaction → Analytics,
  only if anonymous counts are switched on (`VITE_UMAMI_WEBSITE_ID`). If you
  switch these on, add the same line to `ios/App/App/PrivacyInfo.xcprivacy`.
- People who don't make an account send none of their habits, workouts, money
  or notes: that data stays on the phone.

### Google Play: Data safety

- Does the app collect or share data? **Yes, collects** (only with a cloud
  account). **Shares:** No.
- Collected: **Email address** (Account management), **Other user-generated
  content** (App functionality). Both optional: the app works without an account.
- **Crash logs** (App diagnostics): the store apps send none unless you set `VITE_SENTRY_DSN`.
- Encrypted in transit: **Yes**.
- Can people ask for their data to be deleted? **Yes**: "Delete my account" in
  the app removes the cloud account and its data.
- **Delete account URL:** https://reborn-app-nine.vercel.app/delete-account.html

### Google Play: other forms you'll see

- **Health apps declaration:** the app has fitness and habit tracking that
  people type in themselves. It doesn't read health sensors or Health
  Connect, and gives no medical advice.
- **Financial features declaration:** a personal budget planner. It doesn't
  connect to banks, move money, give loans or sell financial products.
- **Ads:** No ads.
- **App access:** everything works without signing in. Tell the reviewer:
  "Tap + New profile, type any name and password, then Create."

## Notes for Apple's reviewer

<!-- review -->
No sign-in is needed. On the first screen tap "+ New profile", type any name and password, and tap Create. A short tour explains each tab. Reminders: give a habit a time in Routine, then tap the bell at the top. The optional cloud account (Sign in on the first screen) only syncs data between phones. All data otherwise stays on the device.
<!-- /review -->

## Before you submit (checklist)

1. Apple Developer Program ($99/year) and Google Play Console ($25 once).
2. Final name chosen and free on both stores.
3. Privacy and terms pages filled in (name, location, email, price).
4. Supabase project restored, so the optional cloud account works for the reviewer.
5. Pro payments: until in-app purchases are set up, leave Pro switched off
   (`require_payment` stays false) so nothing in the app asks for money.
6. Google Play, new personal account: run a closed test with at least 12
   testers for 14 days before you can publish.
