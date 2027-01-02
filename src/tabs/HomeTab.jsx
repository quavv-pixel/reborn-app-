// The Home tab: a "today" screen you can act on, not a list of numbers.
//   1. A sunrise that rises with today's habits, Cobble, one headline and a ring
//   2. Today: tick habits right here, today's gym plan, savings progress
//   3. Gold cracks, streak and days shown up, then a one-tap mood check-in
//   4. Challenge and 90-day runs, then "Your week" (with Share)
//   5. Pinned notes, and the thought of the day
// Pure view: every value and handler arrives as a prop from LifeTracker.jsx.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle, Panel, SecretInput, dimText, glassCard, inputStyle } from '../components/ui.jsx';
import { MOOD_LABELS, noteTagColor, workoutLine } from '../lib/constants.js';
import { addDays, fmtTime, fmtMoney, greeting } from '../lib/utils.js';
import { CRACK_DAYS, PAL_NAME, healedCracks, homeHeadline, lookFor, nextCrack, stageFor } from '../lib/life.js';
import { Face, HabitIcon, Sunrise } from '../components/art.jsx';
import Cobble3D from '../components/Cobble3D.jsx';
import { ChevronRight, ClipboardList, Dumbbell, Pin, Wallet } from 'lucide-react';
import { hasPlan, planForDate, targetsDoneOn } from '../lib/plan.js';
import { isWeekly, weeklyProgress } from '../lib/progress.js';
import ChallengeCard from '../components/ChallengeCard.jsx';
import GoalRuns from '../components/GoalRuns.jsx';
import InstallPrompt from '../components/InstallPrompt.jsx';
import { useCloudState } from '../components/AccountPanel.jsx';
import { backupAgo, backupDue, loadBackupState, snoozeBackup } from '../lib/backup.js';
import { ShieldCheck } from 'lucide-react';
import { reducedMotion, riseIn, useRingMotion } from '../lib/motion.js';
import { bestStreak, daysShownUp, topStreak } from '../lib/progress.js';
import StreakFlame from '../components/StreakFlame.jsx';
import ShownUpBadge from '../components/ShownUpBadge.jsx';
import WeekRecap from '../components/WeekRecap.jsx';
import { hasEverTicked, pickedText, starterPicks, wantsStarters, wantsWelcomeBack, welcomeBackText, welcomeBackTitle } from '../lib/firstwin.js';
import { goalIsSet } from '../lib/money.js';

// Monthly nudge to save a backup file (only when not using cloud sync).
function BackupReminder({ profile, hasData, backupNow }) {
  const cloud = useCloudState();
  const synced = !!cloud.user && cloud.status !== 'needs-payment';
  const [state, setState] = useState(() => loadBackupState(profile));
  const [busy, setBusy] = useState(false);
  // The file is locked with the profile password, so "Back up now" first
  // opens a password box, then saves.
  const [asking, setAsking] = useState(false);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  if (!backupDue(state, { hasData, synced })) return null;
  async function now(e) {
    if (e) e.preventDefault();
    if (!asking) { setAsking(true); setErr(''); return; }
    if (!pw) { setErr('Type your profile password.'); return; }
    setBusy(true);
    try {
      const res = await backupNow(pw);
      if (res === 'wrong-password') { setErr('Wrong password.'); return; }
      if (res) { setPw(''); setAsking(false); setState(loadBackupState(profile)); }
    } finally { setBusy(false); }
  }
  function later() { snoozeBackup(profile); setState(loadBackupState(profile)); }
  return (
    <section className="mb-3 p-4" style={{ ...glassCard(20), border: '1px solid var(--accent)' }} data-testid="backup-reminder">
      <div className="flex gap-3">
        <ShieldCheck size={22} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
        <div className="min-w-0">
          <p className="text-sm font-semibold">Back up your Trackrise</p>
          <p className="text-xs mt-0.5" style={dimText}>
            Everything is saved only on this phone. Save a backup file so a lost or broken phone doesn't lose it.
            {' '}Last backup: {backupAgo(state.last)}.
          </p>
          <form onSubmit={now}>
            {asking && (
              <>
                <p className="text-xs mt-3 mb-1.5" style={dimText}>Your profile password locks the file, so only you can open it.</p>
                <SecretInput autoFocus value={pw} onChange={e => { setPw(e.target.value); setErr(''); }} aria-label="Profile password for the backup"
                  placeholder="Profile password" className="w-full text-sm px-3 py-2 focus:outline-none" style={inputStyle} />
                {err && <p className="text-xs mt-1.5" style={{ color: 'var(--danger)' }}>{err}</p>}
              </>
            )}
            <div className="flex gap-2 mt-3">
              <button type="submit" disabled={busy} className="text-sm font-semibold px-4 py-2"
                style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 12, opacity: busy ? 0.6 : 1 }}>
                {busy ? 'Saving…' : asking ? 'Save backup' : 'Back up now'}
              </button>
              <button type="button" onClick={later} className="text-sm px-3 py-2" style={{ color: 'var(--dim)', background: 'transparent' }}>Later</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

