// The Routine tab. "Habits & reminders" is one list: every habit can have an
// optional time, and a habit with a time is also a reminder (the bell at the
// top sends a nudge at that time, and "Add to calendar" exports them).
// Every value and handler arrives as a prop from LifeTracker.jsx.
import { BtnPrimary, Panel, StreakBadge, UndoBar, dimText, inputStyle } from '../components/ui.jsx';
import { getAnimate, slideIn, slideOut, usePopWhenOn } from '../lib/motion.js';
import { downloadICS } from '../lib/ics.js';
import { CATEGORIES, MOOD_LABELS } from '../lib/constants.js';
import { useDark } from '../lib/mode.js';
import { lookFor, mixHex } from '../lib/life.js';
import { Face, HabitIcon } from '../components/art.jsx';
import TabHero from '../components/TabHero.jsx';
import { Bell, Check, Download, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { habitStreak, isWeekly, weeklyProgress, weeklyStatusLabel } from '../lib/progress.js';
import ChallengeCard from '../components/ChallengeCard.jsx';
import GoalRuns from '../components/GoalRuns.jsx';
import HistorySheet from '../components/HistorySheet.jsx';

// "18:30" -> "6:30 PM" (the phone's own clock style).
function fmtTime(hhmm) {
  const [h, m] = (hhmm || '').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// Reminder time chip. Shows "6:30 PM" (or "Time" when empty) as plain text,
// with the phone's own time picker laid invisibly on top — tapping the chip
// opens the native wheel/clock on iPhone and Android. Empty = no reminder.
function TimeField({ value, onChange, label }) {
  return (
    <label className="relative flex items-center gap-1 px-2.5 py-1.5 flex-shrink-0 text-xs font-medium"
      style={{ background: value ? 'var(--accent-soft)' : 'var(--panel)', border: `1px solid ${value ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 999, color: value ? 'var(--accent)' : 'var(--dim)' }}>
      <Bell size={12} />
      <span className="whitespace-nowrap">{value ? fmtTime(value) : 'Time'}</span>
      <input type="time" value={value || ''} onChange={e => onChange(e.target.value)} aria-label={label}
        onClick={e => { try { e.currentTarget.showPicker && e.currentTarget.showPicker(); } catch { /* older browsers open it on tap anyway */ } }}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
    </label>
  );
}

// "How often?" on an existing habit: a small chip that opens the phone's own
// picker. "Daily" or "4× a week".
function OftenField({ value, onChange, label }) {
  return (
    <label className="relative flex items-center px-2 py-1.5 flex-shrink-0 text-xs font-medium"
      style={{ minHeight: 30, background: value ? 'var(--accent-soft)' : 'var(--panel)', border: `1px solid ${value ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 999, color: value ? 'var(--accent)' : 'var(--dim)' }}>
      <span className="whitespace-nowrap">{value ? <>{value}×<span className="hidden min-[400px]:inline"> a week</span><span className="min-[400px]:hidden">/wk</span> ▾</> : 'Daily ▾'}</span>
      <select value={value || 0} onChange={e => onChange(Number(e.target.value))} aria-label={label}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}>
        <option value={0}>Every day</option>
        {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} {n === 1 ? 'time' : 'times'} a week</option>)}
      </select>
    </label>
  );
}

