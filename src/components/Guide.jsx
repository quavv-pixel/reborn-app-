// The beginner guide: a full-screen page over the app with two views.
//   "tour"  — the welcome tour a new profile sees once: one card per tab with
//             a small drawing of what it looks like, Back / Next / Skip.
//   "help"  — "How do I…?" answers for every tab, with search. Opened from the
//             ? button in the header; can replay the tour.
// It never changes your data; it only reports when the tour was finished.
import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, Pin, Search, ShieldCheck, X } from 'lucide-react';
import { NAV_ITEMS, dimText, inputStyle } from './ui.jsx';
import { GUIDE_SECTIONS, TOUR_STEPS, searchGuide } from './guideContent.js';
import { isNativeApp } from '../platform.js';

const card = { background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 14 };
const field = { background: 'var(--field)', border: '1px solid var(--border)', borderRadius: 10 };

function MiniChip({ on, children }) {
  return (
    <span className="text-[12px] px-2.5 py-1 whitespace-nowrap" style={{ borderRadius: 999, border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent-soft)' : 'transparent', color: on ? 'var(--accent)' : 'var(--text)' }}>{children}</span>
  );
}
function MiniCheck({ on, children }) {
  return (
    <div className="flex items-center gap-2 text-xs py-1">
      <span className="flex items-center justify-center flex-shrink-0" style={{ width: 18, height: 18, borderRadius: 999, border: `1.5px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent)' : 'transparent', color: 'var(--on-accent)' }}>
        {on && <Check size={11} strokeWidth={3} />}
      </span>
      <span style={on ? { textDecoration: 'line-through', color: 'var(--dim)' } : undefined}>{children}</span>
    </div>
  );
}

// A small drawing of each part of the app, made from the app's own colors so
// it matches light and dark mode. Decorative: the words carry the meaning.
function TourPicture({ id }) {
  let body;
  if (id === 'welcome') {
    body = (
      <div className="grid grid-cols-5 gap-2 w-full">
        {NAV_ITEMS.map(({ id: t, label, Icon }) => (
          <div key={t} className="flex flex-col items-center gap-1.5 py-3" style={card}>
            <Icon size={22} style={{ color: 'var(--accent)' }} />
            <span className="text-[12px]">{label}</span>
          </div>
        ))}
      </div>
    );
  } else if (id === 'home') {
    const r = 26, c = 2 * Math.PI * r;
    body = (
      <div className="w-full p-3" style={card}>
        <div className="flex items-center justify-between mb-2">
          <div><div className="text-[12px]" style={dimText}>Today</div><div className="text-sm font-semibold">Good morning 👋</div></div>
          <svg width="64" height="64" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r={r} fill="none" stroke="var(--field)" strokeWidth="6" />
            <circle cx="32" cy="32" r={r} fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${c * 0.66} ${c}`} transform="rotate(-90 32 32)" />
            <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">2/3</text>
          </svg>
        </div>
        <div className="flex gap-1.5 mb-2">{['😤', '😕', '😐', '🙂', '🔥'].map((m, i) => <span key={m} className="flex-1 text-center py-1" style={{ ...field, borderColor: i === 3 ? 'var(--accent)' : 'var(--border)' }}>{m}</span>)}</div>
        <MiniCheck on>Drink water</MiniCheck><MiniCheck on>Stretch</MiniCheck><MiniCheck>Read 10 pages</MiniCheck>
      </div>
    );
  } else if (id === 'routine') {
    body = (
      <div className="w-full p-3" style={card}>
        <div className="flex items-center justify-between py-1.5" style={{ borderBottom: '1px solid var(--border)' }}>
          <MiniCheck on>Drink water</MiniCheck><span className="text-[12px]">🔥 5 days</span>
        </div>
        <div className="flex items-center justify-between py-1.5" style={{ borderBottom: '1px solid var(--border)' }}>
          <MiniCheck>Gym</MiniCheck><MiniChip on>🔔 6:30 PM</MiniChip>
        </div>
        <div className="flex gap-2 mt-3">
          <div className="flex-1 text-xs px-3 py-2" style={field}>Read 10 pages<span style={{ color: 'var(--accent)' }}>|</span></div>
          <div className="px-3 py-2 text-sm font-bold" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 10 }}>+</div>
        </div>
      </div>
    );
  } else if (id === 'gym') {
    body = (
      <div className="w-full p-3 space-y-2" style={card}>
        <div className="flex items-center gap-1.5"><span className="text-[12px] w-4" style={dimText}>1</span><MiniChip on>Chest</MiniChip><MiniChip>Back</MiniChip><MiniChip>Legs</MiniChip></div>
        <div className="flex items-center gap-1.5"><span className="text-[12px] w-4" style={dimText}>2</span><MiniChip on>Bench Press</MiniChip><MiniChip>Chest Fly</MiniChip></div>
        <div className="flex items-center gap-1.5"><span className="text-[12px] w-4" style={dimText}>3</span>
          {[['lb', '135'], ['reps', '8'], ['sets', '3']].map(([l, v]) => (
            <div key={l} className="flex-1 text-center py-1" style={field}><div className="text-[12px]" style={dimText}>{l}</div><div className="text-sm font-semibold">{v}</div></div>
          ))}
          <div className="px-3 py-2.5 text-xs font-bold" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 10 }}>Add</div>
        </div>
      </div>
    );
  } else if (id === 'budget') {
    body = (
      <div className="w-full p-3" style={card}>
        <div className="flex items-baseline justify-between"><span className="text-lg font-bold">$350</span><span className="text-[12px]" style={dimText}>of $1,000 for a car</span></div>
        <div className="h-2 my-2" style={{ background: 'var(--field)', borderRadius: 99 }}><div className="h-2" style={{ width: '35%', background: 'var(--accent)', borderRadius: 99 }} /></div>
        <div className="text-[12px] mt-3 mb-1" style={dimText}>This week · $500 income</div>
        {[['Rent', '$250', true], ['Food', '$60', true], ['Savings', '$100', false]].map(([n, a, on]) => (
          <div key={n} className="flex items-center justify-between"><MiniCheck on={on}>{n}</MiniCheck><span className="text-xs">{a}</span></div>
        ))}
      </div>
    );
  } else if (id === 'notes') {
    body = (
      <div className="w-full space-y-2">
        <div className="text-xs px-3 py-2.5" style={{ ...field, color: 'var(--dim)' }}>Write a note…</div>
        {[['Cancel the gym trial before the 15th', 'Money', '#3b82f6', true], ['App idea: weekly report card', 'Idea', '#f59e0b', false]].map(([t, tag, col, pinned]) => (
          <div key={t} className="p-2.5 flex items-start justify-between gap-2" style={{ ...card, borderLeft: `3px solid ${col}` }}>
            <div><div className="text-xs">{t}</div><div className="text-[12px] mt-1" style={{ color: col }}>{tag}</div></div>
            <Pin size={13} style={{ color: pinned ? 'var(--accent)' : 'var(--dim)' }} fill={pinned ? 'currentColor' : 'none'} />
          </div>
        ))}
      </div>
    );
  } else if (id === 'backup') {
    body = (
      <div className="w-full p-4 flex items-center gap-3" style={card}>
        <span className="flex items-center justify-center flex-shrink-0" style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--accent-soft)', color: 'var(--accent)' }}><ShieldCheck size={24} /></span>
        <div><div className="text-sm font-semibold">Back up your Trackrise</div><div className="text-[12px]" style={dimText}>Save a backup file to Files or iCloud.</div></div>
      </div>
    );
  } else if (id === 'ovr') {
    body = (
      <div className="w-full p-3" style={{ ...card, background: '#0b0b0d', borderColor: '#27272a', color: '#f4f4f5' }}>
        <div className="flex justify-center mb-3">
          <span className="text-sm px-3 py-1.5 font-bold" style={{ border: '1px solid #E2C27A', color: '#E2C27A', borderRadius: 999 }}><span className="text-[12px]" style={{ letterSpacing: 1 }}>Score </span>64 ▲</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[['STR', 58, '#a1a1aa'], ['END', 71, '#facc15'], ['DIS', 82, '#4ade80'], ['WLT', 55, '#a1a1aa'], ['MND', 63, '#fb923c'], ['REC', 60, '#fb923c']].map(([k, v, col]) => (
            <div key={k} className="text-center py-1.5" style={{ border: '1px solid #27272a', borderRadius: 8 }}>
              <div className="text-[12px]" style={{ color: '#a1a1aa' }}>{k}</div><div className="text-sm font-bold" style={{ color: col }}>{v}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return <div aria-hidden="true" className="w-full max-w-xs mx-auto">{body}</div>;
}

function Tour({ onFinish, onSkip }) {
  const [i, setI] = useState(0);
  const step = TOUR_STEPS[i];
  const last = i === TOUR_STEPS.length - 1;
  // Swipe left/right to move between cards.
  const [touchX, setTouchX] = useState(null);
  const onTouchEnd = e => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (dx < -50 && !last) setI(i + 1);
    if (dx > 50 && i > 0) setI(i - 1);
    setTouchX(null);
  };
  return (
    <div className="flex-1 min-h-0 flex flex-col" data-testid="guide-tour"
      onTouchStart={e => setTouchX(e.touches[0].clientX)} onTouchEnd={onTouchEnd}>
      <div className="flex-shrink-0 flex justify-end px-4 pt-2">
        <button onClick={onSkip} className="text-sm px-3" style={{ ...dimText, minHeight: 44 }}>Skip</button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-6">
        <div key={step.id} className="max-w-sm mx-auto pt-2 pb-6" style={{ animation: 'guideIn .25s ease-out' }}>
          <TourPicture id={step.id} />
          <p className="text-xs mt-6 mb-1" style={dimText} aria-live="polite">{i + 1} of {TOUR_STEPS.length}</p>
          <h2 className="text-2xl font-bold mb-2" data-testid="tour-title">{step.title}</h2>
          <p className="text-sm mb-4" style={dimText}>{step.text}</p>
          <ul className="space-y-2.5">
            {(step.points || []).map(pt => (
              <li key={pt} className="flex gap-2.5 text-sm">
                <span className="flex-shrink-0 mt-0.5 flex items-center justify-center" style={{ width: 18, height: 18, borderRadius: 999, background: 'var(--accent-soft)', color: 'var(--accent)' }}><Check size={12} strokeWidth={3} /></span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex-shrink-0 px-6 pt-3" style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--border)' }}>
        <div className="flex justify-center gap-1.5 mb-3" aria-hidden="true">
          {TOUR_STEPS.map((s, n) => (
            <span key={s.id} style={{ width: n === i ? 18 : 6, height: 6, borderRadius: 99, background: n === i ? 'var(--accent)' : 'var(--border)', transition: 'width .2s' }} />
          ))}
        </div>
        <div className="flex gap-2 max-w-sm mx-auto">
          {i > 0 && (
            <button onClick={() => setI(i - 1)} className="px-5 py-3 text-sm font-semibold" style={{ ...field, color: 'var(--text)' }}>Back</button>
          )}
          <button onClick={() => (last ? onFinish() : setI(i + 1))} className="flex-1 py-3 text-sm font-semibold"
            style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 10 }}>
            {last ? 'Let’s go' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Help({ onReplay, onGoTo }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(() => new Set(['start:1']));
  const sections = searchGuide(query, { native: isNativeApp });
  const toggle = key => setOpen(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const tabLabel = id => (NAV_ITEMS.find(t => t.id === id) || {}).label;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden" data-testid="guide-help" style={{ overscrollBehavior: 'contain' }}>
      <div className="max-w-md mx-auto px-4 py-4 space-y-4" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom, 0px))' }}>
        <div className="p-4" style={{ ...card, background: 'var(--accent-soft)', borderColor: 'var(--accent)' }}>
          <div className="text-lg font-bold font-display mb-1">New to Trackrise?</div>
          <p className="text-sm mb-3" style={dimText}>Take the 30-second tour, or find your question below.</p>
          <button onClick={onReplay} className="text-sm font-semibold px-4 py-2" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 10 }}>Take the tour</button>
        </div>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={dimText} />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search: reminder, cardio, savings…"
            aria-label="Search the guide" className="w-full text-sm pl-9 pr-9 py-2.5 focus:outline-none" style={{ ...inputStyle, borderRadius: 999 }} />
          {query && <button onClick={() => setQuery('')} aria-label="Clear guide search" className="absolute right-2 top-1/2 -translate-y-1/2 p-1" style={dimText}><X size={16} /></button>}
        </div>
        {sections.length === 0 && (
          <p className="text-sm text-center py-6" style={dimText}>No answer for “{query}”. Try another word, like habit, gym, savings or note.</p>
        )}
        {sections.map(s => (
          <section key={s.id} data-testid={`guide-section-${s.id}`}>
            <div className="flex items-center justify-between mb-1.5 px-1">
              <h3 className="text-xs font-semibold uppercase" style={{ ...dimText, letterSpacing: 1 }}>{s.title}</h3>
              {s.tab && <button onClick={() => onGoTo(s.tab)} className="text-xs" style={{ color: 'var(--accent)' }}>Open {tabLabel(s.tab)} →</button>}
            </div>
            <div style={card}>
              {s.items.map((it, n) => {
                const key = `${s.id}:${GUIDE_SECTIONS.find(g => g.id === s.id).items.indexOf(it)}`;
                const isOpen = query ? true : open.has(key);
                return (
                  <div key={it.q} style={n ? { borderTop: '1px solid var(--border)' } : undefined}>
                    <button onClick={() => toggle(key)} aria-expanded={isOpen} className="w-full flex items-center justify-between gap-3 text-left px-4 py-3 text-sm font-medium" style={{ color: 'var(--text)', background: 'transparent' }}>
                      <span>{it.q}</span>
                      <ChevronDown size={16} style={{ ...dimText, flexShrink: 0, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
                    </button>
                    {isOpen && <p className="px-4 pb-3 -mt-1 text-sm" style={dimText}>{it.a}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function Guide({ mode: startMode = 'help', onClose, onTourDone, onGoTo }) {
  const [mode, setMode] = useState(startMode);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const endTour = () => { onTourDone && onTourDone(); onClose(); };
  return (
    <div role="dialog" aria-modal="true" aria-label={mode === 'tour' ? 'Welcome tour' : 'Guide'} data-testid="guide"
      className="fixed inset-0 z-40 flex flex-col" style={{ background: 'var(--bg)', color: 'var(--text)', animation: 'guideIn .22s ease-out' }}>
      <style>{`@keyframes guideIn { from { transform: translateY(12px); opacity: 0 } to { transform: none; opacity: 1 } }`}</style>
      {mode === 'help' ? (
        <>
          <div className="flex-shrink-0 px-4 pb-2 flex items-center gap-2"
            style={{ paddingTop: 'calc(0.6rem + env(safe-area-inset-top, 0px))', borderBottom: '1px solid var(--border)' }}>
            <button onClick={onClose} aria-label="Close the guide" className="p-2 -ml-2" style={{ color: 'var(--text)', background: 'transparent' }}>
              <ArrowLeft size={20} />
            </button>
            <span className="text-sm font-bold" style={{ letterSpacing: 3, color: 'var(--accent)' }}>GUIDE</span>
          </div>
          <Help onReplay={() => setMode('tour')} onGoTo={tab => { onGoTo(tab); onClose(); }} />
        </>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
          <Tour onFinish={endTour} onSkip={endTour} />
        </div>
      )}
    </div>
  );
}
