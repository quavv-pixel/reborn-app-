// Words for the beginner guide: the welcome tour, the one-time tip on each
// tab, and the "How do I…?" answers in the Guide screen. Plain data so it is
// easy to edit and to test.

// The welcome tour a new profile sees once (it can be replayed from the Guide).
export const TOUR_STEPS = [
  {
    id: 'welcome', title: 'Welcome to REBORN',
    text: 'One app for your habits, your workouts, your money and your notes. Small steps every day add up.',
    points: ['Everything saves on this phone, in your profile.', 'Five tabs at the bottom. This tour shows each one in a few seconds.'],
  },
  {
    id: 'home', tab: 'home', title: 'Home: your day at a glance',
    text: 'Open the app and Home tells you how today is going.',
    points: ['The ring fills as you tick off today’s habits.', 'Tap an emoji to log how you feel.', 'Tick habits right here, no need to switch tabs.'],
  },
  {
    id: 'routine', tab: 'routine', title: 'Routine: build habits',
    text: 'Habits are the small things you want to do every day.',
    points: ['Type a habit (like “Drink water”) and tap +.', 'Give it a time to get a reminder.', 'Busy day? Skip a habit or take a rest day. Your streak stays safe.'],
  },
  {
    id: 'gym', tab: 'gym', title: 'Gym: log your workouts',
    text: 'Three taps to log a set.',
    points: ['Tap a muscle, then an exercise.', 'Enter weight, reps and sets, then tap Add.', 'Not sure how to do a move? The Gym book has drawings of 302 exercises.'],
  },
  {
    id: 'budget', tab: 'budget', title: 'Budget: save with a plan',
    text: 'Plan your week’s money and watch your savings grow.',
    points: ['Set what you’re saving for and how much.', 'Enter your weekly pay and list where it goes.', 'Tick a line when it’s paid this week.'],
  },
  {
    id: 'notes', tab: 'notes', title: 'Notes: never forget',
    text: 'Write down ideas, reminders and anything on your mind.',
    points: ['Tap “Write a note…”, pick a tag, Save.', 'Pin a note and it shows on Home.', 'Search or filter by tag to find it later.'],
  },
  {
    id: 'ovr', title: 'Your OVR: level up in real life',
    text: 'The OVR badge at the top is your overall score, like a player rating.',
    points: ['It goes up when you train, tick habits, save money and write notes.', 'Tap it to see your 6 stats and how to raise each one.', 'Lost? Tap the ? at the top any time for the full guide.'],
  },
];

// A one-time tip at the top of each tab: three steps to get going.
export const TAB_TIPS = {
  home: { title: 'New here? Start with Home', steps: ['Pick how you feel today.', 'Tick a habit when it’s done.', 'Watch the ring fill up.'] },
  routine: { title: 'How Routine works', steps: ['Type a habit and tap +.', 'Tap Time to get a reminder.', 'Tick it each day to build a streak.'] },
  gym: { title: 'How to log a set', steps: ['Tap a muscle, then an exercise.', 'Enter lb, reps and sets.', 'Tap Add. Forgot one? Tap Today ▾ to pick another day.'] },
  budget: { title: 'How Budget works', steps: ['Set your savings goal at the top.', 'Enter your weekly income.', 'Add lines for where money goes, tick them when paid.'] },
  notes: { title: 'How Notes work', steps: ['Tap “Write a note…” and pick a tag.', 'Tap Save.', 'Pin important ones so they show on Home.'] },
};