// The weekly line under a weekly habit: one dot per needed day (filled = done),
// "2 of 4 this week", and a status word with an icon, so it never relies on
// colour alone. Missed is grey and gentle: "Fresh start Monday".
const STATUS_LOOK = {
  'done': { icon: '✓', color: 'var(--good)', solid: true },
  'on-track': { icon: '○', color: 'var(--good)', solid: false },
  'needs-today': { icon: '!', color: 'var(--warn)', solid: false },
  'missed': { icon: '↻', color: 'var(--dim)', solid: false },
};
function WeeklyLine({ p, name }) {
  const look = STATUS_LOOK[p.status];
  const dots = Math.max(p.target, p.done);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 w-full pl-0 min-[360px]:pl-8 pb-1.5 text-xs" data-testid="weekly-line" data-status={p.status}>
      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: dots }, (_, i) => (
          <span key={i} style={{ width: 8, height: 8, borderRadius: 999, background: i < p.done ? 'var(--accent)' : 'transparent', border: `1.5px solid ${i < p.done ? 'var(--accent)' : 'var(--dim)'}` }} />
        ))}
      </span>
      <span style={{ color: 'var(--text)' }} aria-label={`${name}: ${p.done} of ${p.target} this week`}>{p.done} of {p.target} this week</span>
      <span className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 font-medium whitespace-nowrap" data-testid="weekly-status"
        style={{ borderRadius: 999, color: look.solid ? 'var(--on-accent)' : look.color, background: look.solid ? look.color : 'transparent', border: `1px solid ${look.color}` }}>
        <span aria-hidden="true">{look.icon}</span>{weeklyStatusLabel(p)}
      </span>
    </div>
  );
}

// A habit's row wears its colour: a pastel by day, a deep shade by night.
const rowColours = (color, done, dark) => (dark
  ? { background: mixHex(color, done ? 36 : 20, '#1c1642'), '--border': mixHex(color, 50, '#1c1642'), '--dim': '#e2e3f6', '--accent': '#eee6ff' }
  : { background: mixHex(color, done ? 42 : 24), '--border': mixHex(color, 60), '--dim': '#3d4560' });

// The round tick of a habit: the same coloured ball as on Home.
function HabitBall({ on, look }) {
  const ball = useRef(null);
  usePopWhenOn(ball, on);
  return (
    <span ref={ball} aria-hidden="true" className={`ball${on ? ' full' : ''}${on && !getAnimate() ? ' tick-pop' : ''}`} style={{ width: 46, height: 46, background: on ? look.color : 'var(--panel)', borderColor: look.color }}>
      {on ? <Check size={22} strokeWidth={3.2} /> : <HabitIcon name={look.icon} size={21} />}
    </span>
  );
}