const MAX_HABITS = 6;

// Today's progress ring in the Home color. It fills and counts up with Motion
// (nothing moves for people who chose "Reduce motion"; it just shows the number).
function Ring({ pct, size = 86 }) {
  const stroke = 9;
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const { circle, label } = useRingMotion(pct, c);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}% of today done`} className="flex-shrink-0"
      style={{ filter: pct > 0 ? 'drop-shadow(0 0 10px var(--glow-soft))' : undefined }}>
      <defs>
        {/* The ring is drawn in gold metal: dark at the start, bright at the end. */}
        <linearGradient id="ringGold" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--gold-deep)" />
          <stop offset="55%" stopColor="var(--gold)" />
          <stop offset="100%" stopColor="var(--gold-light)" />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={size / 2} fill="rgba(16,10,26,.78)" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth={stroke} />
      <circle ref={circle} cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ringGold)" strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text ref={label} x="50%" y="50%" textAnchor="middle" dominantBaseline="central" style={{ fontSize: 19, fontWeight: 800, fill: 'var(--text)', fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }} />
    </svg>
  );
}

// A row in the Today card that jumps to another tab.
function LinkRow({ icon: Icon, title, detail, onClick, testid }) {
  return (
    <button onClick={onClick} data-testid={testid} className="w-full flex items-center gap-3 py-2.5 text-left" style={{ background: 'transparent', borderTop: '1px solid var(--border)', borderRadius: 0 }}>
      <span className="w-9 h-9 flex items-center justify-center flex-shrink-0" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: 10 }}><Icon size={17} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs break-words" style={dimText}>{detail}</span>
      </span>
      <ChevronRight size={16} style={dimText} />
    </button>
  );
}

function GetStarted({ steps, setTab }) {
  const done = steps.filter(s => s.done).length;
  return (
    <section className="mb-3 p-4" style={{ ...glassCard(20), border: '1.5px dashed var(--accent)' }} data-testid="get-started">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Get started</h2>
        <p className="text-xs" style={dimText}>{done} of {steps.length} done</p>
      </div>
      <ul className="mt-2">
        {steps.map(s => (
          <li key={s.label}>
            <button onClick={() => setTab(s.tab)} className="w-full flex items-center gap-3 py-2 text-left" style={{ background: 'transparent' }}>
              <CheckCircle on={s.done} decorative />
              <span className="flex-1 text-sm" style={{ color: s.done ? 'var(--dim)' : 'var(--text)', textDecoration: s.done ? 'line-through' : 'none' }}>{s.label}</span>
              {!s.done && <ChevronRight size={16} style={dimText} />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// "Pick 3 easy ones to start": tappable habit chips for a brand-new Home, so the
// first tick is seconds away. The person chooses; nothing is added for them.
// Tap a chip to add that habit (it turns gold and says "Added"); tap it again to remove it.
function Starters({ routine, addHabit, removeHabit, setTab }) {
  const picks = starterPicks(routine);
  const n = picks.filter(p => p.habit).length;
  return (
    <section className="mb-3 p-4" style={{ ...glassCard(20), border: '1px solid var(--accent)' }} data-testid="starters" aria-labelledby="starters-title">
      <h2 id="starters-title" className="text-lg font-bold" data-testid="starters-title">{n >= 3 ? `${n} added. Now tick one below.` : 'Pick 3 easy ones to start'}</h2>
      <p className="text-xs mt-0.5 mb-3" style={dimText}>Small is fine. Tap to add. You can rename or delete them any time.</p>
      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))' }}>
        {picks.map((p, i) => {
          const on = !!p.habit, look = lookFor(p.name, i);
          return (
            <button key={p.name} type="button" data-testid="starter-chip" aria-pressed={on}
              aria-label={on ? `Added: ${p.name}` : `Add habit: ${p.name}`}
              onClick={() => (on ? removeHabit(p.habit.id) : addHabit(p.name, p.category))}
              className="text-sm font-semibold px-3 py-2 flex items-center gap-2.5 text-left leading-tight"
              style={{ minHeight: 60, borderRadius: 16, background: on ? 'linear-gradient(135deg, var(--gold-light), var(--gold-deep))' : 'rgba(255,255,255,.05)', border: `1px solid ${on ? 'transparent' : 'rgba(230,179,74,.35)'}`, color: on ? '#14110a' : 'var(--text)' }}>
              <span className="flex-shrink-0" style={{ color: on ? '#14110a' : 'var(--gold)' }}><HabitIcon name={look.icon} size={22} /></span>
              {on ? <span>Added: {p.name}</span> : p.name}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-2 mt-3">
        <p className="text-xs" style={dimText} aria-live="polite" data-testid="starters-count">{pickedText(n)}</p>
        <button type="button" onClick={() => setTab('routine')} className="text-xs font-semibold px-2" style={{ color: 'var(--accent)', background: 'transparent', minHeight: 44, margin: '-12px -8px -12px 0' }}>Add my own instead</button>
      </div>
    </section>
  );
}

// A small, calm toast the first time a habit is ticked (4 seconds, or tap to close).
function FirstTickToast({ onClose }) {
  const bar = useRef(null);
  useEffect(() => { riseIn(bar.current); const t = setTimeout(onClose, 4000); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className="fixed inset-x-0 z-40 flex justify-center px-4" style={{ bottom: 'calc(76px + var(--rest-bar, 0px) + env(safe-area-inset-bottom, 0px))' }}>
      <div ref={bar} role="status" data-testid="first-tick-toast" className="flex items-center gap-3 pl-4 pr-2 py-2 text-sm"
        style={{ background: 'var(--text)', color: 'var(--bg)', borderRadius: 999, boxShadow: '0 6px 24px rgba(0,0,0,.25)', maxWidth: '100%' }}>
        <span>First one done. Your ring just moved.</span>
        <button type="button" onClick={onClose} aria-label="Dismiss" className="text-sm font-semibold px-3 flex-shrink-0" style={{ minHeight: 44, background: 'transparent', color: 'inherit' }}>✕</button>
      </div>
    </div>
  );
}

// A calm "welcome back" after 2 or more full days away: no guilt, no "you lost…".
// It stays for the rest of that day (even after a tick) until it's dismissed.
const wbKey = profile => `reborn:welcome-back:${profile}`;
function loadWb(profile) { try { return JSON.parse(localStorage.getItem(wbKey(profile)) || '{}') || {}; } catch { return {}; } }
function WelcomeBack({ profile, firstName, routine, today, workoutDays }) {
  const [st, setSt] = useState(() => loadWb(profile));
  const away = wantsWelcomeBack(routine, today, workoutDays);
  const showing = st.day === today ? !st.dismissed : away;
  useEffect(() => {
    if (showing && st.day !== today) {
      const next = { day: today };
      setSt(next);
      try { localStorage.setItem(wbKey(profile), JSON.stringify(next)); } catch { /* not important */ }
    }
  }, [showing, st.day, today, profile]);
  if (!showing) return null;
  const bestRun = Math.max(0, ...routine.habits.filter(h => !isWeekly(h)).map(h => bestStreak(h.id, routine, today)));
  function close() {
    const next = { day: today, dismissed: true };
    setSt(next);
    try { localStorage.setItem(wbKey(profile), JSON.stringify(next)); } catch { /* not important */ }
  }
  function goToToday() {
    const el = document.querySelector('[data-testid="home-today"]');
    if (el) el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }
  return (
    <section className="mb-3 p-4" style={{ ...glassCard(20), border: '1px solid var(--border)' }} data-testid="welcome-back" role="status">
      <h2 className="text-lg font-bold">{welcomeBackTitle(firstName)}</h2>
      <p className="text-sm mt-1" style={dimText}>{welcomeBackText(bestRun)}</p>
      <div className="flex gap-2 mt-3">
        <button type="button" onClick={goToToday} className="text-sm font-semibold px-4"
          style={{ minHeight: 44, borderRadius: 12, background: 'var(--accent)', color: 'var(--on-accent)' }}>Tick one now</button>
        <button type="button" onClick={close} className="text-sm font-semibold px-4"
          style={{ minHeight: 44, borderRadius: 12, border: '1px solid var(--border)', color: 'var(--dim)', background: 'transparent' }}>Dismiss</button>
      </div>
    </section>
  );
}

// Cards people can hide from Home ("Edit Home" at the bottom). The greeting
// and today's habits always stay. Saved per profile, on this phone.
const HOME_PARTS = [
  ['mood', 'Mood'],
  ['plan', 'My plan row'],
  ['gym', 'Gym row'],
  ['money', 'Money row'],
  ['week', 'Your week'],
  ['pinned', 'Pinned notes'],
  ['quote', 'Quote'],
];
const hiddenKey = profile => `reborn:home-hidden:${profile}`;
function loadHidden(profile) {
  try { const v = JSON.parse(localStorage.getItem(hiddenKey(profile)) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

export default function HomeTab({ openMe, shareCard, addHabit, removeHabit, backupNow, runs, challenge, week, shareProgress, goal, gym, habitsToday, profile, quote, routine, setTab, today, todayIdx, toggleHabit, setMood, notes, weekPlan, openPlan }) {
  const habits = [...routine.habits].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const skipped = new Set((routine.skips || {})[today] || []);
  const restDay = (routine.restDays || []).includes(today);
  // A weekly habit ("4 times a week") is only due today when it's ticked or every
  // remaining day is needed; otherwise it's optional and doesn't lower the ring.
  const counted = habits.filter(h => !skipped.has(h.id)
    && (!isWeekly(h) || habitsToday.includes(h.id) || weeklyProgress(h, routine, today).status === 'needs-today'));
  const doneCount = counted.filter(h => habitsToday.includes(h.id)).length;
  const pct = counted.length ? Math.round((doneCount / counted.length) * 100) : 0;
  const mood = routine.moodLog ? routine.moodLog[today] : undefined;
  const plan = gym.split[todayIdx] ? gym.split[todayIdx].type : 'Rest';
  // A new profile's week is all "Rest" by default: that is "no plan", not a plan of rest days.
  const hasGymPlan = (gym.split || []).some(s => s && s.type && s.type !== 'Rest');
  const todaySets = gym.workouts.filter(w => w.date === today);
  const saved = Number(goal.saved) || 0, target = Number(goal.target) || 0;
  const savedPct = target ? Math.min(100, Math.round((saved / target) * 100)) : 0;
  const pinned = (notes || []).filter(n => n.pinned).slice(0, 3);
  const firstName = (profile || '').split(' ')[0];
  const streak = topStreak(routine, today);
  const shownUp = daysShownUp(routine, gym.workouts.map(w => w.date), today);
  // First minute: the starter chips stay while the person picks (they are only
  // offered to a profile that had no habits when Home opened), then a gentle
  // line, then one toast on the very first tick.
  const [pickingStarters] = useState(() => wantsStarters(routine));
  const everTicked = hasEverTicked(routine);
  const showStarters = pickingStarters && !everTicked;
  const [firstToast, setFirstToast] = useState(false);
  const wasTicked = useRef(everTicked);
  const closeToast = useCallback(() => setFirstToast(false), []);
  useEffect(() => {
    if (everTicked && !wasTicked.current) {
      let seen = false;
      try { seen = localStorage.getItem(`reborn:first-tick:${profile}`) === '1'; localStorage.setItem(`reborn:first-tick:${profile}`, '1'); } catch { /* not important */ }
      if (!seen) setFirstToast(true);
    }
    wasTicked.current = everTicked;
  }, [everTicked, profile]);
  const [hidden, setHidden] = useState(() => loadHidden(profile));
  const [editing, setEditing] = useState(false);
  const shows = part => !hidden.includes(part);
  function togglePart(part) {
    const next = hidden.includes(part) ? hidden.filter(p => p !== part) : [...hidden, part];
    setHidden(next);
    try { localStorage.setItem(hiddenKey(profile), JSON.stringify(next)); } catch { /* not important */ }
  }

  const steps = [
    { label: 'Add your first habit', tab: 'routine', done: routine.habits.length > 0 },
    { label: 'Log a workout', tab: 'gym', done: gym.workouts.length > 0 },
    { label: 'Set a savings goal', tab: 'budget', done: goalIsSet(goal) },
  ];
  const showStart = steps.some(s => !s.done);

  const headline = homeHeadline({ habits: habits.length, due: counted.length, done: doneCount, rest: restDay });
  const finished = counted.length > 0 && doneCount === counted.length;
  const light = restDay ? 0.5 : counted.length ? doneCount / counted.length : habits.length ? 1 : 0;
  const stage = stageFor(shownUp), gold = healedCracks(shownUp), crack = nextCrack(shownUp), since = CRACK_DAYS[gold - 1] || 0;
  const pal = routine.friend || PAL_NAME;
  // Cobble on Home: hold him to finish the next habit; he cheers and talks about what you just did.
  const nextDue = counted.find(h => !habitsToday.includes(h.id));
  const [burst, setBurst] = useState(0);
  const [cheer, setCheer] = useState(null);       // the habit just finished, for his line and his cheer
  const [nudge, setNudge] = useState(false);      // let go too early
  useEffect(() => { if (!nudge) return undefined; const t = setTimeout(() => setNudge(false), 2200); return () => clearTimeout(t); }, [nudge]);
  const prevDone = useRef(doneCount);
  const cheerSeen = useRef(new Set(habitsToday));
  useEffect(() => {
    const grew = doneCount > prevDone.current;
    const name = grew ? counted.find(h => habitsToday.includes(h.id) && !cheerSeen.current.has(h.id))?.name : null;
    prevDone.current = doneCount; cheerSeen.current = new Set(habitsToday);
    if (!grew) return undefined;
    setBurst(b => b + 1); setCheer(name || 'That one');
    const timer = setTimeout(() => setCheer(null), 2600);
    return () => clearTimeout(timer);
  }, [doneCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const crackToday = doneCount > 0 && CRACK_DAYS.includes(shownUp);
  const say = restDay ? 'Rest day. I’m taking a nap 😴'
    : habits.length === 0 ? 'Add a habit and I’ll start mending.'
    : finished ? (crackToday ? 'All done, and a crack just turned gold ✦' : 'All done today. See you tomorrow, legend ✦')
    : nudge ? 'Hold me a bit longer… until the gold ring closes.'
    : cheer ? `${cheer}: done! ${['I feel lighter.', 'Gold looks good on us.', 'We’re climbing.', 'Keep it going.'][doneCount % 4]}`
    : doneCount === 0 && nextDue ? `Hold me to finish “${nextDue.name}”.`
    : nextDue ? `${doneCount} down, ${counted.length - doneCount} to go. Hold me for the next one.`
    : 'Tap me to see how far we’ve come.';

  return (
    <div>
      <InstallPrompt />

      {/* 1. The scene. The sun rises as today's habits get done; Cobble heals as days add up. */}
      <section className="scene mb-3" data-testid="home-hero">
        <Sunrise light={light} />
        <div className="scene-in">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold">{new Date(today + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
              <h1 className="font-display font-extrabold leading-[1.12] mt-0.5" data-testid="home-headline" style={{ fontSize: '1.65rem', letterSpacing: '-0.025em' }}>{headline}</h1>
              <p className="text-sm mt-1" style={{ overflowWrap: 'anywhere' }}>{greeting()}, {firstName}.{shownUp > 0 ? '' : ' One small thing gets it back up.'}</p>
            </div>
            <Ring pct={pct} size={72} />
          </div>
          <div className="cobble-stage">
            <Cobble3D stage={stage.id} gold={gold} mood={restDay ? 'asleep' : (finished || cheer) ? 'happy' : 'awake'}
              label={`${pal}: ${stage.name.toLowerCase()}, ${gold} of 10 cracks healed. Tap to open Me${nextDue && !restDay ? `, or hold to finish ${nextDue.name}` : ''}`}
              canHold={!!nextDue && !restDay} onHold={() => nextDue && toggleHabit(nextDue.id, today)} onTap={openMe} onShortHold={() => setNudge(true)}
              glow={light} burstKey={burst} compact={habits.length === 0 || showStarters} />
            <p className="cobble-say" key={say} data-testid="cobble-say" aria-live="polite">{say}</p>
          </div>
          {finished && !restDay && shareCard && (
            <button type="button" className="share-today" data-testid="share-today" onClick={() => shareCard('All done today')}>✦ Share today</button>
          )}
        </div>
      </section>
      <WelcomeBack profile={profile} firstName={firstName} routine={routine} today={today} workoutDays={gym.workouts.map(w => w.date)} />
      {showStarters && <Starters routine={routine} addHabit={addHabit} removeHabit={removeHabit} setTab={setTab} />}
      {firstToast && <FirstTickToast onClose={closeToast} />}
      {backupNow && (
        <BackupReminder profile={profile} backupNow={backupNow}
          hasData={routine.habits.length > 0 || gym.workouts.length > 0 || (notes || []).length > 0 || saved > 0} />
      )}

      {/* 2. Today: right under the scene, because ticking is what people come for. */}
      <section className="mb-3 p-4" style={glassCard(20)} data-testid="home-today">
        <div className="flex items-baseline justify-between mb-1">
          <h2 className="text-lg font-bold">Today</h2>
          <p className="text-xs" style={dimText}>{doneCount}/{counted.length} habits done today</p>
        </div>
        {restDay && <p className="text-xs mb-1" style={{ color: 'var(--accent)' }}>😌 Rest day: your streaks are safe.</p>}
        {!showStarters && routine.habits.length > 0 && !everTicked && (
          <p className="text-xs mb-1" style={dimText} data-testid="first-habit-hint">Nice. Tap the circle when you’ve done it and watch the ring move.</p>
        )}
        {habits.length === 0 && showStart ? (
          <p className="text-sm py-2" style={dimText}>Your habits show up here, ready to tick.</p>
        ) : habits.length === 0 ? (
          <button onClick={() => setTab('routine')} className="w-full text-sm py-3 my-1" style={{ border: '1.5px dashed var(--border)', color: 'var(--dim)', background: 'transparent', borderRadius: 12 }}>
            + Add your first habit
          </button>
        ) : (
          <ul className="mb-1">
            {habits.slice(0, MAX_HABITS).map(h => {
              const on = habitsToday.includes(h.id), skip = skipped.has(h.id);
              const look = lookFor(h.name, routine.habits.indexOf(h));
              return (
                // Black-and-gold card: dark by default, a soft gold wash when ticked, with a
                // gold icon tile and a gold check. One calm palette across every habit.
                <li key={h.id} className="habit-card" style={{ background: on ? 'rgba(230,179,74,.15)' : 'rgba(255,255,255,.05)', border: `1px solid ${on ? 'rgba(230,179,74,.5)' : 'var(--border)'}`, '--accent': 'var(--gold)', '--on-accent': '#14110a' }}>
                  <span className="habit-icon" aria-hidden="true" style={{ background: 'linear-gradient(135deg, var(--gold-light), var(--gold-deep))', color: '#14110a', opacity: skip && !on ? 0.5 : 1 }}><HabitIcon name={look.icon} size={22} /></span>
                  <button onClick={() => toggleHabit(h.id, today)} className="flex-1 min-w-0 text-left" style={{ background: 'transparent', color: 'var(--text)' }} tabIndex={-1} aria-hidden="true">
                    <span className="block text-sm font-bold leading-tight line-clamp-2 break-words">{h.name}</span>
                    {(skip || h.time) && <span className="block text-xs" style={{ color: 'var(--dim)' }}>{skip ? 'Skipped today' : fmtTime(h.time)}</span>}
                    <span className="week-dots">{Array.from({ length: 7 }, (_, i) => (routine.logs[addDays(today, i - 6)] || []).includes(h.id)).map((hit, i) => <i key={i} style={{ background: hit ? 'var(--gold)' : 'rgba(255,255,255,.14)' }} />)}</span>
                  </button>
                  <CheckCircle on={on} onClick={() => toggleHabit(h.id, today)} label={`Done today: ${h.name}`} size={30} />
                </li>
              );
            })}
          </ul>
        )}
        {habits.length > MAX_HABITS && (
          <button onClick={() => setTab('routine')} className="text-xs mb-2" style={{ color: 'var(--accent)', background: 'transparent' }}>
            + {habits.length - MAX_HABITS} more in Routine
          </button>
        )}
        {shows('plan') && weekPlan && hasPlan(weekPlan) && (() => {
          const day = planForDate(weekPlan, today);
          const n = weekPlan.targets.length;
          const bits = [day && day.items.length ? `${day.items.length} ${day.items.length === 1 ? 'exercise' : 'exercises'}` : '', n ? `${targetsDoneOn(weekPlan, today)}/${n} targets` : ''].filter(Boolean);
          return <LinkRow icon={ClipboardList} testid="home-plan" onClick={openPlan}
            title={`My plan · ${day && day.name ? day.name : 'Today'}`}
            detail={bits.length ? bits.join(' · ') : 'Tap to see today'} />;
        })()}
        {shows('gym') && <LinkRow icon={Dumbbell} testid="home-gym" onClick={() => setTab('gym')}
          title={plan && plan !== 'Rest' ? `${plan} day` : 'Gym'}
          detail={todaySets.length
            ? `${todaySets.length} logged today · last: ${todaySets[0].exercise} ${workoutLine(todaySets[0])}`
            : plan && plan !== 'Rest' ? 'Nothing logged yet. Tap to start.'
            : hasGymPlan ? 'Rest day on your plan. Light walk?'
            : 'No gym plan yet. Tap to log a workout.'} />}
        {shows('money') && <LinkRow icon={Wallet} testid="home-money" onClick={() => setTab('budget')}
          title={goalIsSet(goal) ? `${fmtMoney(saved)} saved` : 'Savings'}
          detail={target && goalIsSet(goal) ? `${savedPct}% of ${fmtMoney(target)} for ${goal.name || 'your goal'}` : 'Savings: no goal yet. Tap to set one.'} />}
      </section>

      {/* The two power stats: the streak (can reset) and days shown up (never goes down). */}
      {(streak.current > 0 || shownUp > 0) && (
        <section className="mb-3 p-4" style={glassCard(20)}>
          <p className="long-name text-sm" data-testid="crack-line"><strong>{gold} of 10 cracks are gold.</strong>{' '}
            <span style={dimText}>{crack ? `The next one heals in ${crack - shownUp} more ${crack - shownUp === 1 ? 'day' : 'days'}.` : `${pal} is whole.`}</span></p>
          {crack && <div className="mt-2" aria-hidden="true" style={{ height: 8, borderRadius: 999, background: 'var(--field)', overflow: 'hidden' }}>
            <div data-testid="crack-bar" style={{ width: `${((shownUp - since) / (crack - since)) * 100}%`, height: '100%', borderRadius: 999, background: 'var(--accent)', transition: 'width .4s ease' }} /></div>}
          <div className="grid grid-cols-2 gap-3 mt-3" data-testid="home-stats">
            {streak.current > 0 && <StreakFlame current={streak.current} best={streak.best} />}
            {shownUp > 0 && <ShownUpBadge count={shownUp} />}
            <p className="col-span-2 text-xs" style={dimText} data-testid="stats-explain">A day counts when you tick a habit or log a workout. Streaks reset after a miss. Days shown up never go down.</p>
          </div>
        </section>
      )}

      {showStart && !showStarters && <GetStarted steps={steps} setTab={setTab} />}
      {/* 3. Mood */}
      {shows('mood') && <section className="mb-3 p-3" style={glassCard(20)} data-testid="home-mood">
        <p className="text-xs font-medium mb-2 px-1" style={dimText}>
          {mood === undefined ? 'How are you feeling today?' : `Today you're feeling: ${MOOD_LABELS[mood]}`}
        </p>
        <div className="flex gap-1.5" role="group" aria-label="Today's mood">
          {MOOD_LABELS.map((m, i) => (
            <button key={m} onClick={() => setMood(today, i)} aria-pressed={mood === i} aria-label={m} className="flex-1 min-w-0 py-1.5"
              style={{ background: mood === i ? 'var(--accent-soft)' : 'transparent', border: `1.5px solid ${mood === i ? 'var(--accent)' : 'transparent'}`, borderRadius: 14, opacity: mood === undefined || mood === i ? 1 : 0.5 }}>
              <Face mood={i} />
            </button>
          ))}
        </div>
      </section>}


      {/* 4. Challenge, runs, week */}
      <ChallengeCard compact progress={challenge} onOpen={() => setTab('routine')} />
      <GoalRuns compact runs={runs} onOpen={() => setTab('routine')} />

      {shows('week') && <WeekRecap week={week} shareProgress={shareProgress} />}

      {/* 5. Pinned notes + thought */}
      {pinned.length > 0 && shows('pinned') && (
        <Panel title="📌 Pinned" right={
          <button onClick={() => setTab('notes')} className="text-xs tap" style={{ color: 'var(--accent)', background: 'transparent' }}>All notes</button>
        }>
          <ul className="space-y-1.5" data-testid="home-pinned">
            {pinned.map(n => (
              <li key={n.id}>
                <button onClick={() => setTab('notes')} className="w-full text-left text-sm px-3 py-2 flex gap-2" style={{ background: 'var(--field)', borderRadius: 12, borderLeft: `3px solid ${noteTagColor(n.tag)}` }}>
                  <Pin size={13} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                  <span style={{ color: 'var(--text)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {shows('quote') && <section className="mb-3 px-4 py-3" style={{ ...glassCard(20), background: 'transparent' }}>
        <p className="text-sm italic leading-relaxed">“{quote.text}”</p>
        <p className="text-xs mt-1" style={dimText}>{quote.author}</p>
      </section>}

      {editing ? (
        <section className="mb-3 p-4" style={glassCard(20)} data-testid="edit-home">
          <p className="text-sm font-semibold mb-1">Show on Home</p>
          <p className="text-xs mb-3" style={dimText}>Turn off what you don't use. Your greeting and habits always stay.</p>
          <div className="flex flex-wrap gap-2">
            {HOME_PARTS.map(([part, label]) => (
              <button key={part} type="button" onClick={() => togglePart(part)} aria-pressed={shows(part)}
                className="text-sm px-3 py-1.5"
                style={{ borderRadius: 999, border: `1px solid ${shows(part) ? 'var(--accent)' : 'var(--border)'}`, background: shows(part) ? 'var(--accent-soft)' : 'transparent', color: shows(part) ? 'var(--accent)' : 'var(--dim)' }}>
                {shows(part) ? '✓ ' : ''}{label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setEditing(false)} className="mt-3 text-sm font-semibold px-4 py-2"
            style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 12 }}>Done</button>
        </section>
      ) : (
        <div className="text-center mb-2">
          <button type="button" onClick={() => setEditing(true)} className="text-xs px-3 py-2" style={{ color: 'var(--dim)', background: 'transparent' }}>
            ✏️ Edit Home
          </button>
        </div>
      )}
    </div>
  );
}
