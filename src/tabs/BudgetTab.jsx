// The Budget tab, in three cards:
//   1. Savings goal: how much you've saved, how fast, when you'll get there,
//      quick-add buttons and your recent deposits (each one can be undone).
//   2. This week: what comes in, where it goes (a bar you can read at a
//      glance), tick lines off as you pay them. Ticks reset every Monday,
//      and ticking the savings line moves that money into your goal.
//   3. Saving rhythm: the last 8 weeks of saving.
// All data and changes come in as props from LifeTracker.jsx.
import { useState } from 'react';
import { BtnPrimary, CheckCircle, GOLD_FILL, ICON_BTN, dimText, glassCard, inputStyle } from '../components/ui.jsx';
import { fmtDate, fmtMoney } from '../lib/utils.js';
import { goalIsSet, isSavingsLine, paidThisWeek, savingsByWeek, savingsPace, weekBreakdown, weekRange } from '../lib/money.js';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { healedCracks, stageFor } from '../lib/life.js';
import { Climb } from '../components/art.jsx';

const field = 'text-sm px-3 py-2.5 focus:outline-none';
const QUICK = [10, 25, 50, 100];
const shortDate = s => new Date(s + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
// Every plan line gets its own colour; the savings line is always green.
const LINE_COLORS = ['#4fb8e8', '#ff8a4c', '#a78bfa', '#f472a6', '#f3c13a', '#2fc4b2', '#ff6f6b'];

function Card({ children, testid }) {
  return <section className="mb-3 p-4" style={glassCard(20)} data-testid={testid}>{children}</section>;
}

function Label({ children }) {
  return <p className="text-[12px] font-semibold uppercase" style={{ ...dimText, letterSpacing: 1.2 }}>{children}</p>;
}

function MiniStat({ label, value, tone }) {
  return (
    <div className="flex-1 min-w-0 px-2.5 py-2" style={{ background: 'var(--field)', borderRadius: 12 }}>
      <p className="text-[12px]" style={dimText}>{label}</p>
      <p className="text-sm font-semibold truncate" style={{ color: tone || 'var(--text)' }}>{value}</p>
    </div>
  );
}

// ---------- 1. Savings goal ----------
function SavingsCard({ goal, budget, today, addSavingsAmount, setAddSavingsAmount, addToSavings, updateGoalFields, removeSavingsEntry }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const saved = Number(goal.saved) || 0, target = Number(goal.target) || 0;
  const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
  const pace = savingsPace({ goal, weeklyPlan: budget.weeklyPlan }, today);
  const recent = [...(goal.history || [])].reverse().slice(0, 3);

  const isSet = goalIsSet(goal);
  const openEdit = () => { setDraft({ name: isSet ? (goal.name || '') : '', target: isSet ? String(target || '') : '', saved: String(saved) }); setEditing(true); };
  const saveEdit = e => {
    e.preventDefault();
    if (!isSet && !(Number(draft.target) > 0)) return; // a first goal needs an amount
    updateGoalFields({
      name: draft.name.trim() || 'Savings',
      target: Math.max(0, Number(draft.target) || 0),
      saved: Math.max(0, Number(draft.saved) || 0),
      userSet: true,
    });
    setEditing(false);
  };

  if (editing) {
    return (
      <Card testid="savings-card">
        <form onSubmit={saveEdit} className="space-y-3">
          <p className="font-semibold">{isSet ? 'Edit your goal' : 'Set your savings goal'}</p>
          <label className="block"><Label>Saving for</Label>
            <input className={field + ' w-full mt-1'} style={inputStyle} value={draft.name} autoFocus
              onChange={e => setDraft({ ...draft, name: e.target.value })} aria-label="What you're saving for" placeholder="e.g. Car, Emergency fund" />
          </label>
          <div className="flex gap-2">
            <label className="flex-1 min-w-0"><Label>Goal</Label>
              <input type="number" inputMode="decimal" className={field + ' w-full mt-1'} style={inputStyle} value={draft.target}
                onChange={e => setDraft({ ...draft, target: e.target.value })} aria-label="Goal amount" placeholder={isSet ? '$' : 'e.g. $500'} />
            </label>
            <label className="flex-1 min-w-0"><Label>Saved so far</Label>
              <input type="number" inputMode="decimal" className={field + ' w-full mt-1'} style={inputStyle} value={draft.saved}
                onChange={e => setDraft({ ...draft, saved: e.target.value })} aria-label="Correct saved amount" placeholder="$" />
            </label>
          </div>
          <p className="text-xs" style={dimText}>Fixing "saved so far" changes the total only; your deposit list stays as it is.</p>
          <div className="flex gap-2">
            <BtnPrimary type="submit" style={{ flex: 1 }}>Save</BtnPrimary>
            <button type="button" onClick={() => setEditing(false)} className="text-sm px-4" style={{ ...dimText, background: 'var(--field)' }}>Cancel</button>
          </div>
        </form>
      </Card>
    );
  }

  if (!isSet) {
    return (
      <Card testid="savings-card">
        <Label>Saving for</Label>
        <p className="text-lg font-bold font-display" data-testid="goal-name">No goal yet</p>
        <p className="text-sm mt-1" style={dimText} data-testid="goal-empty">Pick an amount to save, like $500. We’ll show how close you are.</p>
        <BtnPrimary onClick={openEdit} style={{ width: '100%', marginTop: 12 }}>Set a goal</BtnPrimary>
      </Card>
    );
  }

  return (
    <Card testid="savings-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Label>Saving for</Label>
          <p className="text-lg font-bold font-display truncate" data-testid="goal-name">{goal.name || 'Savings'}</p>
        </div>
        <button onClick={openEdit} className="flex items-center gap-1 text-xs px-2.5 py-1.5" aria-label="Edit goal"
          style={{ background: 'var(--field)', color: 'var(--dim)', borderRadius: 999 }}>
          <Pencil size={13} /> Edit
        </button>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-2 mt-2">
        <span className="text-4xl font-bold tracking-tight" data-testid="saved-amount">{fmtMoney(saved)}</span>
        <span className="text-sm" style={dimText}>of {fmtMoney(target)}</span>
      </div>
      <div className="relative mt-3" style={{ height: 14, background: 'var(--field)', borderRadius: 999, overflow: 'hidden', boxShadow: 'inset 0 1px 2px rgba(29,34,51,.12)' }}
        role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Savings progress">
        <div style={{ width: `${pct}%`, height: '100%', background: GOLD_FILL, borderRadius: 999, transition: 'width 400ms ease', boxShadow: pct > 0 ? '0 0 10px var(--glow-soft)' : 'none' }} />
      </div>
      <p className="text-xs mt-1.5 text-right" style={dimText}>{pct}%</p>

      <div className="flex gap-2 mt-2">
        <MiniStat label="To go" value={pace.done ? 'Done 🎉' : fmtMoney(pace.left)} tone={pace.done ? 'var(--accent)' : undefined} />
        <MiniStat label={pace.source === 'average' ? 'Avg / week' : 'Per week'} value={pace.perWeek > 0 ? fmtMoney(pace.perWeek) : '—'} />
        <MiniStat label="Done by" value={pace.done ? 'Now' : pace.eta ? shortDate(pace.eta) : '—'} tone={pace.eta && !pace.done ? 'var(--accent)' : undefined} />
      </div>
      {!pace.done && pace.perWeek <= 0 && (
        <p className="text-xs mt-2" style={dimText}>Add a "Savings" line to your week below, or add money here, and we'll work out when you'll get there.</p>
      )}

      {/* Quick add */}
      <div className="flex gap-1.5 mt-4" role="group" aria-label="Quick add to savings">
        {QUICK.map(v => (
          <button key={v} onClick={() => addToSavings(String(v))} className="flex-1 text-sm font-semibold py-2"
            style={{ background: '#7fdcab', color: '#1d2233', borderRadius: 999, minHeight: 44 }} aria-label={`Add $${v} to savings`}>
            +${v}
          </button>
        ))}
      </div>
      <div className="flex gap-2 mt-2">
        <input type="number" inputMode="decimal" className={field + ' flex-1 min-w-0'} style={inputStyle} value={addSavingsAmount}
          onChange={e => setAddSavingsAmount(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') addToSavings(addSavingsAmount); }}
          placeholder="Amount to add" />
        <BtnPrimary onClick={() => addToSavings(addSavingsAmount)}>Add</BtnPrimary>
      </div>

      {recent.length > 0 && (
        <div className="mt-4" data-testid="recent-deposits">
          <Label>Recent</Label>
          <ul className="mt-1">
            {recent.map((e, i) => (
              <li key={e.id || i} className="flex items-center gap-2 py-2" style={{ borderTop: i ? '1px solid var(--border)' : 'none' }}>
                <span className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>+{fmtMoney(e.amount)}</span>
                <span className="text-xs flex-1 truncate" style={dimText}>{fmtDate(e.date)}{e.from === 'plan' ? ' · from your week' : ''}</span>
                {e.id && (
                  <button onClick={() => removeSavingsEntry(e.id)} style={{ ...dimText, ...ICON_BTN }} aria-label={`Undo ${fmtMoney(e.amount)} on ${fmtDate(e.date)}`}>
                    <X size={15} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

// ---------- 2. This week ----------
function WeekCard({ budget, goal, today, setWeeklyIncome, togglePlanDone, addPlanLine, deletePlanLine, updatePlanAmount, updatePlanCategory, planCategory, setPlanCategory, planAmount, setPlanAmount }) {
  const plan = budget.weeklyPlan || [];
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const { income, planned, left } = weekBreakdown(budget.weeklyIncome, plan);
  const paid = plan.filter(l => paidThisWeek(l, today)).length;
  const isEmpty = !income && plan.length === 0;
  const total = Math.max(income, planned) || 1;
  let n = 0;
  const colorOf = l => (isSavingsLine(l, goal.name) ? '#56c98d' : LINE_COLORS[n++ % LINE_COLORS.length]);
  const colors = new Map(plan.map(l => [l.id, colorOf(l)]));
  const addLine = () => {
    if (!planCategory.trim()) return;
    addPlanLine(planCategory, planAmount); setPlanCategory(''); setPlanAmount('');
  };

  return (
    <Card testid="week-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">This week</h2>
          <p className="text-xs" style={dimText}>{weekRange(today)}</p>
        </div>
        {!isEmpty && (
          <button onClick={() => { setEditing(!editing); setAdding(false); }} className="flex items-center gap-1 text-xs px-2.5 py-1.5"
            style={{ background: editing ? 'var(--accent)' : 'var(--field)', color: editing ? 'var(--on-accent)' : 'var(--dim)', borderRadius: 999 }}>
            {editing ? <><Check size={13} /> Done</> : <><Pencil size={13} /> Edit plan</>}
          </button>
        )}
      </div>

      {/* Income */}
      <div className="flex items-center justify-between gap-3 mt-3 px-3 py-2.5" style={{ background: 'var(--field)', borderRadius: 14 }}>
        <span className="text-sm" style={dimText}>Coming in each week</span>
        {editing || isEmpty ? (
          <input type="number" inputMode="decimal" className="w-28 text-right text-lg font-bold font-display bg-transparent focus:outline-none"
            value={budget.weeklyIncome || ''} placeholder="Enter $"
            onChange={e => setWeeklyIncome(e.target.value === '' ? 0 : Number(e.target.value))} aria-label="Weekly income" />
        ) : (
          <span className="text-lg font-bold font-display">{fmtMoney(income)}</span>
        )}
      </div>

      {/* Where it goes */}
      {plan.length > 0 && income > 0 && (
        <div className="mt-3" aria-hidden="true">
          <div className="flex overflow-hidden" style={{ height: 18, borderRadius: 999, background: 'var(--field)' }}>
            {plan.map(l => (
              <div key={l.id} style={{ width: `${(Math.max(0, Number(l.amount) || 0) / total) * 100}%`, background: colors.get(l.id), borderRight: '2px solid var(--panel)' }} />
            ))}
          </div>
        </div>
      )}

      {isEmpty && !adding && (
        <p className="text-sm mt-3" style={dimText}>Put in what you get paid each week, then add where it goes (rent, food, savings…).</p>
      )}

      {/* Lines */}
      <ul className="mt-2" data-testid="plan-lines">
        {plan.map(l => {
          const done = paidThisWeek(l, today);
          const saving = isSavingsLine(l, goal.name);
          return (
            <li key={l.id} className="flex items-center gap-2.5 py-2" style={{ borderBottom: '1px solid var(--border)' }}>
              {editing ? (
                <>
                  <input className="flex-1 min-w-0 text-sm px-2.5 py-2 focus:outline-none" style={inputStyle} value={l.category}
                    onChange={e => updatePlanCategory(l.id, e.target.value)} aria-label="Category" />
                  <input type="number" inputMode="decimal" className="w-20 text-sm text-right px-2.5 py-2 focus:outline-none" style={inputStyle} value={l.amount}
                    onChange={e => updatePlanAmount(l.id, e.target.value === '' ? 0 : Number(e.target.value))} aria-label="Amount" />
                  <button onClick={() => deletePlanLine(l.id)} className="p-1.5" style={{ color: 'var(--danger)' }} aria-label={`Delete ${l.category}`}><Trash2 size={16} /></button>
                </>
              ) : (
                <>
                  <CheckCircle on={done} onClick={() => togglePlanDone(l.id)} label={`Paid this week: ${l.category}`} />
                  <span className="w-2.5 h-2.5 flex-shrink-0" style={{ background: colors.get(l.id), borderRadius: 999 }} aria-hidden="true" />
                  <span className="min-w-0 text-sm truncate" style={{ flex: saving ? '0 1 auto' : '1 1 0%', color: done ? 'var(--dim)' : 'var(--text)', textDecoration: done ? 'line-through' : 'none' }}>
                    {l.category}
                  </span>
                  {saving && <span className="text-[12px] font-semibold px-1.5 py-0.5 flex-shrink-0" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: 6 }}>→ goal</span>}
                  <span className="text-sm font-medium ml-auto" style={{ color: done ? 'var(--dim)' : 'var(--text)' }}>{fmtMoney(l.amount)}</span>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {/* Add a line */}
      {(adding || editing || isEmpty) ? (
        <div className="flex gap-2 mt-3">
          <input className={field + ' flex-1 min-w-0'} style={inputStyle} value={planCategory} onChange={e => setPlanCategory(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') addLine(); }} placeholder="e.g. Groceries" aria-label="New line name" />
          <input type="number" inputMode="decimal" className={field + ' w-24'} style={inputStyle} value={planAmount} onChange={e => setPlanAmount(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') addLine(); }} placeholder="$" aria-label="New line amount" />
          <BtnPrimary onClick={addLine} aria-label="Add line" style={{ padding: '0 14px', minHeight: 44 }}><Plus size={18} aria-hidden="true" /></BtnPrimary>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="w-full flex items-center justify-center gap-1.5 text-sm py-2.5 mt-3"
          style={{ border: '1.5px dashed var(--border)', color: 'var(--dim)', background: 'transparent', borderRadius: 12 }}>
          <Plus size={16} /> Add a line
        </button>
      )}

      {/* Totals */}
      {!isEmpty && (
        <div className="flex gap-2 mt-3">
          <MiniStat label="Paid" value={`${paid} of ${plan.length}`} />
          <MiniStat label="Planned" value={fmtMoney(planned)} />
          <MiniStat label={left < 0 ? 'Over by' : 'Left over'} value={fmtMoney(Math.abs(left))} tone={left < 0 ? 'var(--danger)' : 'var(--accent)'} />
        </div>
      )}
      {!isEmpty && <p className="text-[12px] mt-2 text-center" style={dimText}>Ticks reset every Monday.</p>}
    </Card>
  );
}

// ---------- 3. Saving rhythm ----------
function RhythmCard({ goal, today }) {
  const weeks = savingsByWeek(goal.history, today, 8);
  const max = Math.max(...weeks.map(w => w.total), 1);
  const hit = weeks.filter(w => w.total > 0).length;
  if (!(goal.history || []).length) return null;
  return (
    <Card testid="rhythm-card">
      <div className="flex items-baseline justify-between">
        <p className="font-semibold">Saving rhythm</p>
        <p className="text-xs" style={dimText}>saved in {hit} of the last 8 weeks</p>
      </div>
      <div className="flex items-end gap-1.5 mt-3" style={{ height: 72 }} role="img"
        aria-label={weeks.map(w => `Week of ${shortDate(w.week)}: ${fmtMoney(w.total)}`).join(', ')}>
        {weeks.map((w, i) => (
          <div key={w.week} className="flex-1 flex flex-col items-center justify-end h-full">
            <div style={{ width: '100%', height: `${Math.max(4, (w.total / max) * 100)}%`, borderRadius: 6,
              background: w.total > 0 ? 'var(--accent)' : 'var(--field)', opacity: i === weeks.length - 1 ? 1 : w.total > 0 ? 0.7 : 1 }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[12px] mt-1" style={dimText}>
        <span>{shortDate(weeks[0].week)}</span><span>This week</span>
      </div>
    </Card>
  );
}

export default function BudgetTab(props) {
  const { goal, budget, today, shownUp = 0 } = props;
  const isSet = goalIsSet(goal), pct = isSet && Number(goal.target) > 0 ? Math.min(100, Math.round(((Number(goal.saved) || 0) / Number(goal.target)) * 100)) : 0;
  return (
    <div className="tab-page">
    <section className="hero hero-budget" data-testid="tab-hero">
      <div className="look-head">
        <h1>{!isSet ? 'Pick your peak.' : pct >= 100 ? 'You made it!' : pct >= 50 ? 'Over halfway up!' : pct > 0 ? 'Keep climbing!' : 'Ready to climb?'}</h1>
        <p>{!isSet ? 'Set a goal and start climbing.' : pct >= 100 ? `${goal.name || 'Your goal'} is fully saved.` : `${pct}% of the way to ${goal.name || 'your goal'}.`}</p>
      </div>
      <Climb percent={pct} stage={stageFor(shownUp).id} gold={healedCracks(shownUp)} />
    </section>
    <div className="md:grid md:grid-cols-2 md:gap-3 md:items-start">
      <div>
        <SavingsCard {...props} />
        <div className="hidden md:block"><RhythmCard goal={goal} today={today} /></div>
      </div>
      <div>
        <WeekCard {...props} />
        <div className="md:hidden"><RhythmCard goal={goal} today={today} /></div>
      </div>
    </div>
    </div>
  );
}
