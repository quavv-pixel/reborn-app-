// Goal runs: "Save $10,000 in 90 days", "Hit the gym 60 times", "Run 300 miles".
// `compact` is the small version for Home; the full one on Routine lets you
// start, add to, and end runs. Progress is worked out in lib/progress.js.
import { useState } from 'react';
import { BtnPrimary, Panel, ProgressBar, dimText, glassCard, inputStyle } from './ui.jsx';
import { RUN_KINDS } from '../lib/progress.js';
import { fmtMoney } from '../lib/utils.js';

const kindOf = id => RUN_KINDS.find(k => k.id === id) || RUN_KINDS[2];

// "$3,200" for money, "12 workouts", "40 miles".
export function fmtRunValue(run, n) {
  const v = Math.round(Number(n) * 100) / 100;
  if (run.kind === 'money') return fmtMoney(Math.round(v));
  const unit = run.kind === 'gym' ? (v === 1 ? 'workout' : 'workouts') : (run.unit || '');
  return `${v.toLocaleString('en-US')}${unit ? ' ' + unit : ''}`;
}

function paceLine(p) {
  if (p.reached) return `🎉 You hit it! ${fmtRunValue(p, p.value)} of ${fmtRunValue(p, p.target)}.`;
  if (p.over) return `Time's up: you got ${fmtRunValue(p, p.value)} of ${fmtRunValue(p, p.target)}.`;
  // Weekly pace while there's at least a week left; daily pace in the last stretch.
  const weekly = p.daysLeft + 1 >= 7;
  const amount = weekly ? Math.ceil(p.perWeek) : Math.ceil(p.perDay);
  const per = `${fmtRunValue(p, p.kind === 'gym' ? Math.min(amount, weekly ? 7 : 1) : amount)} ${weekly ? 'a week' : 'a day'}`;
  return p.onTrack ? `✅ On track. Keep going: about ${per}.` : `⚠️ A bit behind. About ${per} gets you there.`;
}

