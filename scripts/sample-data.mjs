// Sample data a normal person might have after a couple of weeks, for
// screenshots (scripts/screenshots.mjs, scripts/store-assets.mjs).
const pad = n => String(n).padStart(2, '0');
const dayStr = offset => {
  const d = new Date(); d.setDate(d.getDate() - offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export function sampleData(name) {
  const habits = [
    { id: 'h1', name: 'Drink 8 glasses of water', category: 'health' },
    { id: 'h2', name: 'Read 10 pages', category: 'personal', time: '21:00' },
    { id: 'h3', name: 'Walk 20 minutes', category: 'health', time: '07:30' },
    { id: 'h4', name: 'No phone after 11pm', category: 'personal' },
  ];
  const logs = {}; const moodLog = {};
  for (let i = 1; i < 14; i++) {
    logs[dayStr(i)] = habits.filter((h, j) => (i + j) % 3 !== 0).map(h => h.id);
    moodLog[dayStr(i)] = (i % 4) + 1;
  }
  logs[dayStr(0)] = ['h1', 'h3'];
  moodLog[dayStr(0)] = 3;
  const workouts = [];
  const lifts = [['Bench Press', 'Chest', 135], ['Squat', 'Legs', 185], ['Lat Pulldown', 'Back', 110]];
  [1, 3, 5, 8, 10, 12].forEach((d, k) => lifts.forEach(([exercise, muscle, w], j) =>
    workouts.push({ id: `w${k}${j}`, date: dayStr(d), exercise, muscle, sets: '3', reps: '8', weight: String(w + (6 - k) * 5) })));
  workouts.push({ id: 'wc', date: dayStr(2), exercise: 'Treadmill', muscle: 'Cardio', minutes: '25', miles: '2.1', sets: '', reps: '', weight: '' });
  const notes = [
    { id: 'n1', text: 'Meal prep Sunday: rice, chicken, broccoli', tag: 'General', pinned: true, createdAt: dayStr(1) },
    { id: 'n2', text: 'Ask about the weekend shift', tag: 'Work', pinned: false, createdAt: dayStr(2) },
    { id: 'n3', text: 'Try 5x5 on squats next month', tag: 'Gym', pinned: false, createdAt: dayStr(4) },
  ];
  const p = k => `p:${name}:${k}`;
  return {
    [p('routine-data')]: { habits, logs, moodLog, schedule: [], skips: {}, restDays: [], runs: [], challenge: null },
    [p('gym-data')]: { workouts, favorites: [] },
    [p('notes-data')]: { notes },
    [p('budget-data')]: {
      transactions: [], monthlyBudget: 0, weeklyIncome: 600, bills: [], billPayments: {},
      weeklyPlan: [
        { id: 'b1', category: 'Rent', amount: 250, done: true },
        { id: 'b2', category: 'Groceries', amount: 90, done: false },
        { id: 'b3', category: 'Savings', amount: 100, done: false },
      ],
      goal: { name: 'New laptop', target: 1200, saved: 430, targetDate: dayStr(-120), debtAmount: 0, debtCleared: false, weeklySavingsAmount: 100, debtWeeklyPayment: 0 },
    },
  };
}

