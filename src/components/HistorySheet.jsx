// History sheet for one habit: the last 30 (or 90) days as a calendar, so a
// missed day looks like one quiet square among many gold ones instead of a
// streak dropping to 0. Read-only. Opened from the "History" button on a
// Routine row, where the habit can also be renamed (its id, and so its whole
// history, stays the same). Weekly-target habits show one row per week instead.
// Every state has its own shape or icon (not colour alone); a miss is a plain
// dark square, never red and never an "X". Spec: reborn-lessons/specs/history-calendar.md.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { historyGrid, historySummary, historyWeeks, isWeekly, weeklyStatusLabel } from '../lib/progress.js';

const STATE_WORD = { done: 'done', rest: 'Rest day', skip: 'Skipped', missed: 'Not done', before: 'Before you started', future: 'Still to come' };

const fmtDay = d => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const fmtShort = d => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

// One square. `size` in px. Shapes: done = filled gold + tick, rest = moon,
// skip = hollow with a diagonal line, missed = plain dark, before/future = faint outline.
function Square({ state, size, label, onPick, selected }) {
  const base = { width: size, height: size, borderRadius: Math.max(3, size / 5), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.max(8, size * 0.45), lineHeight: 1, padding: 0, flexShrink: 0 };
  const look = {
    done: { background: 'var(--accent)', color: 'var(--on-accent)', border: '1px solid var(--accent)' },
    rest: { background: 'var(--field)', color: 'var(--dim)', border: '1px solid var(--border)' },
    skip: { background: 'linear-gradient(to top right, transparent calc(50% - 1px), var(--dim) calc(50% - 1px), var(--dim) calc(50% + 1px), transparent calc(50% + 1px))', border: '1.5px solid var(--dim)' },
    missed: { background: 'var(--field)', border: '1px solid var(--border)' },
    before: { background: 'transparent', border: '1px dashed var(--border)', opacity: 0.45 },
    future: { background: 'transparent', border: '1px dashed var(--border)', opacity: 0.45 },
  }[state];
  const icon = state === 'done' ? (size >= 18 ? '✓' : '') : state === 'rest' ? '☾' : '';
  if (!onPick) return <span aria-hidden="true" style={{ ...base, ...look }}>{icon}</span>;
  return (
    <button type="button" onClick={onPick} aria-label={label} data-state={state} data-testid="history-day"
      style={{ ...base, ...look, outline: selected ? '2px solid var(--text)' : 'none', outlineOffset: 1, cursor: 'pointer' }}>
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}

function Legend() {
  const items = [['done', 'Done'], ['rest', 'Rest day'], ['skip', 'Skipped'], ['missed', 'Not done'], ['before', 'Before / to come']];
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1.5 mt-3 text-xs" style={{ color: 'var(--dim)' }} data-testid="history-legend">
      {items.map(([st, word]) => (
        <span key={st} className="inline-flex items-center gap-1.5">
          <Square state={st} size={14} />{word}
        </span>
      ))}
    </div>
  );
}