function NewRunForm({ onStart, onCancel }) {
  const [kind, setKind] = useState('money');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [name, setName] = useState('');
  const [days, setDays] = useState(90);
  const k = kindOf(kind);
  const t = Number(target);
  const ok = Number.isFinite(t) && t > 0 && (kind !== 'custom' || name.trim());
  const preview = kind === 'money' ? `Save ${fmtMoney(t || 0)}` : kind === 'gym' ? `Hit the gym ${t || 0} times` : (name.trim() || 'My goal');
  return (
    <div className="space-y-3" data-testid="new-run">
      <div className="flex flex-wrap gap-2">
        {RUN_KINDS.map(o => (
          <button key={o.id} onClick={() => setKind(o.id)} className="px-3 py-1.5 text-sm"
            style={{ borderRadius: 999, border: `1px solid ${kind === o.id ? 'var(--accent)' : 'var(--border)'}`, background: kind === o.id ? 'var(--accent-soft)' : 'transparent', color: kind === o.id ? 'var(--accent)' : 'var(--text)' }}>
            {o.emoji} {o.label}
          </button>
        ))}
      </div>
      <p className="text-xs" style={dimText}>{k.hint}</p>
      {kind === 'custom' && (
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Goal (e.g. Run 300 miles)" className="w-full px-3 py-2 text-sm" style={{ ...inputStyle, borderRadius: 10 }} />
      )}
      <div className="flex gap-2">
        <input value={target} onChange={e => setTarget(e.target.value)} inputMode="decimal" className="flex-1 min-w-0 px-3 py-2 text-sm" style={{ ...inputStyle, borderRadius: 10 }}
          placeholder={kind === 'money' ? 'Target $ (e.g. 10000)' : kind === 'gym' ? 'Workouts (e.g. 60)' : 'Target number'} aria-label="Target" />
        {kind === 'custom' && (
          <input value={unit} onChange={e => setUnit(e.target.value)} placeholder="Unit (miles)" className="w-28 px-3 py-2 text-sm" style={{ ...inputStyle, borderRadius: 10 }} />
        )}
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span style={dimText}>In</span>
        {[30, 60, 90].map(d => (
          <button key={d} onClick={() => setDays(d)} className="px-3 py-1"
            style={{ borderRadius: 999, border: `1px solid ${days === d ? 'var(--accent)' : 'var(--border)'}`, background: days === d ? 'var(--accent-soft)' : 'transparent', color: days === d ? 'var(--accent)' : 'var(--text)' }}>
            {d} days
          </button>
        ))}
      </div>
      {ok && kind === 'money' && (
        <p className="text-xs" style={dimText}>That's about {fmtMoney(Math.ceil(t / days * 7))} a week, or {fmtMoney(Math.ceil(t / days))} a day.</p>
      )}
      <div className="flex items-center gap-3">
        <BtnPrimary onClick={() => ok && onStart({ kind, target: t, unit: unit.trim(), days, name: kind === 'custom' ? name.trim() : preview })}
          style={{ opacity: ok ? 1 : 0.5 }}>Start: {preview} in {days} days</BtnPrimary>
        <button className="text-xs" style={dimText} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

function RunRow({ p, onAdd, onEnd }) {
  const [amt, setAmt] = useState('');
  const k = kindOf(p.kind);
  const canAdd = p.kind !== 'gym' && !p.over;
  const submit = () => {
    const n = Number(amt);
    if (!Number.isFinite(n) || n <= 0) return;
    onAdd(p.id, n); setAmt('');
  };
  return (
    <div className="p-3" style={{ background: 'var(--field)', borderRadius: 12 }} data-testid="goal-run">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <span className="text-sm font-semibold">{k.emoji} {p.name}</span>
        <span className="text-xs font-bold whitespace-nowrap" style={{ color: 'var(--accent)' }}>Day {p.day} of {p.days}</span>
      </div>
      <div className="flex items-baseline gap-1.5 mb-2">
        <span className="text-xl font-bold">{fmtRunValue(p, p.value)}</span>
        <span className="text-xs" style={dimText}>of {fmtRunValue(p, p.target)} · {p.pct}%</span>
      </div>
      <ProgressBar value={p.value} max={p.target || 1} />
      <p className="text-xs mt-2">{paceLine(p)}</p>
      {p.kind === 'gym' && !p.over && <p className="text-xs mt-1" style={dimText}>Log a workout in the Gym tab and it counts here.</p>}
      {canAdd && (
        <div className="flex gap-2 mt-2">
          <input value={amt} onChange={e => setAmt(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} inputMode="decimal"
            placeholder={p.kind === 'money' ? 'Saved today ($)' : `Add ${p.unit || 'progress'}`} aria-label={`Add to ${p.name}`}
            className="flex-1 min-w-0 px-3 py-1.5 text-sm" style={{ ...inputStyle, borderRadius: 10, background: 'var(--panel)' }} />
          <BtnPrimary onClick={submit} style={{ padding: '6px 14px' }}>Add</BtnPrimary>
        </div>
      )}
      {p.kind === 'money' && canAdd && <p className="text-xs mt-1" style={dimText}>Also adds to your savings in Budget.</p>}
      {p.kind === 'money' && (
        <p className="text-xs mt-1" style={dimText} data-testid="run-money-note">
          Only money you add counts here. Fixing your total with “Correct saved amount” in Budget doesn’t change this run.
        </p>
      )}
      <button className="text-xs mt-2" style={dimText} onClick={() => {
        if (window.confirm(p.reached || p.over ? `Close "${p.name}"?` : `End "${p.name}"? (Your savings and workouts stay.)`)) onEnd(p.id);
      }}>{p.reached || p.over ? 'Close run' : 'End run'}</button>
    </div>
  );
}

export default function GoalRuns({ runs, startRun, addToRun, endRun, compact, onOpen }) {
  const [adding, setAdding] = useState(false);

  if (compact) {
    if (!runs.length) return null;
    return (
      <button onClick={onOpen} className="w-full text-left mb-3 p-4 space-y-3" style={glassCard(16)} data-testid="runs-compact">
        {runs.map(p => (
          <div key={p.id}>
            <div className="flex items-baseline justify-between mb-1.5 gap-2">
              <span className="text-sm font-semibold">{kindOf(p.kind).emoji} {p.name}</span>
              <span className="text-xs font-bold whitespace-nowrap" style={{ color: 'var(--accent)' }}>{fmtRunValue(p, p.value)} · Day {p.day}/{p.days}</span>
            </div>
            <ProgressBar value={p.value} max={p.target || 1} />
          </div>
        ))}
      </button>
    );
  }

  return (
    <Panel title="🏁 Goal runs" hint="Pick a target and a deadline, like $10,000 saved in 90 days. We track it and tell you the pace.">
      <div className="space-y-2">
        {runs.map(p => <RunRow key={p.id} p={p} onAdd={addToRun} onEnd={endRun} />)}
      </div>
      <div className={runs.length ? 'mt-3' : ''}>
        {adding
          ? <NewRunForm onStart={r => { startRun(r); setAdding(false); }} onCancel={() => setAdding(false)} />
          : <BtnPrimary onClick={() => setAdding(true)} style={{ width: '100%' }}>{runs.length ? '+ Start another run' : 'Start a 90-day run'}</BtnPrimary>}
      </div>
    </Panel>
  );
}
