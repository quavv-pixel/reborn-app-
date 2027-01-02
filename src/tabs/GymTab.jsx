// The Gym tab, kept simple: four cards.
//   1. Today      — what day it is in your split, this week at a glance, today's sets
//   2. Log a set  — tap a muscle, tap an exercise, enter weight × reps, done
//   3. Gym book   — every exercise, illustrated
//   4. Progress   — the last 8 weeks, your bests and recent records (the full
//                   charts live on the Gym Progress page)
// Pure view: every value and handler arrives as a prop from LifeTracker.jsx.
import { useState } from 'react';
import { ICON_BTN, Panel, dimText, inputStyle } from '../components/ui.jsx';
import { EXERCISES_BY_MUSCLE, MUSCLE_GROUPS, RADIUS_SM, getExercisesForType, isTimedCardio, workoutLine } from '../lib/constants.js';
import { fmtDate, todayStr } from '../lib/utils.js';
import { nextTarget } from '../lib/progress.js';
import { overview, recordTimeline, weeklySeries } from '../lib/gymStats.js';
import { muscleWork, strengthLine } from '../lib/life.js';
import { BodyMap, LineChart } from '../components/art.jsx';
import TabHero from '../components/TabHero.jsx';
import { Trash2 } from 'lucide-react';
import RestTimer, { REST_CHOICES, fmtClock } from '../components/RestTimer.jsx';
import GymBook, { ExerciseFigure, useGymBook } from '../components/GymBook.jsx';
import { findInBook } from '../lib/gymBook.js';
import { hasPlan, planForDate } from '../lib/plan.js';
import { pageUrl } from '../platform.js';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const setLine = workoutLine;

// The last 7 days, newest first, as YYYY-MM-DD.
function recentDays(today) {
  const base = new Date(today + 'T12:00:00');
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base); d.setDate(base.getDate() - i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
}
function dayName(d, today) {
  const days = recentDays(today);
  if (d === days[0]) return 'Today';
  if (d === days[1]) return 'Yesterday';
  return fmtDate(d);
}

function Chip({ on, onClick, children, label, strong }) {
  return (
    <button onClick={onClick} aria-pressed={on} aria-label={label} className="text-xs px-3 py-1.5 whitespace-nowrap flex-shrink-0"
      style={{
        borderRadius: 999,
        border: `1px solid ${on ? 'var(--accent)' : 'transparent'}`,
        background: on ? (strong ? 'var(--accent)' : 'var(--accent-soft)') : 'var(--field)',
        color: on ? (strong ? 'var(--on-accent)' : 'var(--accent)') : 'var(--text)',
      }}>{children}</button>
  );
}

function Stat({ value, label, color }) {
  return (
    <div className="flex-1 flex flex-col justify-center text-center px-1 py-1.5" style={{ background: color, color: '#1d2233', borderRadius: 16 }}>
      <div className="text-xl font-bold leading-tight">{value}</div>
      <div className="text-[12px] font-semibold leading-tight">{label}</div>
    </div>
  );
}

