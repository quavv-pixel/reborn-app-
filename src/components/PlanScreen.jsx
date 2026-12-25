// "My plan": a full-screen page for a weekly plan (daily targets, a workout
// per day, meals and groceries). Open it from Home or the Gym tab.
// Paste a plan (copied from a PDF, doc or chat), open a plan file, or type
// one in. The logic lives in lib/plan.js.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { CheckCircle, UndoBar, dimText, inputStyle } from './ui.jsx';
import { dayIndex, emptyPlan, groceryTotal, hasPlan, planFromFile, planFromText, planToFile, priceOf, splitExercise, toggleTarget } from '../lib/plan.js';
import { saveJsonFile } from '../lib/backup.js';
import { uid } from '../lib/utils.js';

// Groceries keep their cents ($1.55, not $2).
const fmtMoney = n => '$' + (Number(n) || 0).toFixed(2);

const card = { background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 18 };
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function Section({ title, right, children, testid }) {
  return (
    <section className="p-4" style={card} data-testid={testid}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 className="text-sm font-bold" style={{ letterSpacing: 0.5 }}>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const field = { ...inputStyle, borderRadius: 10, padding: '8px 10px', width: '100%', fontSize: 14 };

export default function PlanScreen({ plan, onChange, onClose, today, onLog }) {
  const [editing, setEditing] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [msg, setMsg] = useState('');
  const fileRef = useRef(null);
  // Delete plan: gone at once, with a few seconds to Undo (like deleting a habit).
  const [deleted, setDeleted] = useState(null);
  const undoTimer = useRef(null);
  useEffect(() => () => clearTimeout(undoTimer.current), []);
  function deletePlan() {
    setDeleted(plan);
    onChange({ ...emptyPlan() });
    setMsg('');
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setDeleted(null), 6000);
  }
  function undoDelete() {
    clearTimeout(undoTimer.current);
    if (deleted) onChange(deleted);
    setDeleted(null);
  }

  useEffect(() => {
    // Leaving the field first makes it save what was typed (the edit boxes save when you leave them).
    const onKey = e => { if (e.key === 'Escape') { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const exists = hasPlan(plan);
  const todayIdx = dayIndex(today);
  const todayPlan = plan.days[todayIdx];
  const ticked = new Set(plan.checks[today] || []);
  const preview = pasteText.trim() ? planFromText(pasteText) : null;

  // Replacing a plan someone already has: ask first.
  function replaceWith(next, what) {
    if (exists && !window.confirm(`Replace your current plan with ${what}?`)) return;
    onChange({ ...next, checks: plan.checks });
    setPasting(false); setPasteText(''); setEditing(false);
    setMsg('Plan saved.');
  }
  async function openFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const next = f.size < 500000 ? planFromFile(await f.text()) : null;
    if (!next) { setMsg('That file isn’t a Trackrise plan.'); return; }
    replaceWith(next, 'the plan in this file');
  }
  async function share() {
    const name = `${(plan.title || 'plan').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'plan'}.reborn-plan.json`;
    await saveJsonFile(planToFile(plan), name, plan.title);
  }

  const set = fields => onChange({ ...plan, ...fields });
  const setDay = (i, fields) => set({ days: plan.days.map((d, j) => (j === i ? { ...d, ...fields } : d)) });
  const setRow = (key, id, fields) => set({ [key]: plan[key].map(r => (r.id === id ? { ...r, ...fields } : r)) });
  const delRow = (key, id) => set({ [key]: plan[key].filter(r => r.id !== id) });

  return (
    <div role="dialog" aria-modal="true" aria-label="My plan" data-testid="plan-screen"
      className="fixed inset-0 z-40 flex flex-col" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <div className="flex-shrink-0 px-4 pb-2 flex items-center gap-2"
        style={{ paddingTop: 'calc(0.6rem + env(safe-area-inset-top, 0px))', borderBottom: '1px solid var(--border)' }}>
        <button onClick={onClose} aria-label="Close my plan" className="p-2 -ml-2" style={{ background: 'transparent', color: 'var(--text)' }}>
          <ArrowLeft size={20} />
        </button>
        <span className="text-sm font-bold flex-1 truncate" style={{ letterSpacing: 2, color: 'var(--accent)' }}>MY PLAN</span>
        {(exists || editing) && !pasting && (
          <button onClick={() => setEditing(v => !v)} data-testid="plan-edit" className="text-sm font-semibold px-3 py-1.5 flex items-center gap-1.5"
            style={{ borderRadius: 999, border: '1px solid var(--border)', background: editing ? 'var(--accent)' : 'transparent', color: editing ? 'var(--on-accent)' : 'var(--text)' }}>
            {editing ? 'Done' : <><Pencil size={14} /> Edit</>}
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto" style={{ overscrollBehavior: 'contain', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="max-w-md mx-auto px-4 py-4 space-y-3" style={{ overflowWrap: 'anywhere' }}>
          {msg && <p className="text-sm text-center" role="status" style={{ color: 'var(--accent)' }}>{msg}</p>}
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={openFile} hidden data-testid="plan-file" />

          {/* No plan yet, or pasting a new one */}
          {(!exists || pasting) && !editing && (
            <Section title={pasting ? 'Paste a new plan' : 'Make your weekly plan'}>
              {!pasting && (
                <p className="text-sm mb-3" style={dimText}>
                  Keep your daily targets, a workout for each day, your meals and your grocery list in one place.
                  Copy a plan from a PDF, a doc or a chat and paste it here.
                </p>
              )}
              <textarea value={pasteText} onChange={e => setPasteText(e.target.value)} rows={7} data-testid="plan-paste"
                placeholder={'Paste your plan here, for example:\nDaily targets\n2,000 calories · 150 g protein\nMon  Push  Bench 4x6-8, Dips 3x10\n…'}
                style={{ ...field, resize: 'vertical' }} />
              {preview && (
                <p className="text-xs mt-2" style={dimText} data-testid="plan-preview">
                  Found {preview.targets.length} targets, {preview.days.filter(d => d.name || d.items.length).length} days,
                  {' '}{preview.meals.length} meals and {preview.groceries.length} groceries.
                </p>
              )}
              <div className="flex flex-wrap gap-2 mt-3">
                <button disabled={!preview || !hasPlan(preview)} onClick={() => replaceWith(preview, 'the pasted plan')} data-testid="plan-save"
                  className="text-sm font-bold px-4 py-2.5" style={{ borderRadius: 12, background: 'var(--accent)', color: 'var(--on-accent)', opacity: preview && hasPlan(preview) ? 1 : 0.5 }}>
                  Save plan
                </button>
                <button onClick={() => fileRef.current && fileRef.current.click()} className="text-sm px-4 py-2.5" style={{ borderRadius: 12, ...inputStyle }}>Open a plan file</button>
                {!pasting && <button onClick={() => { onChange({ ...emptyPlan(), checks: plan.checks }); setEditing(true); }} className="text-sm px-4 py-2.5" style={{ borderRadius: 12, ...inputStyle }}>Type it in</button>}
                {pasting && <button onClick={() => { setPasting(false); setPasteText(''); }} className="text-sm px-4 py-2.5" style={{ ...dimText, background: 'transparent' }}>Cancel</button>}
              </div>
            </Section>
          )}

          {(exists || editing) && !pasting && (
            <>
              {editing ? (
                <Section title="Plan name and goal">
                  <input value={plan.title} onChange={e => set({ title: e.target.value })} aria-label="Plan name" style={field} />
                  <input value={plan.goal} onChange={e => set({ goal: e.target.value })} placeholder="Goal, e.g. 200 lb to 180 lb" aria-label="Goal" style={{ ...field, marginTop: 8 }} />
                </Section>
              ) : (
                <div className="px-1">
                  <h1 className="text-xl font-bold" style={{ fontFamily: 'var(--font-display, inherit)' }}>{plan.title}</h1>
                  {plan.goal && <p className="text-sm mt-0.5" style={dimText}>Goal: {plan.goal}</p>}
                </div>
              )}

              {/* Today */}
              {!editing && (
                <Section title={`Today · ${DAY_LONG[todayIdx]}${todayPlan.name ? ` · ${todayPlan.name}` : ''}`} testid="plan-today">
                  {plan.targets.length > 0 && (
                    <div className="space-y-2 mb-3">
                      {plan.targets.map(t => (
                        <div key={t.id} className="flex items-center gap-3">
                          <CheckCircle on={ticked.has(t.id)} onClick={() => onChange(toggleTarget(plan, today, t.id))} label={`${t.label} done today`} />
                          <span className="text-sm" style={{ textDecoration: ticked.has(t.id) ? 'line-through' : 'none', color: ticked.has(t.id) ? 'var(--dim)' : 'var(--text)' }}>{t.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {todayPlan.items.length ? (
                    <ul className="space-y-1.5">
                      {todayPlan.items.map(it => (
                        <li key={it.id} className="flex items-center gap-2 text-sm">
                          <span className="flex-1 min-w-0"><b>{it.name}</b>{it.detail && <span style={dimText}> · {it.detail}</span>}</span>
                          <button onClick={() => onLog(it)} className="text-xs font-semibold px-3 py-1.5" aria-label={`Log ${it.name}`}
                            style={{ borderRadius: 999, border: '1px solid var(--accent)', color: 'var(--accent)', background: 'transparent' }}>Log</button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-sm" style={dimText}>{todayPlan.name ? 'Nothing listed for today.' : 'No workout planned today.'}</p>}
                  {plan.rule && <p className="text-xs mt-3" style={dimText}>Rule: {plan.rule}</p>}
                </Section>
              )}

              {/* Targets (edit) */}
              {editing && (
                <Section title="Daily targets">
                  <textarea rows={4} aria-label="Daily targets, one per line" defaultValue={plan.targets.map(t => t.label).join('\n')}
                    onBlur={e => set({ targets: e.target.value.split('\n').map(s => s.trim().slice(0, 60)).filter(Boolean).slice(0, 12).map(label => ({ id: (plan.targets.find(t => t.label === label) || {}).id || uid(), label })) })}
                    placeholder={'One per line, e.g.\n2,000 calories\n150 g protein'} style={{ ...field, resize: 'vertical' }} />
                </Section>
              )}

              {/* Week */}
              <Section title="Week" testid="plan-week">
                <div className="space-y-2">
                  {plan.days.map((d, i) => editing ? (
                    <div key={d.day} className="space-y-1.5 pb-2" style={{ borderBottom: '1px solid var(--border)' }}>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold w-9">{d.day}</span>
                        <input value={d.name} onChange={e => setDay(i, { name: e.target.value })} placeholder="Push, Legs, Rest…" aria-label={`${DAY_LONG[i]} workout`} style={field} />
                      </div>
                      <textarea rows={3} aria-label={`${DAY_LONG[i]} exercises, one per line`} defaultValue={d.items.map(it => `${it.name}${it.detail ? ' ' + it.detail : ''}`).join('\n')}
                        onBlur={e => setDay(i, { items: e.target.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 40).map(s => { const x = splitExercise(s); return { id: uid(), name: x.name.slice(0, 80), detail: x.detail.slice(0, 60) }; }) })}
                        placeholder="One per line, e.g. Bench 4x6-8" style={{ ...field, resize: 'vertical' }} />
                    </div>
                  ) : (
                    <details key={d.day} open={i === todayIdx} style={{ borderBottom: i < 6 ? '1px solid var(--border)' : 'none', paddingBottom: 6 }}>
                      <summary className="text-sm cursor-pointer flex items-center gap-2" style={{ listStyle: 'none' }}>
                        <span className="text-xs font-bold w-9" style={{ color: i === todayIdx ? 'var(--accent)' : 'var(--dim)' }}>{d.day}</span>
                        <span className="font-semibold flex-1">{d.name || '—'}</span>
                        {d.items.length > 0 && <span className="text-xs" style={dimText}>{d.items.length}</span>}
                      </summary>
                      {d.items.length > 0 && (
                        <ul className="mt-1.5 ml-11 space-y-1 text-sm">
                          {d.items.map(it => <li key={it.id}>{it.name}{it.detail && <span style={dimText}> · {it.detail}</span>}</li>)}
                        </ul>
                      )}
                    </details>
                  ))}
                </div>
                {editing && (
                  <input value={plan.rule} onChange={e => set({ rule: e.target.value })} placeholder="Rule, e.g. add 5 lb when you hit the top of the range" aria-label="Rule" style={{ ...field, marginTop: 10 }} />
                )}
              </Section>

              {/* Food */}
              {(editing || plan.meals.length > 0 || plan.prep) && (
                <Section title="Food" testid="plan-food" right={editing && (
                  <button onClick={() => set({ meals: [...plan.meals, { id: uid(), when: '', what: '', cook: false }] })} aria-label="Add a meal" style={{ color: 'var(--accent)', background: 'transparent' }}><Plus size={18} /></button>
                )}>
                  <div className="space-y-2">
                    {plan.meals.map(m => editing ? (
                      <div key={m.id} className="space-y-1.5 pb-2" style={{ borderBottom: '1px solid var(--border)' }}>
                        <div className="flex gap-2">
                          <input value={m.when} onChange={e => setRow('meals', m.id, { when: e.target.value })} placeholder="When" aria-label="When" style={field} />
                          <button onClick={() => delRow('meals', m.id)} aria-label="Delete meal" style={{ ...dimText, background: 'transparent' }}><Trash2 size={16} /></button>
                        </div>
                        <input value={m.what} onChange={e => setRow('meals', m.id, { what: e.target.value })} placeholder="What to eat" aria-label="What to eat" style={field} />
                        <label className="text-xs flex items-center gap-2" style={dimText}>
                          <input type="checkbox" checked={m.cook} onChange={e => setRow('meals', m.id, { cook: e.target.checked })} /> Needs cooking
                        </label>
                      </div>
                    ) : (
                      <div key={m.id} className="text-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold" style={{ color: 'var(--accent)' }}>{m.when}</span>
                          {m.cook && <span className="text-[12px] font-bold px-1.5 py-0.5" style={{ borderRadius: 6, background: 'var(--accent-soft)', color: 'var(--accent)' }}>COOK</span>}
                        </div>
                        <p>{m.what}</p>
                      </div>
                    ))}
                  </div>
                  {editing ? (
                    <textarea rows={2} value={plan.prep} onChange={e => set({ prep: e.target.value })} placeholder="Meal prep, e.g. Sunday and Wednesday" aria-label="Meal prep" style={{ ...field, marginTop: 10, resize: 'vertical' }} />
                  ) : plan.prep && <p className="text-xs mt-3" style={dimText}>Prep: {plan.prep}</p>}
                </Section>
              )}

              {/* Groceries */}
              {(editing || plan.groceries.length > 0) && (
                <Section title="Groceries" testid="plan-groceries" right={editing ? (
                  <button onClick={() => set({ groceries: [...plan.groceries, { id: uid(), item: '', qty: '', price: 0, got: false }] })} aria-label="Add a grocery" style={{ color: 'var(--accent)', background: 'transparent' }}><Plus size={18} /></button>
                ) : plan.groceries.some(g => g.got) && (
                  <button onClick={() => set({ groceries: plan.groceries.map(g => ({ ...g, got: false })) })} className="text-xs" style={{ ...dimText, background: 'transparent' }}>Uncheck all</button>
                )}>
                  <div className="space-y-2">
                    {plan.groceries.map(g => editing ? (
                      <div key={g.id} className="flex gap-1.5 items-center">
                        <input value={g.item} onChange={e => setRow('groceries', g.id, { item: e.target.value })} placeholder="Item" aria-label="Item" style={{ ...field, flex: 3 }} />
                        <input value={g.qty} onChange={e => setRow('groceries', g.id, { qty: e.target.value })} placeholder="Qty" aria-label="Quantity" style={{ ...field, flex: 1.4 }} />
                        <input defaultValue={g.price || ''} inputMode="decimal" onChange={e => setRow('groceries', g.id, { price: priceOf(e.target.value) })} placeholder="$" aria-label="Price" style={{ ...field, flex: 1.2 }} />
                        <button onClick={() => delRow('groceries', g.id)} aria-label="Delete grocery" style={{ ...dimText, background: 'transparent' }}><Trash2 size={16} /></button>
                      </div>
                    ) : (
                      <div key={g.id} className="flex items-center gap-3 text-sm">
                        <CheckCircle on={g.got} onClick={() => setRow('groceries', g.id, { got: !g.got })} label={`Got ${g.item}`} />
                        <span className="flex-1 min-w-0" style={{ textDecoration: g.got ? 'line-through' : 'none', color: g.got ? 'var(--dim)' : 'var(--text)' }}>
                          {g.item}{g.qty && <span style={dimText}> · {g.qty}</span>}
                        </span>
                        {g.price > 0 && <span style={dimText}>{fmtMoney(g.price)}</span>}
                      </div>
                    ))}
                  </div>
                  {groceryTotal(plan.groceries) > 0 && (
                    <p className="text-sm font-semibold mt-3 flex justify-between" data-testid="plan-grocery-total">
                      <span>Total</span><span>about {fmtMoney(groceryTotal(plan.groceries))}</span>
                    </p>
                  )}
                </Section>
              )}

              {(editing || plan.note) && (
                <Section title="Notes">
                  {editing
                    ? <textarea rows={3} value={plan.note} onChange={e => set({ note: e.target.value })} aria-label="Notes" style={{ ...field, resize: 'vertical' }} />
                    : <p className="text-sm whitespace-pre-line" style={dimText}>{plan.note}</p>}
                </Section>
              )}

              {!editing && (
                <div className="flex flex-wrap gap-2 justify-center pt-1 pb-4">
                  <button onClick={() => setPasting(true)} className="text-sm px-3 py-2" style={{ borderRadius: 12, ...inputStyle }}>Paste a new plan</button>
                  <button onClick={() => fileRef.current && fileRef.current.click()} className="text-sm px-3 py-2" style={{ borderRadius: 12, ...inputStyle }}>Open a plan file</button>
                  <button onClick={share} className="text-sm px-3 py-2" style={{ borderRadius: 12, ...inputStyle }}>Share plan</button>
                  <button onClick={deletePlan} data-testid="plan-delete"
                    className="text-sm px-3 py-2" style={{ ...dimText, background: 'transparent' }}>Delete plan</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {deleted && <UndoBar label="Plan deleted" onUndo={undoDelete} testid="plan-undo" />}
    </div>
  );
}