export default function HistorySheet({ habit, routine, today, renameHabit, onClose }) {
  const [range, setRange] = useState(30);
  // Renaming: the title turns into a box. An empty name is refused.
  const [newName, setNewName] = useState(null);
  const nameBox = useRef(null);
  useEffect(() => { if (newName !== null && nameBox.current) nameBox.current.focus(); }, [newName]);
  function saveName(e) {
    if (e) e.preventDefault();
    if (renameHabit(habit.id, newName)) setNewName(null);
  }
  const [picked, setPicked] = useState(null);
  const weekly = isWeekly(habit);
  const closedByBack = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Escape closes on desktop; the phone's back gesture closes it too (we add
  // one history entry while it's open and take it away again on close).
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') closeRef.current(); };
    const onPop = () => { closedByBack.current = true; closeRef.current(); };
    window.addEventListener('keydown', onKey);
    try { window.history.pushState({ rebornSheet: 'history' }, ''); } catch { /* sandboxed */ }
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
      if (!closedByBack.current && window.history.state && window.history.state.rebornSheet === 'history') {
        try { window.history.back(); } catch { /* ignore */ }
      }
    };
  }, []);

  const summary = useMemo(() => historySummary(habit, routine, range, today), [habit, routine, range, today]);
  const grid = useMemo(() => weekly ? null : historyGrid(habit.id, routine, range, today), [weekly, habit, routine, range, today]);
  const weeks = useMemo(() => weekly ? historyWeeks(habit, routine, range === 90 ? 13 : 5, today) : null, [weekly, habit, routine, range, today]);
  const isNew = summary.outOf < 3;
  const unit = summary.unit === 'weeks' ? (n => (n === 1 ? 'week' : 'weeks')) : (n => (n === 1 ? 'day' : 'days'));
  const big = range === 30;
  const pick = c => setPicked(p => (p && p.date === c.date ? null : c));
  const dayLabel = c => `${fmtDay(c.date)}: ${STATE_WORD[c.state]}`;

  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center" style={{ background: 'rgba(0,0,0,0.55)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={`History: ${habit.name}`} data-testid="history-sheet"
        className="w-full md:max-w-md max-h-[90vh] overflow-y-auto overflow-x-hidden p-4"
        style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: '20px 20px 0 0', paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))', overscrollBehavior: 'contain' }}>
        <div className="flex items-start gap-2 mb-2">
          {newName === null ? (
            <>
              <h2 className="flex-1 min-w-0 text-lg font-bold break-words" style={{ color: 'var(--text)' }}>{habit.name}</h2>
              {renameHabit && (
                <button onClick={() => setNewName(habit.name)} aria-label={`Rename ${habit.name}`} title="Rename"
                  className="inline-flex items-center justify-center flex-shrink-0" data-testid="rename-habit"
                  style={{ minWidth: 44, minHeight: 44, margin: '-10px 0 0 0', background: 'transparent', color: 'var(--dim)' }}>
                  <Pencil size={17} />
                </button>
              )}
            </>
          ) : (
            <form onSubmit={saveName} className="flex-1 min-w-0 flex items-center gap-2">
              <input ref={nameBox} value={newName} onChange={e => setNewName(e.target.value)} maxLength={80}
                aria-label="Habit name" data-testid="rename-box"
                onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setNewName(null); } }}
                className="flex-1 min-w-0 text-base font-bold px-3 py-2 focus:outline-none"
                style={{ background: 'var(--field)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text)' }} />
              <button type="submit" aria-label="Save the new name" disabled={!newName.trim()}
                className="inline-flex items-center justify-center flex-shrink-0"
                style={{ minWidth: 44, minHeight: 44, background: 'transparent', color: newName.trim() ? 'var(--accent)' : 'var(--dim)' }}>
                <Check size={20} />
              </button>
            </form>
          )}
          <button onClick={onClose} aria-label="Close history" className="inline-flex items-center justify-center flex-shrink-0"
            style={{ minWidth: 44, minHeight: 44, margin: '-10px -10px 0 0', background: 'transparent', color: 'var(--dim)' }}>
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3 text-center" data-testid="history-summary">
          {[
            ['Current streak', `${summary.current} ${unit(summary.current)}`],
            ['Best streak', `${summary.best} ${unit(summary.best)}`],
            [`Last ${range} days`, `${summary.doneIn} of ${summary.outOf || range}`],
          ].map(([label, value]) => (
            <div key={label} className="px-1 py-2" style={{ background: 'var(--field)', borderRadius: 12 }}>
              <div className="text-base font-bold" style={{ color: 'var(--text)' }}>{value}</div>
              <div className="text-[12px]" style={{ color: 'var(--dim)' }}>{label}</div>
            </div>
          ))}
        </div>

        <div className="flex gap-1.5 mb-3" role="group" aria-label="How far back">
          {[30, 90].map(n => (
            <button key={n} onClick={() => { setRange(n); setPicked(null); }} aria-pressed={range === n} className="px-3 text-xs"
              style={{ minHeight: 32, borderRadius: 999, border: `1px solid ${range === n ? 'var(--accent)' : 'var(--border)'}`, background: range === n ? 'var(--accent-soft)' : 'transparent', color: range === n ? 'var(--accent)' : 'var(--dim)' }}>
              {n} days
            </button>
          ))}
        </div>

        {isNew && (
          <p className="text-sm mb-3" style={{ color: 'var(--dim)' }} data-testid="history-empty">Your history fills in as you go. Day 1 is the hardest.</p>
        )}

        {!weekly && (
          <div data-testid="history-grid">
            <div className="grid mb-1 text-[12px] text-center" style={{ gridTemplateColumns: 'repeat(7, 1fr)', color: 'var(--dim)', maxWidth: big ? 300 : 220 }} aria-hidden="true">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
            </div>
            <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(7, 1fr)', maxWidth: big ? 300 : 220, justifyItems: 'center' }}>
              {grid.flat().map(c => (
                <Square key={c.date} state={c.state} size={big ? 36 : 24} label={dayLabel(c)} onPick={() => pick(c)} selected={picked && picked.date === c.date} />
              ))}
            </div>
          </div>
        )}

        {weekly && (
          <div className="space-y-2" data-testid="history-weeks">
            {weeks.map(w => {
              const reached = w.done >= w.need && w.need > 0;
              const label = w.before ? 'Before you started'
                : w.finished ? `${w.done} of ${w.target}${reached ? ' ✓' : ''}`
                : `${w.done} of ${w.target} · ${weeklyStatusLabel({ status: w.status, doneToday: w.days.some(c => c.date === today && c.state === 'done') })}`;
              return (
                <div key={w.start} data-testid="history-week" data-status={w.status}>
                  <div className="text-xs mb-1" style={{ color: reached ? 'var(--good)' : 'var(--dim)' }}>
                    Week of {fmtShort(w.start)} · {label}
                  </div>
                  <span className="flex gap-1">
                    {w.days.map(c => (
                      <Square key={c.date} state={c.state} size={big ? 26 : 16} label={dayLabel(c)} onPick={() => pick(c)} selected={picked && picked.date === c.date} />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <p className="text-sm mt-3" style={{ color: 'var(--text)', minHeight: '1.25rem' }} aria-live="polite" data-testid="history-picked">
          {picked ? dayLabel(picked) : ''}
        </p>
        <Legend />
      </div>
    </div>
  );
}
