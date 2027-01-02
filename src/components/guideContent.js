// Words for the beginner guide: the welcome tour, the one-time tip on each
// tab, and the "How do I…?" answers in the Guide screen. Plain data so it is
// easy to edit and to test.

// The welcome tour a new profile sees once (it can be replayed from the Guide).
export const TOUR_STEPS = [
  {
    id: 'home', tab: 'home', title: 'Tick a habit. Lift Cobble up.',
    text: 'Pick a few small habits. Tap one when you’ve done it. Home shows how your day is going.',
    points: ['Skip a habit on a busy day and your streak stays safe.', 'Need a full day off? Take a rest day.'],
  },
  {
    id: 'welcome', title: 'Routine, Gym, Budget and Notes are in the bar at the bottom',
    text: 'Log a lift, save toward a goal, jot a note. Skip them for now if you like. Each tab shows a short tip the first time you open it.',
    points: ['The Score at the top goes up when you show up. Tap it to see why.'],
  },
  {
    id: 'backup', title: 'Your habits stay on this phone',
    text: 'Your habits, notes and money stay on this device. Your profile password can’t be reset, so save a backup file now and then.',
    points: ['Tap the round letter at the top right to open Me. Tap Back up there and type your password.'],
  },
];

// A one-time tip at the top of each tab: three steps to get going.
export const TAB_TIPS = {
  home: { title: 'How Home works', steps: ['Tick a habit when it’s done.', 'Every one you finish lifts Cobble.', 'Tap Score at the top to see what moves it.'] },
  routine: { title: 'How Routine works', steps: ['Type a habit and tap +.', 'Tap Time to get a reminder.', 'Tick it each day to build a streak.'] },
  gym: { title: 'How to log a set', steps: ['Tap a muscle, then an exercise.', 'Enter lb, reps and sets.', 'Tap Add. Forgot one? Tap Today ▾ to pick another day.'] },
  budget: { title: 'How Budget works', steps: ['Set your savings goal at the top.', 'Enter your weekly income.', 'Add lines for where money goes, tick them when paid.'] },
  notes: { title: 'How Notes work', steps: ['Tap “Write a note…” and pick a tag.', 'Tap Save.', 'Pin important ones so they show on Home.'] },
};

