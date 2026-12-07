// The Gym tab. Pure view: every value and handler it needs arrives as a prop from LifeTracker.jsx, which owns all state.
import { BtnPrimary, Panel, dimText, inputStyle } from '../components/ui.jsx';
import { ALL_EXERCISES, EXERCISES_BY_MUSCLE, MONO, MUSCLE_GROUPS, RADIUS_SM, getExercisesForType } from '../lib/constants.js';
import { fmtDate } from '../lib/utils.js';
import { nextTarget } from '../lib/progress.js';
import { Trash2 } from 'lucide-react';
import GymBook, { ExerciseFigure, useGymBook } from '../components/GymBook.jsx';
import { findInBook } from '../lib/gymBook.js';

export default function GymTab({ logFromBook, repeatLastWorkout, lastDay, deleteWorkout, gDate, gExercise, gMuscle, gReps, gSets, gWeight, gym, handleAddWorkout, handleExerciseChange, personalBests, selectMuscle, setGDate, setGReps, setGSets, setGWeight, splitStripRef, todayIdx, updateSplitDay, workoutsByDate }) {
  const { catalog } = useGymBook();
  const guide = findInBook(catalog, gExercise);
  // The Exercise dropdown lists REBORN's own names; an exercise picked from the
  // Gym book may not be among them, so it's added to the list on its own.
  const dropdownNames = gMuscle && EXERCISES_BY_MUSCLE[gMuscle] ? EXERCISES_BY_MUSCLE[gMuscle] : ALL_EXERCISES;
  const fromBook = gExercise && !dropdownNames.includes(gExercise);
  return (
        <div className="md:grid md:grid-cols-2 md:gap-2 md:items-start">
          <div>
            <Panel title="Weekly split">
              {/* Horizontal day-selector strip — today gets an accent ring
                  and dot, matching the Mon-Sun day cards in the gaming
                  profile reference. Each card still holds the same editable
                  type input the old list rows had. */}
              <div ref={splitStripRef} className="flex gap-2 overflow-x-auto pb-1">
                {gym.split.map((s, i) => (
                  <div
                    key={s.day}
                    className="flex-shrink-0 flex flex-col items-center gap-1.5 p-2.5"
                    style={{
                      width: 76,
                      border: `1px solid ${i === todayIdx ? 'var(--accent)' : 'var(--border)'}`,
                      background: i === todayIdx ? 'var(--field)' : 'var(--panel)',
                      borderRadius: RADIUS_SM,
                    }}
                  >
                    <span className="text-xs uppercase tracking-wide" style={{ fontFamily: MONO, color: i === todayIdx ? 'var(--accent)' : 'var(--dim)' }}>{s.day}</span>
                    <span className="w-1.5 h-1.5" style={{ borderRadius: '50%', background: i === todayIdx ? 'var(--accent)' : 'var(--border)' }} />
                    <input
                      className="w-full bg-transparent text-xs text-center focus:outline-none"
                      style={{ color: 'var(--text)' }}
                      value={s.type}
                      onChange={e => updateSplitDay(i, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </Panel>

            {personalBests.length > 0 && (
              <Panel title="Personal bests">
                <div className="space-y-1">
                  {personalBests.map(([ex, wt]) => (
                    <div key={ex} className="flex justify-between text-sm">
                      <span>{ex}</span>
                      <span style={{ fontFamily: MONO, color: 'var(--accent)' }}>{wt} lb</span>
                    </div>
                  ))}
                </div>
              </Panel>
            )}

            <Panel title="History" right={
              <a href={`${import.meta.env.BASE_URL}gym-progress/`} className="text-xs px-2.5 py-1.5" data-testid="open-gym-progress"
                style={{ border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: 999 }}>
                📈 Gym Progress
              </a>
            }>
              {workoutsByDate.length === 0 ? (
                <p className="text-sm" style={dimText}>No lifts logged yet. Add your first one on the right.</p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto">
                  {workoutsByDate.map(([date, list]) => (
                    <div key={date}>
                      <div className="text-xs uppercase tracking-widest mb-1" style={{ fontFamily: MONO, ...dimText }}>{fmtDate(date)}</div>
                      <div className="space-y-1">
                        {list.map(w => (
                          <div key={w.id} className="flex items-center justify-between px-2 py-1.5" style={{ background: 'var(--field)', border: '1px solid var(--border)', borderRadius: RADIUS_SM }}>
                            <div className="text-sm">
                              {w.muscle && <span className="text-[10px] mr-1 px-1.5 py-0.5" style={{ fontFamily: MONO, border: '1px solid var(--accent)', color: 'var(--accent)' }}>{w.muscle}</span>}
                              {w.exercise} <span style={dimText}>— {w.sets || '–'}×{w.reps || '–'} @ {w.weight || '–'}lb</span>
                            </div>
                            <button onClick={() => deleteWorkout(w.id)} style={dimText}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div>
            {/* Exercises card: every muscle group as a chip. Tap one to see its
                exercises; with none picked it shows today's planned exercises.
                Shares the same selection as "Log a set" below. */}
            <Panel title={gMuscle ? `${gMuscle} exercises` : `Exercises for today — ${gym.split[todayIdx] ? gym.split[todayIdx].type : '—'} day`}>
              <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Muscle groups">
                {MUSCLE_GROUPS.map(mg => (
                  <button key={mg} onClick={() => selectMuscle(mg)} aria-pressed={gMuscle === mg}
                    className="text-xs px-3 py-1.5"
                    style={{
                      border: `1px solid ${gMuscle === mg ? 'var(--accent)' : 'var(--border)'}`,
                      background: gMuscle === mg ? 'var(--accent-soft)' : 'transparent',
                      color: gMuscle === mg ? 'var(--accent)' : 'var(--dim)',
                    }}>{mg}</button>
                ))}
              </div>
              {(() => {
                const list = gMuscle && EXERCISES_BY_MUSCLE[gMuscle]
                  ? EXERCISES_BY_MUSCLE[gMuscle]
                  : getExercisesForType(gym.split[todayIdx] ? gym.split[todayIdx].type : '');
                if (!list.length) {
                  return <p className="text-sm" style={dimText}>Rest day — nothing planned. Tap a muscle group above to pick exercises anyway.</p>;
                }
                return (
                  <div className="flex flex-wrap gap-1.5" data-testid="exercise-chips">
                    {list.map(name => (
                      <button
                        key={name}
                        onClick={() => handleExerciseChange(name)}
                        aria-pressed={gExercise === name}
                        className="text-xs px-2.5 py-1.5"
                        style={{
                          border: `1px solid ${gExercise === name ? 'var(--accent)' : 'var(--border)'}`,
                          background: gExercise === name ? 'var(--accent)' : 'var(--field)',
                          color: gExercise === name ? 'var(--on-accent)' : 'var(--text)',
                        }}
                      >{name}</button>
                    ))}
                  </div>
                );
              })()}
            </Panel>

            <div id="log-a-set" />
            <Panel title="Log a set" right={lastDay && (
              <button onClick={repeatLastWorkout} className="text-xs px-2.5 py-1.5"
                style={{ border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: 999 }}
                title={`Logs the ${lastDay.sets.length} sets from ${fmtDate(lastDay.date)} again, for today`}>
                ↻ Repeat last workout
              </button>
            )}>
              <div className="mb-2">
                <label className="text-xs uppercase tracking-widest mb-1 block" style={dimText}>Muscle group — tap to see its exercises</label>
                <div className="flex flex-wrap gap-1.5">
                  {MUSCLE_GROUPS.map(mg => (
                    <button key={mg} onClick={() => selectMuscle(mg)} aria-pressed={gMuscle === mg}
                      className="text-xs px-3 py-1.5"
                      style={{
                        fontFamily: MONO,
                        border: `1px solid ${gMuscle === mg ? 'var(--accent)' : 'var(--border)'}`,
                        background: gMuscle === mg ? 'var(--accent)' : 'transparent',
                        color: gMuscle === mg ? 'var(--on-accent)' : 'var(--dim)',
                      }}>{mg}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <div className="col-span-2">
                  <label className="text-xs uppercase tracking-widest mb-1 block" style={dimText}>Exercise{gMuscle ? ` · ${gMuscle}` : ''}</label>
                  <select className="w-full text-sm px-3 py-2 focus:outline-none" style={inputStyle} value={gExercise} onChange={e => handleExerciseChange(e.target.value)}>
                    <option value="" disabled>Select an exercise…</option>
                    {fromBook && <option value={gExercise}>{gExercise} (Gym book)</option>}
                    {gMuscle && EXERCISES_BY_MUSCLE[gMuscle] ? (
                      // A muscle is picked: only its exercises.
                      EXERCISES_BY_MUSCLE[gMuscle].map(name => <option key={name} value={name}>{name}</option>)
                    ) : (
                      <>
                        {getExercisesForType(gym.split[todayIdx] ? gym.split[todayIdx].type : '').map(name => (
                          <option key={name} value={name}>{name}</option>
                        ))}
                        {ALL_EXERCISES.filter(name => !getExercisesForType(gym.split[todayIdx] ? gym.split[todayIdx].type : '').includes(name)).length > 0 && (
                          <optgroup label="Other days">
                            {ALL_EXERCISES.filter(name => !getExercisesForType(gym.split[todayIdx] ? gym.split[todayIdx].type : '').includes(name)).map(name => (
                              <option key={name} value={name}>{name}</option>
                            ))}
                          </optgroup>
                        )}
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase tracking-widest mb-1 block" style={dimText}>Sets</label>
                  <input type="number" className="w-full text-sm px-3 py-2 focus:outline-none" style={inputStyle} value={gSets} onChange={e => setGSets(e.target.value)} placeholder="3" />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-widest mb-1 block" style={dimText}>Reps</label>
                  <input type="number" className="w-full text-sm px-3 py-2 focus:outline-none" style={inputStyle} value={gReps} onChange={e => setGReps(e.target.value)} placeholder="10" />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-widest mb-1 block" style={dimText}>Weight (lb)</label>
                  <input type="number" className="w-full text-sm px-3 py-2 focus:outline-none" style={inputStyle} value={gWeight} onChange={e => setGWeight(e.target.value)} placeholder="135" />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-widest mb-1 block" style={dimText}>Date</label>
                  <input type="date" className="w-full text-sm px-3 py-2 focus:outline-none" style={inputStyle} value={gDate} onChange={e => setGDate(e.target.value)} />
                </div>
              </div>
              {guide && (
                <div className="flex items-center gap-3 mb-2 px-2 py-2" data-testid="log-guide" style={{ background: 'var(--field)', borderRadius: RADIUS_SM }}>
                  <ExerciseFigure slug={guide.slug} size={64} animate label={`How to do ${guide.name}`} />
                  <div className="text-xs" style={dimText}>
                    <div className="font-semibold" style={{ color: 'var(--text)' }}>How to: {guide.name}</div>
                    {guide.muscle}{guide.also && guide.also.length ? ` · ${guide.also.join(', ')}` : ''} · {guide.equipment}
                  </div>
                </div>
              )}
              {(() => {
                const t = gExercise && nextTarget(gym.workouts, gExercise);
                if (!t) return null;
                const s = t.suggestion;
                return (
                  <p className="text-xs mb-2 px-3 py-2" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: 10 }} data-testid="beat-last-time">
                    Last time: {t.last.weight ? `${t.last.weight} lb × ${t.last.reps || '–'}` : `${t.last.reps || '–'} reps`}.
                    {' '}Beat it: try {s.weight ? `${s.weight} lb × ${s.reps}` : `${s.reps} reps`} 💪
                  </p>
                );
              })()}
              <BtnPrimary onClick={handleAddWorkout}>Add lift</BtnPrimary>
              <p className="text-xs mt-2" style={dimText}>Your last numbers fill in automatically. Beat your best and you'll see a 🏆.</p>
            </Panel>

            <Panel title="Gym book" hint="Every exercise, illustrated. Tap one to see how it's done, then log it.">
              <GymBook onPick={logFromBook} workouts={gym.workouts} />
            </Panel>
          </div>
          </div>
  );
}