export default function GymTab({ shownUp, toggleFavorite, logFromBook, repeatLastWorkout, lastDay, deleteWorkout, gDate, gExercise, gMuscle, gReps, gSets, gWeight, gMinutes, setGMinutes, gMiles, setGMiles, gym, handleAddWorkout, restSeconds, pickRestLength, rest, adjustRest, stopRest, handleExerciseChange, personalBests, selectMuscle, setGDate, setGReps, setGSets, setGWeight, todayIdx, updateSplitDay, workoutsByDate, weekPlan, openPlan, logFromPlan }) {
  const { catalog } = useGymBook();
  const [editWeek, setEditWeek] = useState(false);
  const [showAllRecords, setShowAllRecords] = useState(false);
  const [restMenu, setRestMenu] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [pickDay, setPickDay] = useState(false);
  const today = todayStr();
  const pastSets = gDate !== today ? gym.workouts.filter(w => w.date === gDate) : [];
  const guide = findInBook(catalog, gExercise);
  const plan = gym.split[todayIdx] ? gym.split[todayIdx].type : '';
  const noPlan = !(gym.split || []).some(s => s && s.type && s.type !== 'Rest');
  const stats = overview(gym.workouts, today);
  const weeks = weeklySeries(gym.workouts, today, 8);
  const maxWeek = Math.max(1, ...weeks.map(w => w.sessions));
  const records = recordTimeline(gym.workouts);
  const todaySets = gym.workouts.filter(w => w.date === today);
  const work = muscleWork(gym.workouts, today);
  const strength = gExercise ? strengthLine(gym.workouts, gExercise).slice(-12).map(p => ({ value: p.weight, label: fmtDate(p.date) })) : [];

  // Exercises to tap: the picked muscle's list, or today's plan plus your ⭐ saved ones.
  const favorites = gym.favorites || [];
  const choices = gMuscle && EXERCISES_BY_MUSCLE[gMuscle]
    ? EXERCISES_BY_MUSCLE[gMuscle]
    : [...new Set([...getExercisesForType(plan), ...favorites])];
  const target = gExercise && nextTarget(gym.workouts, gExercise);
  // Cardio done for time asks for minutes (+ miles), not weight × reps × sets.
  const timed = gExercise ? isTimedCardio(gExercise, gMuscle || (guide && guide.group)) : gMuscle === 'Cardio';
  const openBook = () => {
    const el = document.getElementById('gym-book');
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const restDay = !noPlan && (!plan || plan === 'Rest');
  return (
    <div className="tab-page">
    <TabHero tab="gym" shownUp={shownUp} happy={todaySets.length > 0}
      title={todaySets.length ? 'Strong work!' : restDay ? 'Rest up.' : 'Let’s lift!'}
      sub={todaySets.length ? `${todaySets.length} ${todaySets.length === 1 ? 'exercise' : 'exercises'} logged today.` : restDay ? 'Muscles grow while you rest.' : 'Log a set and light up your muscles.'} />
    <div className="md:grid md:grid-cols-2 md:gap-3 md:items-start">
      <div>
        {/* 1. Today */}
        <Panel title={(gym.split || []).some(s => s && s.type && s.type !== 'Rest')
          ? `${DAY_NAMES[new Date().getDay()]} · ${plan || 'Rest'}${/day$/i.test(plan) ? '' : ' day'}`
          : `${DAY_NAMES[new Date().getDay()]} · No plan yet`}
          right={<button className="text-xs tap" style={{ color: 'var(--accent)' }} onClick={() => setEditWeek(v => !v)}>{editWeek ? 'Done' : 'Set my gym days'}</button>}>
          {editWeek && (
            <>
            <p className="text-xs mb-2" style={dimText}>Type what each day is, like Push, Pull, Legs or Rest.</p>
            <div className="grid grid-cols-7 gap-1 mb-3" data-testid="week-editor">
              {gym.split.map((s, i) => (
                <label key={s.day} className="flex flex-col items-center gap-1 p-1"
                  style={{ border: `1px solid ${i === todayIdx ? 'var(--accent)' : 'var(--border)'}`, borderRadius: RADIUS_SM }}>
                  <span className="text-[12px] uppercase" style={{ color: i === todayIdx ? 'var(--accent)' : 'var(--dim)' }}>{s.day}</span>
                  <input className="w-full bg-transparent text-[12px] text-center focus:outline-none" value={noPlan && s.type === 'Rest' ? '' : s.type} placeholder={noPlan ? '+' : ''}
                    onChange={e => updateSplitDay(i, e.target.value)} aria-label={`${s.day} workout`} />
                </label>
              ))}
            </div>
            </>
          )}
          <div className="flex gap-3 mb-3">
          <div><BodyMap work={work} /></div>
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <Stat value={stats.thisWeek} label="workouts this week" color="#8fd3f2" />
            <Stat value={stats.weekStreak ? `🔥 ${stats.weekStreak}` : 0} label="weeks in a row with a workout" color="#ffb98a" />
            <Stat value={records.length} label="personal bests" color="#c9b6fc" />
          </div>
          </div>
          <p className="text-xs mb-3" style={dimText}>{Object.keys(work).length ? 'The muscles you worked in the last 7 days. A stronger colour means more sets.' : 'Log a lift and the muscles you worked light up.'}</p>
          {todaySets.length ? (
            <div className="space-y-1" data-testid="today-sets">
              {todaySets.map(w => (
                <div key={w.id} className="flex items-center justify-between text-sm px-3 py-1.5" style={{ background: 'var(--field)', borderRadius: RADIUS_SM }}>
                  <span className="long-name">{w.exercise} <span style={dimText}>{setLine(w)}</span></span>
                  <button onClick={() => deleteWorkout(w.id)} style={{ ...dimText, ...ICON_BTN }} aria-label={`Delete ${w.exercise}`}><Trash2 size={16} /></button>
                </div>
              ))}
            </div>
          ) : lastDay ? (
            <button onClick={repeatLastWorkout} className="w-full text-sm py-2.5"
              style={{ border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: RADIUS_SM }}
              title={`Logs the ${lastDay.sets.length} sets from ${fmtDate(lastDay.date)} again, for today`}>
              ↻ Repeat last workout ({fmtDate(lastDay.date)}, {lastDay.sets.length} {lastDay.sets.length === 1 ? 'set' : 'sets'})
            </button>
          ) : (
            <p className="text-sm" style={dimText}>Nothing logged yet today. Log your first set below.</p>
          )}
          {weekPlan && hasPlan(weekPlan) ? (() => {
            const day = planForDate(weekPlan, today);
            return (
              <div className="mt-3 pt-3" style={{ borderTop: '1px solid var(--border)' }} data-testid="gym-plan">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide" style={dimText}>My plan{day && day.name ? ` · ${day.name}` : ''}</span>
                  <button className="text-xs tap" style={{ color: 'var(--accent)' }} onClick={openPlan}>Open plan</button>
                </div>
                {day && day.items.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {day.items.map(it => (
                      <Chip key={it.id} onClick={() => logFromPlan(it)} label={`Log ${it.name}`}>
                        {it.name}{it.detail ? <span style={dimText}> {it.detail}</span> : null}
                      </Chip>
                    ))}
                  </div>
                ) : <p className="text-sm" style={dimText}>Nothing on your plan today.</p>}
              </div>
            );
          })() : openPlan ? (
            <button className="text-xs mt-3 tap" style={{ color: 'var(--accent)' }} onClick={openPlan} data-testid="gym-plan-add">+ Paste a full plan (workouts, meals, groceries)</button>
          ) : null}
        </Panel>

        {/* 2. Log a set */}
        <div id="log-a-set" />
        <Panel title="Log a set" right={
          <button onClick={() => setPickDay(v => !v)} aria-expanded={pickDay} aria-label={`Log for: ${dayName(gDate, today)}. Change day`}
            className="text-xs px-2.5 py-1"
            style={{ color: gDate !== today ? 'var(--accent)' : 'var(--dim)', border: `1px solid ${gDate !== today ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 999 }}>
            {dayName(gDate, today)} ▾
          </button>
        }>
          {/* Day picker: our own buttons, not the phone's date wheel (which could
              leave the iPhone app stuck behind a dimmed screen). */}
          {pickDay && (
            <div className="mb-3" data-testid="day-picker">
              <p className="text-xs mb-1.5" style={dimText}>Forgot to log something? Pick the day it was.</p>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1" role="group" aria-label="Log for day">
                {recentDays(today).map(d => (
                  <Chip key={d} on={gDate === d} onClick={() => { setGDate(d); setPickDay(false); }}>{dayName(d, today)}</Chip>
                ))}
              </div>
            </div>
          )}
          {gDate !== today && (
            <div className="flex items-center justify-between gap-2 mb-3 px-3 py-2 text-xs" data-testid="past-day-banner"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: RADIUS_SM }}>
              <span>Logging for <strong>{dayName(gDate, today)}</strong>{dayName(gDate, today) === 'Yesterday' ? ` (${fmtDate(gDate)})` : ''}{pastSets.length ? ` · ${pastSets.length} logged` : ''}</span>
              <button onClick={() => setGDate(today)} className="underline whitespace-nowrap">Back to today</button>
            </div>
          )}
          {gDate !== today && pastSets.length > 0 && (
            <div className="space-y-1 mb-3" data-testid="past-day-sets">
              {pastSets.map(w => (
                <div key={w.id} className="flex items-center justify-between text-sm px-3 py-1.5" style={{ background: 'var(--field)', borderRadius: RADIUS_SM }}>
                  <span className="long-name">{w.exercise} <span style={dimText}>{workoutLine(w)}</span></span>
                  <button onClick={() => deleteWorkout(w.id)} aria-label={`Delete ${w.exercise} from ${dayName(gDate, today)}`} className="p-1" style={dimText}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          )}
          {/* One swipeable row of muscles, one of exercises: little screen space. */}
          <div className="flex gap-1.5 mb-2 overflow-x-auto no-scrollbar -mx-1 px-1" role="group" aria-label="Muscle groups">
            {MUSCLE_GROUPS.map(mg => <Chip key={mg} on={gMuscle === mg} onClick={() => selectMuscle(mg)}>{mg}</Chip>)}
          </div>
          <div className="flex gap-1.5 mb-2 overflow-x-auto no-scrollbar -mx-1 px-1" data-testid="exercise-chips">
            {choices.map(name => <Chip key={name} strong on={gExercise === name} onClick={() => handleExerciseChange(name)}>{favorites.includes(name) ? '⭐ ' : ''}{name}</Chip>)}
            <button onClick={openBook} className="text-xs px-3 py-1.5 whitespace-nowrap flex-shrink-0" style={{ color: 'var(--accent)' }}>📖 More</button>
          </div>

          {gExercise ? (
            <div className="flex items-center gap-2 mb-2" data-testid={guide ? 'log-guide' : undefined}>
              {guide && <ExerciseFigure slug={guide.slug} size={40} animate label={`How to do ${guide.name}`} />}
              <div className="min-w-0 text-xs leading-snug">
                <span className="long-name text-sm font-semibold" data-testid="picked-exercise">{gExercise}</span>
                {target && (
                  <span className="block" style={{ color: 'var(--accent)' }} data-testid="beat-last-time">
                    {target.suggestion.minutes ? (
                      <>Last time: {workoutLine(target.last)}. Beat it: try {target.suggestion.minutes} min 🔥</>
                    ) : (
                      <>Last time: {target.last.weight ? `${target.last.weight} lb × ${target.last.reps || '–'}` : `${target.last.reps || '–'} reps`}.
                      {' '}Beat it: try {target.suggestion.weight ? `${target.suggestion.weight} lb × ${target.suggestion.reps}` : `${target.suggestion.reps} reps`} 💪</>
                    )}
                  </span>
                )}
              </div>
            </div>
          ) : null}
          {strength.length > 1 && <div className="mb-3" data-testid="strength-chart" style={{ '--tint': '#ff7a59' }}><LineChart points={strength} format={v => `${v} lb`} label={gExercise} /></div>}

          <div className="flex gap-2 items-end">
            {(timed
              ? [['minutes', gMinutes, setGMinutes, 'e.g. 30'], ['miles', gMiles, setGMiles, 'optional']]
              : [['lb', gWeight, setGWeight, ''], ['reps', gReps, setGReps, ''], ['sets', gSets, setGSets, '']]
            ).map(([label, value, set, ph]) => (
              <label key={label} className="flex-1 min-w-0">
                <span className="text-[12px] block mb-0.5" style={dimText}>{label}</span>
                <input type="number" inputMode="decimal" className="w-full text-base px-2 py-2 text-center focus:outline-none" style={{ ...inputStyle, borderRadius: RADIUS_SM }}
                  value={value} onChange={e => set(e.target.value)} placeholder={ph} />
              </label>
            ))}
            <button onClick={handleAddWorkout} aria-label={timed ? 'Add cardio' : 'Add lift'}
              aria-disabled={gExercise && (!timed || parseFloat(gMinutes) > 0) ? undefined : true} className="text-sm font-semibold px-4 py-2 flex-shrink-0"
              style={{ background: 'var(--accent)', color: 'var(--on-accent)', border: '1px solid var(--accent)', borderRadius: RADIUS_SM, opacity: gExercise && (!timed || parseFloat(gMinutes) > 0) ? 1 : 0.5 }}>Add</button>
          </div>
          {!gExercise && <p className="text-xs mt-2" style={dimText} data-testid="add-hint">Pick a muscle and an exercise first.</p>}
          {rest && (
            <RestTimer inline key={rest.end - rest.length * 1000} end={rest.end} length={rest.length}
              onAdjust={adjustRest} onStop={stopRest} onPickLength={pickRestLength} />
          )}
          {pickRestLength && !timed && !rest && (
            <div className="mt-2 text-xs flex items-center gap-1.5 flex-wrap" data-testid="rest-setting">
              <button type="button" onClick={() => setRestMenu(m => !m)} aria-expanded={restMenu} style={dimText} className="py-1">
                ⏱ Rest timer: <span style={{ color: 'var(--text)' }}>{restSeconds ? fmtClock(restSeconds) : 'Off'}</span> ▾
              </button>
              {restMenu && [...REST_CHOICES, 0].map(sec => (
                <button key={sec} type="button" onClick={() => { pickRestLength(sec); setRestMenu(false); }}
                  aria-pressed={sec === restSeconds} className="px-2.5 py-1"
                  style={{ borderRadius: 999, border: `1px solid ${sec === restSeconds ? 'var(--accent)' : 'var(--border)'}`, color: sec === restSeconds ? 'var(--accent)' : 'var(--text)' }}>
                  {sec ? fmtClock(sec) : 'Off'}
                </button>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div>
        {/* 3. Gym book */}
        <div id="gym-book" />
        <Panel title="📖 Gym book" hint="Every exercise, illustrated. Tap one to see how it's done, then log it.">
          <GymBook onPick={logFromBook} workouts={gym.workouts} favorites={favorites} onToggleFavorite={toggleFavorite} />
        </Panel>

        {/* 4. Progress */}
        <Panel title="Progress" right={
          <a href={pageUrl('gym-progress/')} className="text-xs px-2.5 py-1.5" data-testid="open-gym-progress"
            style={{ border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: 999 }}>📈 All charts</a>
        }>
          {gym.workouts.length === 0 ? (
            <p className="text-sm" style={dimText}>Log a few workouts and your progress shows up here.</p>
          ) : (
            <>
              <p className="text-[12px] mb-1" style={dimText}>Workouts per week · last 8 weeks</p>
              <div className="flex items-end gap-1.5 h-16 mb-1" data-testid="weeks-chart">
                {weeks.map(w => (
                  <div key={w.week} className="flex-1" title={`Week of ${fmtDate(w.week)}: ${w.sessions}`}
                    style={{ height: `${Math.max(6, (w.sessions / maxWeek) * 100)}%`, background: w.sessions ? 'var(--accent)' : 'var(--border)', borderRadius: 4, opacity: w.sessions ? 1 : 0.6 }} />
                ))}
              </div>
              <div className="flex justify-between text-[12px] mb-3" style={dimText}><span>8 weeks ago</span><span>this week</span></div>

              {personalBests.length > 0 && (
                <>
                  <p className="text-xs font-semibold mb-1">Personal bests</p>
                  <div className="space-y-1 mb-3">
                    {personalBests.map(([ex, wt]) => (
                      <div key={ex} className="flex justify-between gap-2 text-sm">
                        <span className="long-name">{ex}</span><span className="flex-shrink-0" style={{ color: 'var(--accent)' }}>{wt} lb</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {records.length > 0 && (
                <>
                  <p className="text-xs font-semibold mb-1">Recent personal bests 🏆</p>
                  <div className="space-y-1">
                    {records.slice(0, showAllRecords ? 20 : 3).map((r, i) => (
                      <div key={i} className="flex justify-between gap-2 text-xs">
                        <span className="long-name">{r.exercise}: {r.previous} → <b>{r.weight} lb</b></span><span className="flex-shrink-0" style={dimText}>{fmtDate(r.date)}</span>
                      </div>
                    ))}
                  </div>
                  {records.length > 3 && (
                    <button className="text-xs mt-1" style={{ color: 'var(--accent)' }} onClick={() => setShowAllRecords(v => !v)}>
                      {showAllRecords ? 'Show less' : `Show all ${records.length}`}
                    </button>
                  )}
                </>
              )}

              <button className="w-full text-xs mt-3 py-2" style={{ border: '1px solid var(--border)', color: 'var(--accent)', borderRadius: RADIUS_SM }}
                onClick={() => setShowHistory(v => !v)}>{showHistory ? 'Hide workouts' : 'See all workouts'}</button>
              {showHistory && (
                <div className="space-y-3 mt-3 max-h-80 overflow-y-auto" data-testid="history">
                  {workoutsByDate.map(([date, list]) => (
                    <div key={date}>
                      <div className="text-[12px] uppercase tracking-wide mb-1" style={dimText}>{fmtDate(date)}</div>
                      {list.map(w => (
                        <div key={w.id} className="flex items-center justify-between text-sm py-1">
                          <span className="long-name">{w.exercise} <span style={dimText}>{setLine(w)}</span></span>
                          <button onClick={() => deleteWorkout(w.id)} style={{ ...dimText, ...ICON_BTN }} aria-label={`Delete ${w.exercise}`}><Trash2 size={16} /></button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </Panel>
      </div>
    </div>
    </div>
  );
}