// The Guide screen: "How do I…?" answers grouped by tab.
export const GUIDE_SECTIONS = [
  {
    id: 'start', title: 'Getting started', items: [
      { q: 'What is Trackrise?', a: 'One app to track your habits, workouts, money and notes. Every day you show up, your stats and Score go up.' },
      { q: 'What should I do first?', a: '1) Routine: add 2 or 3 easy habits. 2) Gym: log your next workout. 3) Budget: set what you’re saving for. That’s it. Come back each day and tick things off.' },
      { webOnly: true, q: 'How do I put the app on my Home Screen?', a: 'On iPhone, open the app in Safari, tap Share (the square with an arrow), then “Add to Home Screen”. On Android, open the Chrome menu and tap “Install app” or “Add to Home screen”.' },
      { q: 'Where is my data saved?', a: 'In your profile, on this phone. Each person gets their own profile. Tap the round letter at the top right to open Me, where you can back up, lock the app or switch profile.' },
      { q: 'Does Trackrise send anything about me?', a: 'Your habits, notes, workouts and money stay on this phone, unless you make an account to sync them. If something breaks on the website version, it sends what went wrong and your type of phone, so it can be fixed: never names, habits, notes or amounts. Settings → Privacy has the full list.' },
      { q: 'How do I back up my profile?', a: 'Tap “Back up now” when Home reminds you (about once a month), or tap the round letter at the top right, then Settings → “Save a backup”. Type your profile password and the file saves. Save the file to Files, iCloud Drive or email it to yourself. On another phone, tap “Import a profile from a backup file”.' },
      { q: 'I forgot my profile password', a: 'If you made an account and were signed in on this phone, you can set a new one with your account password. Without an account it can’t be recovered: delete the profile and start fresh, or import a backup if you remember the password it was saved with.' },
      { q: 'How do I see my habits on another phone?', a: 'Make a free account: round letter → Settings → “Create an account”, then confirm the email. Sign in with the same account on the other phone.' },
      { q: 'How do I turn on dark mode?', a: 'Tap the round letter at the top right, then Settings. Under “Light or dark” pick Light, Dark or Match my phone. Sounds, the rest timer and your password are in Settings too.' },
    ],
  },
  {
    id: 'home', tab: 'home', title: 'Home', items: [
      { q: 'How do I change how Home looks?', a: 'Scroll to the bottom of Home and tap “Edit Home and change the look”, or open Settings. Pick Balloons, Records, Gems or Buddies. Your habits stay the same.' },
      { q: 'What lifts Cobble?', a: 'Each habit you finish today adds a balloon. Skipped habits don’t count against you.' },
      { q: 'What is a streak, and what is “shown up”?', a: 'A day counts when you tick a habit or log a workout. Your streak is days in a row, and it resets after a miss. “Days shown up” is the total, and it never goes down.' },
      { q: 'Who is the stone figure on Home?', a: 'Cobble. It fell apart, and it gets back up on the first day you show up. It has 10 cracks, and they turn to gold between day 1 and day 100. It gets a scarf on day 7, climbing gear on day 30, and plants its flag on day 100. If you miss a day, nothing breaks again. Tap it on Home, or tap the round letter at the top, to see every form and give it your own name.' },
      { q: 'How do I log my mood?', a: 'Tap one of the five faces on Home (or Routine). You can change it any time today.' },
      { q: 'Why is a note on Home?', a: 'You pinned it. Pinned notes show on Home so you see them every day. Unpin it in Notes.' },
    ],
  },
  {
    id: 'routine', tab: 'routine', title: 'Routine (habits)', items: [
      { q: 'How do I add a habit?', a: 'Go to Routine, type it in “New habit”, pick a category if you like, and tap +.' },
      { q: 'How do I get reminders?', a: 'Tap “Time” on a habit and pick a time. Then tap the bell icon at the top right of the app to turn reminders on.' },
      { q: 'I can’t do a habit today', a: 'Tap Skip on that habit. Your streak stays safe. For a full day off, tap “Take a rest day”.' },
      { q: 'I deleted a habit by mistake', a: 'Tap Undo in the bar that pops up at the bottom. The habit comes back with all its ticks and its streak.' },
      { q: 'Can a habit be a few times a week?', a: 'Yes. When you add it, pick “Some days a week” under “How often?” and choose 1 to 6. For a habit you already have, tap “Daily ▾” on it and pick a number. The dots show how many you’ve done this week (Monday to Sunday). A missed week just says “Fresh start Monday”.' },
      { q: 'How do I see my past days?', a: 'Tap “Past days” on a habit. You see the last 30 days (or 90): a tick = done, moon = rest day, a line = skipped, plain = not done. One missed day is just one square, not the end of your progress. Weekly habits show one row per week.' },
      { q: 'What are challenges?', a: 'Ready-made sets of habits for 30 to 90 days, like Winter Arc, 75 Soft or Monk Mode. Pick one and it adds the habits for you and counts the days.' },
      { q: 'What are goal runs?', a: 'A big target with a deadline, like “save $1,000 in 90 days” or “hit the gym 60 times”. Trackrise tracks it and tells you if you’re on pace.' },
    ],
  },
  {
    id: 'gym', tab: 'gym', title: 'Gym', items: [
      { q: 'How do I log a set?', a: 'In “Log a set”: tap a muscle (like Chest), tap an exercise, enter the weight, reps and sets, then tap Add.' },
      { q: 'How do I log cardio?', a: 'Tap Cardio and pick an exercise like Running. It asks for minutes (and miles if you want) instead of weight.' },
      { q: 'I forgot to log yesterday', a: 'Tap “Today ▾” next to “Log a set” and pick Yesterday (or an earlier day). Log it, then tap “Back to today”.' },
      { q: 'How do I see how an exercise is done?', a: 'Scroll to the Gym book and search for it. Tap it to see the drawing and steps, then “Log this exercise”. Tap ☆ Save to keep it in ⭐ Mine.' },
      { q: 'How do I set my workout week?', a: 'Tap “Set my gym days” at the top of Gym and type what each day is (like Push, Pull, Legs or Rest). The exercise buttons follow today’s plan.' },
      { q: 'What does “Beat it” mean?', a: 'After you pick an exercise, Trackrise shows what you did last time and a small step up to try today.' },
    ],
  },
  {
    id: 'budget', tab: 'budget', title: 'Budget (money)', items: [
      { q: 'How do I set a savings goal?', a: 'Go to Budget and tap “Set a goal” (or “Edit” if you already have one). Enter what you’re saving for and the amount.' },
      { q: 'How do I add money to savings?', a: 'Tap a quick amount button or type an amount and add it. Made a mistake? Tap Undo next to it under Recent.' },
      { q: 'How does the weekly plan work?', a: 'Enter your weekly income, then add lines for where it goes (rent, food, savings…). Tick each line when it’s paid this week. Ticks reset every week.' },
    ],
  },
  {
    id: 'notes', tab: 'notes', title: 'Notes', items: [
      { q: 'How do I write a note?', a: 'Tap “Write a note…”, type, pick a tag (General, Money, Gym, Idea…) and tap Save.' },
      { q: 'How do I edit or delete a note?', a: 'Tap the pencil to edit the text or tag. Tap the bin to delete; tap Undo right away if it was a mistake.' },
      { q: 'How do I find an old note?', a: 'Use the search box, or tap a tag button to see only those notes.' },
    ],
  },
  {
    id: 'ovr', title: 'Score and stats', items: [
      { q: 'What is my Score?', a: 'Your overall score from 1 to 99, made from six stats. Everyone starts at 40. It rises when you show up and slowly drifts down when you don’t. It is the average of the six stats, so one tick moves a stat before it moves the Score.' },
      { q: 'What are the six stats?', a: 'STR (lifting), END (training often and cardio), DIS (ticking habits), WLT (saving money), MND (notes, mood, personal habits), REC (sleep habits and rest days). Tap the Score at the top to see yours.' },
      { q: 'How do I raise my Score fast?', a: 'Tap the Score at the top, then tap your lowest stat. It tells you exactly what moves it.' },
    ],
  },
];

// Simple search over the Guide: every word must appear in the question or answer.
// `native`: the App Store / Google Play app, which leaves out website-only
// answers (like adding the site to the Home Screen).
export function searchGuide(query, { native = false } = {}) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const sections = native
    ? GUIDE_SECTIONS.map(s => ({ ...s, items: s.items.filter(it => !it.webOnly) }))
    : GUIDE_SECTIONS;
  if (!words.length) return sections;
  return sections
    .map(s => ({ ...s, items: s.items.filter(it => { const hay = (it.q + ' ' + it.a + ' ' + s.title).toLowerCase(); return words.every(w => hay.includes(w)); }) }))
    .filter(s => s.items.length);
}