export default function RoutineTab({ shownUp, runs, startRun, addToRun, endRun, challenge, skipHabit, toggleRestDay, startChallenge, endChallenge, deleteHabit, restoreHabit, habitsToday, handleAddHabit, last7Days, newHabitCategory, newHabitName, newHabitTime, routine, newHabitTarget, setNewHabitTarget, renameHabit, setHabitTarget, setHabitTime, setMood, setNewHabitCategory, setNewHabitName, setNewHabitTime, today, toggleHabit }) {
  // After a delete, offer Undo for a few seconds (the habit and its history).
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);
  useEffect(() => () => clearTimeout(undoTimer.current), []);
  // The row slides away first, then the habit is really deleted (Undo slides it back).
  const [restored, setRestored] = useState(null);
  const removeHabit = async id => {
    await slideOut(document.querySelector(`[data-habit-id="${id}"]`));
    const snap = deleteHabit(id);
    if (!snap) return;
    setUndo(snap);
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 6000);
  };
  useEffect(() => {
    if (!restored) return;
    slideIn(document.querySelector(`[data-habit-id="${restored}"]`));
    setRestored(null);
  }, [restored, routine.habits]);
  // History sheet (30/90-day calendar) for one habit, by id.
  const [historyId, setHistoryId] = useState(null);
  const historyHabit = historyId ? routine.habits.find(h => h.id === historyId) : null;
  const timed = routine.habits.filter(h => h.time);
  const restToday = (routine.restDays || []).includes(today);
  const skippedToday = (routine.skips || {})[today] || [];
  const dark = useDark();
  const doneNow = routine.habits.filter(h => habitsToday.includes(h.id)).length;
  return (
    <div className="tab-page">
    <TabHero tab="routine" shownUp={shownUp} happy={doneNow > 0}
      title={restToday ? 'Rest day.' : !routine.habits.length ? 'Build your day.' : doneNow === routine.habits.length ? 'All done!' : doneNow ? `${doneNow} done today!` : 'Your day, your way.'}
      sub={restToday ? 'Every streak is safe.' : routine.habits.length ? 'Tap a circle when it’s done.' : 'Add one easy habit below.'}>
      {routine.habits.length > 0 && <div className="beads" aria-hidden="true">{routine.habits.slice(0, 12).map((h, i) => { const on = habitsToday.includes(h.id); return <i key={h.id} data-on={on || undefined} style={{ background: on ? lookFor(h.name, i).color : 'transparent' }}>{on && <Check size={14} strokeWidth={3.5} />}</i>; })}</div>}
    </TabHero>
    <div className="md:grid md:grid-cols-2 md:gap-3 md:items-start">
      <div>
        {/* Today's habits come first: ticking them is the thing you do every
            day. Challenges and goal runs sit just below. */}
        <Panel
          title="Habits & reminders"
          right={timed.length > 0 && (
            <button onClick={() => downloadICS(routine.schedule).catch(() => window.alert('Could not share the calendar file. Please try again.'))} className="flex items-center gap-1 text-xs px-2 py-1 whitespace-nowrap flex-shrink-0"
              style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}>
              <Download size={12} /> Add to calendar
            </button>
          )}
          hint="Busy? Skip keeps your streak. For reminders, set a time, then tap the bell icon at the top right."
        >
          <button onClick={() => toggleRestDay(today)} aria-pressed={restToday}
            className="w-full text-sm px-3 py-2 mb-3 text-left"
            style={{ background: restToday ? 'var(--accent-soft)' : 'transparent', border: `1px ${restToday ? 'solid' : 'dashed'} ${restToday ? 'var(--accent)' : 'var(--border)'}`, color: restToday ? 'var(--accent)' : 'var(--dim)' }}>
            {restToday ? '😴 Rest day today. Every streak is safe. Tap to undo' : '😴 Need a break? Take a rest day (keeps every streak)'}
          </button>
          {routine.habits.length === 0 ? (
            <p className="text-sm mb-3" style={dimText}>No habits yet. Add one below.</p>
          ) : (
            <div className="mb-3">
              {CATEGORIES.map(cat => {
                const inCat = routine.habits
                  .filter(h => (h.category || 'personal') === cat.id)
                  .sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0);
                if (!inCat.length) return null;
                return (
                  <div key={cat.id} className="mb-3">
                    <div className="text-xs font-medium mb-1.5" style={{ color: 'var(--accent)' }}>{cat.icon} {cat.label}</div>
                    <div className="space-y-1.5">
                      {inCat.map(h => {
                        const done = habitsToday.includes(h.id);
                        const look = lookFor(h.name, routine.habits.indexOf(h));   // same colour as on Home
                        const weekly = isWeekly(h);
                        const wp = weekly ? weeklyProgress(h, routine, today) : null;
                        // Weekly habits count their streak in weeks (`weeks`), daily ones in days.
                        const { current: streakNow, best, unit } = habitStreak(h, routine, today);
                        const weeks = weekly ? streakNow : 0;
                        const streak = weekly ? weeks : streakNow;
                        const skipped = skippedToday.includes(h.id);
                        return (
                          // Every row has the same shape on a phone: tick + name (up to 2 lines)
                          // on top, then streak on the left and Skip / Time / Delete on the right.
                          // Wider screens fit it all on one line.
                          <div key={h.id} data-testid="habit-row" data-habit-id={h.id} className={`flex flex-wrap ${weekly ? "" : "md:flex-nowrap "}items-center gap-x-2 px-2.5 py-1`} style={{ ...rowColours(look.color, done, dark), borderRadius: 20 }}>
                            <div className="flex items-center gap-2 basis-full md:basis-auto md:flex-1 min-w-0">
                            <button onClick={() => toggleHabit(h.id, today)} className="flex items-center gap-2.5 flex-1 min-w-0 text-left" style={{ minHeight: 44 }} aria-pressed={done}>
                              <HabitBall on={done} look={look} />
                              <span className="min-w-0 flex-1 py-1">
                                <span data-testid="habit-name" className="text-base font-bold leading-snug line-clamp-2 break-words" style={{ color: 'var(--text)' }}>{h.name}</span>
                                <span className={streak > 0 || best >= 2 ? 'block' : 'hidden'}><StreakBadge streak={streak} best={best} unit={unit} /></span>
                              </span>
                            </button>
<button onClick={() => removeHabit(h.id)} className="flex-shrink-0 inline-flex items-center justify-center" style={{ ...dimText, background: 'transparent', minWidth: 44, minHeight: 44, margin: '-7px -8px -7px 0' }} aria-label={`Delete ${h.name}`}>
                                <Trash2 size={16} />
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-end gap-x-1.5 min-[360px]:gap-x-2 gap-y-1 w-full md:w-auto pl-0 pb-1 md:pb-0" data-testid="habit-controls">
                              {!done && !restToday && (
                                <button onClick={() => skipHabit(h.id, today)} aria-pressed={skipped} aria-label={`${skipped ? 'Undo skip' : 'Skip today'}: ${h.name}`}
                                  className="text-[12px] px-2.5 flex-shrink-0"
                                  style={{ minHeight: 30, background: skipped ? 'var(--accent-soft)' : 'var(--panel)', color: skipped ? 'var(--accent)' : 'var(--dim)', border: '1px solid var(--border)', borderRadius: 999 }}>
                                  {skipped ? 'Skipped' : 'Skip'}
                                </button>
                              )}
                              <OftenField value={h.weeklyTarget} onChange={n => setHabitTarget(h.id, n)} label={`How often: ${h.name}`} />
                              <TimeField value={h.time} onChange={v => setHabitTime(h.id, v)} label={`Reminder time for ${h.name}`} />
                              <button onClick={() => setHistoryId(h.id)} className="flex-shrink-0 inline-flex items-center justify-center" style={{ ...dimText, background: 'transparent', minWidth: 44, minHeight: 44, margin: '-7px -4px' }} aria-label={`Past days: ${h.name}`}>
                                <span className="text-[12px] whitespace-nowrap underline" style={{ textUnderlineOffset: 3 }}>Past days</span>
                              </button>

                            </div>
                            {wp && <WeeklyLine p={wp} name={h.name} />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex gap-1 mb-2 flex-wrap">
            {CATEGORIES.map(cat => (
              <button key={cat.id} onClick={() => setNewHabitCategory(cat.id)}
                className="text-xs px-2.5 py-1"
                style={{
                  border: `1px solid ${newHabitCategory === cat.id ? 'var(--accent)' : 'var(--border)'}`,
                  background: newHabitCategory === cat.id ? 'var(--accent-soft)' : 'transparent',
                  color: newHabitCategory === cat.id ? 'var(--accent)' : 'var(--dim)',
                }}>{cat.icon} {cat.label}</button>
            ))}
          </div>
          <div className="flex gap-2 items-center">
            <input
              className="flex-1 min-w-0 text-sm px-3 py-2.5 focus:outline-none"
              style={inputStyle}
              value={newHabitName}
              onChange={e => setNewHabitName(e.target.value)}
              placeholder="New habit"
              onKeyDown={e => { if (e.key === 'Enter') handleAddHabit(); }}
            />
            <TimeField value={newHabitTime} onChange={setNewHabitTime} label="Reminder time (optional)" />
            <BtnPrimary aria-label="Add habit" onClick={handleAddHabit} style={{ padding: '10px 12px' }}><Plus size={16} /></BtnPrimary>
          </div>
          {/* How often? Every day (default) or some days a week, 1–6. */}
          <div className="flex items-center gap-2 mt-2 flex-wrap text-xs" role="group" aria-label="How often?">
            <span style={dimText}>How often?</span>
            {[['Every day', 0], ['Some days a week', newHabitTarget || 3]].map(([label, v]) => {
              const on = label === 'Every day' ? !newHabitTarget : !!newHabitTarget;
              return (
                <button key={label} onClick={() => setNewHabitTarget(v)} aria-pressed={on} className="px-2.5"
                  style={{ minHeight: 32, borderRadius: 999, border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent-soft)' : 'transparent', color: on ? 'var(--accent)' : 'var(--dim)' }}>
                  {label}
                </button>
              );
            })}
            {!!newHabitTarget && (
              <span className="inline-flex items-center gap-1" data-testid="target-stepper">
                <button onClick={() => setNewHabitTarget(Math.max(1, newHabitTarget - 1))} aria-label="Fewer times a week" disabled={newHabitTarget <= 1}
                  style={{ minWidth: 32, minHeight: 32, borderRadius: 999, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', opacity: newHabitTarget <= 1 ? 0.4 : 1 }}>−</button>
                <span className="font-medium" style={{ color: 'var(--text)', minWidth: '6.5rem', textAlign: 'center' }} aria-live="polite">{newHabitTarget} {newHabitTarget === 1 ? 'time' : 'times'} a week</span>
                <button onClick={() => setNewHabitTarget(Math.min(6, newHabitTarget + 1))} aria-label="More times a week" disabled={newHabitTarget >= 6}
                  style={{ minWidth: 32, minHeight: 32, borderRadius: 999, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', opacity: newHabitTarget >= 6 ? 0.4 : 1 }}>+</button>
              </span>
            )}
          </div>
        </Panel>
        <ChallengeCard progress={challenge} startChallenge={startChallenge} endChallenge={endChallenge} />
        <GoalRuns runs={runs} startRun={startRun} addToRun={addToRun} endRun={endRun} />
      </div>

      <div>
        <Panel title="Today's vibe">
          <div className="flex gap-1.5">
            {MOOD_LABELS.map((m, i) => {
              const on = routine.moodLog[today] === i;
              return (
                <button key={i} onClick={() => setMood(today, i)} aria-pressed={on}
                  className="flex-1 py-2 text-center"
                  style={{ background: on ? 'var(--accent-soft)' : 'var(--field)', border: `1.5px solid ${on ? 'var(--accent)' : 'transparent'}` }}>
                  <Face mood={i} />
                  <div className="text-[12px] mt-1" style={dimText}>{m}</div>
                </button>
              );
            })}
          </div>
        </Panel>

        <Panel title="Last 7 days">
          {routine.habits.length === 0 ? (
            <p className="text-sm" style={dimText}>Your week shows up here once you add habits.</p>
          ) : (
            <div className="overflow-x-auto" style={{ overscrollBehaviorX: 'contain' }}>
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <td></td>
                    {last7Days.map(d => (
                      <td key={d} className="text-center pb-1" style={dimText}>
                        {new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'narrow' })}
                      </td>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {routine.habits.map((h, i) => (
                    <tr key={h.id}>
                      <td className="pr-2 py-1 truncate" style={{ maxWidth: '6rem', ...dimText }}>{h.name}</td>
                      {last7Days.map(d => {
                        const on = (routine.logs[d] || []).includes(h.id);
                        return (
                          <td key={d} className="text-center py-1">
                            <span className="inline-block w-5 h-5" style={{ background: on ? lookFor(h.name, i).color : 'var(--field)', border: on ? 'none' : '1px solid var(--border)', borderRadius: 999 }} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
      {historyHabit && <HistorySheet habit={historyHabit} routine={routine} today={today} renameHabit={renameHabit} onClose={() => setHistoryId(null)} />}
      {undo && (
        <UndoBar label={`“${undo.habit.name}” deleted`} testid="habit-undo"
          onUndo={() => { restoreHabit(undo); setRestored(undo.habit.id); setUndo(null); clearTimeout(undoTimer.current); }} />
      )}
    </div>
    </div>
  );
}