// The Guide screen: "How do I…?" answers grouped by tab.
export const GUIDE_SECTIONS = [
  {
    id: 'start', title: 'Getting started', items: [
      { q: 'What is REBORN?', a: 'One app to track your habits, workouts, money and notes. Every day you show up, your stats and OVR go up.' },
      { q: 'What should I do first?', a: '1) Routine: add 2 or 3 easy habits. 2) Gym: log your next workout. 3) Budget: set what you’re saving for. That’s it. Come back each day and tick things off.' },
      { webOnly: true, q: 'How do I put the app on my Home Screen?', a: 'On iPhone, open the app in Safari, tap Share (the square with an arrow), then “Add to Home Screen”. On Android, open the Chrome menu and tap “Install app” or “Add to Home screen”.' },
      { q: 'Where is my data saved?', a: 'In your profile, on this phone. Each person gets their own profile. Tap your name at the top right to switch.' },
      { q: 'How do I back up my profile?', a: 'Tap “Back up now” when Home reminds you (about once a month), or tap your name at the top right, then “Export backup” under your profile. Save the file to Files, iCloud Drive or email it to yourself. On another phone, tap “Import a profile from a backup file”.' },
      { q: 'I forgot my profile password', a: 'Profile passwords stay on this phone and can’t be recovered. If you made a backup you can import it, or delete the profile and start fresh.' },
    ],
  },
  {
    id: 'home', tab: 'home', title: 'Home', items: [
      { q: 'What does the ring mean?', a: 'How many of today’s habits you’ve done. Skipped habits don’t count against you.' },
      { q: 'How do I log my mood?', a: 'Tap one of the five faces on Home (or Routine). You can change it any time today.' },
      { q: 'Why is a note on Home?', a: 'You pinned it. Pinned notes show on Home so you see them every day. Unpin it in Notes.' },
    ],
  },
  {
    id: 'routine', tab: 'routine', title: 'Routine (habits)', items: [
      { q: 'How do I add a habit?', a: 'Go to Routine, type it in “New habit”, pick a category if you like, and tap +.' },
      { q: 'How do I get reminders?', a: 'Tap “Time” on a habit and pick a time. Then tap the bell at the top of the app to turn reminders on.' },
      { q: 'I can’t do a habit today', a: 'Tap Skip on that habit. Your streak stays safe. For a full day off, tap “Take a rest day”.' },
      { q: 'I deleted a habit by mistake', a: 'Tap Undo in the bar that pops up at the bottom. The habit comes back with all its ticks and its streak.' },
      { q: 'Can a habit be a few times a week?', a: 'Yes. When you add it, pick “Some days a week” under “How often?” and choose 1 to 6. For a habit you already have, tap “Daily” on it and pick a number. The dots show how many you’ve done this week (Monday to Sunday). A missed week just says “Fresh start Monday”.' },
      { q: 'How do I see my past days?', a: 'Tap the little calendar on a habit. You see the last 30 days (or 90): gold = done, moon = rest day, a line = skipped, dark = not done. One missed day is just one square, not the end of your progress. Weekly habits show one row per week.' },
      { q: 'What are challenges?', a: 'Ready-made plans like Winter Arc, 75 Soft or Monk Mode. Pick one and it adds the habits for you and counts the days.' },
      { q: 'What are goal runs?', a: 'A big target with a deadline, like “save $1,000 in 90 days” or “hit the gym 60 times”. REBORN tracks it and tells you if you’re on pace.' },
    ],
  },
  {
    id: 'gym', tab: 'gym', title: 'Gym', items: [
      { q: 'How do I log a set?', a: 'In “Log a set”: tap a muscle (like Chest), tap an exercise, enter the weight, reps and sets, then tap Add.' },
      { q: 'How do I log cardio?', a: 'Tap Cardio and pick an exercise like Running. It asks for minutes (and miles if you want) instead of weight.' },
      { q: 'I forgot to log yesterday', a: 'Tap “Today ▾” next to “Log a set” and pick Yesterday (or an earlier day). Log it, then tap “Back to today”.' },
      { q: 'How do I see how an exercise is done?', a: 'Scroll to the Gym book and search for it. Tap it to see the drawing and steps, then “Log this exercise”. Tap ☆ Save to keep it in ⭐ Mine.' },
      { q: 'How do I set my workout week?', a: 'Tap “Edit my week” at the top of Gym and type what each day is (like Push, Pull, Legs or Rest). The exercise buttons follow today’s plan.' },
      { q: 'What does “Beat it” mean?', a: 'After you pick an exercise, REBORN shows what you did last time and a small step up to try today.' },
    ],
  },
  {
    id: 'budget', tab: 'budget', title: 'Budget (money)', items: [
      { q: 'How do I set a savings goal?', a: 'Go to Budget and tap “Edit goal”. Enter what you’re saving for and the amount.' },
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
    id: 'ovr', title: 'OVR and stats', items: [
      { q: 'What is OVR?', a: 'Your overall score from 1 to 99, made from six stats. It rises when you show up and slowly drifts down when you don’t.' },
      { q: 'What are the six stats?', a: 'STR (lifting), END (training often and cardio), DIS (ticking habits), WLT (saving money), MND (notes, mood, personal habits), REC (sleep habits and rest days). Tap the OVR badge to see yours.' },
      { q: 'How do I raise my OVR fast?', a: 'Tap the OVR badge, then tap your lowest stat. It tells you exactly what moves it.' },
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
