// The "Real-Life Build" screen: a full-screen page that slides over the app
// when you tap the score pill in the header. It only reads your data; closing
// it puts you back exactly where you were.
import { useEffect, useState } from 'react';
import { ArrowLeft, Share2 } from 'lucide-react';

const TIER_COLORS = ['var(--dim)', 'var(--bronze)', 'var(--silver)', 'var(--golden)', 'var(--grade-5)'];

// Rating colour and label, like grades on a player card.
export function grade(v) {
  if (v >= 90) return { color: 'var(--grade-5)', label: 'Elite' };
  if (v >= 80) return { color: 'var(--grade-4)', label: 'Great' };
  if (v >= 70) return { color: 'var(--grade-3)', label: 'Good' };
  if (v >= 60) return { color: 'var(--grade-2)', label: 'Okay' };
  return { color: 'var(--grade-1)', label: 'Building' };
}

// Six-sided chart: how far each point reaches = that stat (0–99).
function Radar({ stats, size = 220 }) {
  const c = size / 2, R = size / 2 - 28;
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / stats.length;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  };
  const poly = r => stats.map((_, i) => pt(i, r).join(',')).join(' ');
  const shape = stats.map((st, i) => pt(i, (R * st.value) / 99).join(',')).join(' ');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size, display: 'block', margin: '0 auto' }}
      role="img" aria-label={stats.map(st => `${st.name} ${st.value}`).join(', ')}>
      {[0.25, 0.5, 0.75, 1].map(f => <polygon key={f} points={poly(R * f)} fill="none" stroke="var(--border)" strokeWidth="1" />)}
      {stats.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--border)" strokeWidth="1" />; })}
      <polygon points={shape} fill="rgba(255,138,76,.3)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      {stats.map((st, i) => { const [x, y] = pt(i, (R * st.value) / 99); return <circle key={st.code} cx={x} cy={y} r="3" fill="var(--accent)" />; })}
      {stats.map((st, i) => {
        const [x, y] = pt(i, R + 16);
        return (
          <text key={st.code} x={x} y={y} textAnchor="middle" dominantBaseline="middle"
            style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, fill: grade(st.value).color }}>{st.code}</text>
        );
      })}
    </svg>
  );
}

function StatTile({ st, open, onTap }) {
  const g = grade(st.value), change = !st.change ? '' : st.change > 0 ? `▲${st.change}` : `▼${-st.change}`;
  return (
    <button onClick={onTap} data-testid={`stat-${st.code}`} aria-expanded={open}
      aria-label={`${st.name} ${st.value} ${change && `${change} `}${g.label}. Tap for how to raise it`}
      className="text-left p-3 w-full"
      style={{ background: open ? 'var(--accent-soft)' : 'var(--field)', border: `1px solid ${open ? g.color : 'var(--border)'}`, borderRadius: 14 }}>
      <span className="block text-xs font-bold" data-testid="stat-name" style={{ color: 'var(--text)' }}>{st.name}</span>{' '}
      <div className="flex items-end justify-between gap-1 mt-1">
        <p className="text-3xl font-black leading-none" style={{ color: g.color }} data-testid={`stat-value-${st.code}`}>{st.value}</p>{' '}
        {change && <span className="text-[12px] font-semibold" style={{ color: st.change > 0 ? 'var(--accent)' : 'var(--danger)' }}>{change}</span>}
      </div>
      {/* 10-segment meter */}
      <div className="flex gap-[2px] mt-2" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: st.value >= (i + 1) * 10 - 5 ? g.color : 'var(--border)' }} />
        ))}
      </div>
    </button>
  );
}

function Attributes({ stats }) {
  // "Best" and "Work on" only mean something once two stats differ.
  const differ = new Set(stats.map(st => st.value)).size > 1;
  const [openCode, setOpenCode] = useState(null);
  const open = stats.find(st => st.code === openCode);
  const best = [...stats].sort((a, b) => b.value - a.value)[0];
  const weakest = [...stats].sort((a, b) => a.value - b.value)[0];
  return (
    <section className="p-4" style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 20 }}>
      <div className="flex items-baseline justify-between">
        <p className="font-semibold">Attributes</p>
        <p className="text-[12px]" style={{ color: 'var(--dim)' }}>last 2–4 weeks</p>
      </div>
      <Radar stats={stats} />
      {differ && <div className="flex gap-2 text-xs mb-3" data-testid="best-worst">
        <span className="flex-1 px-2 py-1.5 text-center" style={{ background: 'var(--field)', borderRadius: 10, color: 'var(--dim)' }}>
          Best: <b style={{ color: grade(best.value).color }}>{best.name}</b>
        </span>
        <span className="flex-1 px-2 py-1.5 text-center" style={{ background: 'var(--field)', borderRadius: 10, color: 'var(--dim)' }}>
          Work on: <b style={{ color: 'var(--text)' }}>{weakest.name}</b>
        </span>
      </div>}
      <div className="grid grid-cols-3 gap-2">
        {stats.map(st => (
          <StatTile key={st.code} st={st} open={openCode === st.code}
            onTap={() => setOpenCode(openCode === st.code ? null : st.code)} />
        ))}
      </div>
      {open ? (
        <div className="mt-3 p-3 text-sm" data-testid="stat-how" style={{ background: 'var(--field)', borderRadius: 12, borderLeft: `3px solid ${grade(open.value).color}` }}>
          <b>{open.name} · {grade(open.value).label}</b>
          <p className="text-xs mt-1" style={{ color: 'var(--dim)' }}>To raise it: {open.how}</p>
        </div>
      ) : (
        <p className="text-xs mt-3 text-center" style={{ color: 'var(--dim)' }}>Tap a stat to see how to raise it. Slack off and stats slowly drop.</p>
      )}
    </section>
  );
}

export default function BuildScreen({ build, profile, onClose, onShare }) {
  // Close with the Escape key on desktop.
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const { stats, ovr, archetype, change, xp, level, toNext, levelPct, badges } = build;
  const earned = badges.filter(b => b.tier > 0).length;

  return (
    <div role="dialog" aria-modal="true" aria-label="Your build" data-testid="build-screen"
      className="fixed inset-0 z-40 flex flex-col"
      style={{ background: 'var(--bg)', color: 'var(--text)', animation: 'buildIn .22s ease-out' }}>
      <style>{`@keyframes buildIn { from { transform: translateX(24px); opacity: 0 } to { transform: none; opacity: 1 } }`}</style>
      <div className="flex-shrink-0 px-4 pb-2 flex items-center gap-2"
        style={{ paddingTop: 'calc(0.6rem + env(safe-area-inset-top, 0px))', borderBottom: '1px solid var(--border)' }}>
        <button onClick={onClose} aria-label="Close my build" className="p-2 -ml-2" style={{ color: 'var(--text)', background: 'transparent' }}>
          <ArrowLeft size={20} />
        </button>
        <span className="text-sm font-bold" style={{ letterSpacing: 3, color: 'var(--accent)' }}>MY SCORE</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden" style={{ overscrollBehavior: 'contain', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="max-w-md mx-auto px-4 py-4 space-y-4">
          {/* Player card */}
          <section className="p-4" style={{ background: 'var(--warm-card)', border: '1px solid var(--border)', borderRadius: 20 }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-2xl font-bold truncate">{profile}</p>
                <p className="text-sm" style={{ color: 'var(--accent)' }} data-testid="build-archetype">{archetype}</p>
                <p className="text-xs mt-2" style={{ color: 'var(--dim)' }}>Level {level} · {xp.toLocaleString()} XP</p>
              </div>
              <div className="text-center px-3 py-2" style={{ background: '#1d2233', color: '#ffffff', borderRadius: 14, minWidth: 76 }}>
                <p className="text-3xl font-black leading-none" data-testid="build-ovr">{ovr}</p>
                <p className="text-[12px] font-bold" style={{ letterSpacing: 2 }}>SCORE</p>
              </div>
            </div>
            <p className="text-xs mt-2" data-testid="build-change"
              style={{ color: change > 0 ? 'var(--accent)' : change < 0 ? 'var(--danger)' : 'var(--dim)' }}>
              {change > 0 ? `▲ +${change} this week` : change < 0 ? `▼ ${change} this week. Slacking lowers your stats, so get back in.` : 'Everyone starts at 40. It goes up when you tick habits, train, save and write notes. It drops slowly if you stop.'}
            </p>
            <div className="mt-3">
              <div style={{ height: 8, background: 'var(--border)', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${levelPct}%`, height: '100%', background: 'var(--accent)' }} />
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--dim)' }}>{toNext.toLocaleString()} XP to level {level + 1}</p>
            </div>
            {onShare && (
              <button type="button" onClick={onShare} data-testid="build-share" className="w-full mt-4 font-bold inline-flex items-center justify-center gap-2"
                style={earned === 0
                  ? { minHeight: 48, borderRadius: 14, fontSize: 16, background: 'transparent', color: 'var(--accent)', border: '1px solid var(--accent)' }
                  : { minHeight: 48, borderRadius: 14, fontSize: 16, background: 'var(--accent)', color: 'var(--on-accent)', boxShadow: '0 0 12px var(--glow)' }}>
                <Share2 size={17} aria-hidden="true" /> Share my card
              </button>
            )}
          </section>

          <Attributes stats={stats} />

          {/* Badges */}
          <section className="p-4" style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 20 }}>
            <p className="font-semibold">Badges <span className="text-xs font-normal" style={{ color: 'var(--dim)' }}>{earned} of {badges.length} earned</span></p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {badges.map(b => (
                <div key={b.id} data-testid={`badge-${b.id}`} className="p-3"
                  style={{ background: 'var(--field)', border: `1px solid ${b.tier ? TIER_COLORS[b.tier] : 'var(--border)'}`, borderRadius: 14 }}>
                  <p className="text-[12px] font-bold" style={{ color: TIER_COLORS[b.tier], letterSpacing: 1.5 }}>{b.tierName.toUpperCase()}</p>
                  <p className="text-sm font-semibold">{b.name}</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--dim)' }}>
                    {b.next
                      ? `${Math.floor(b.value).toLocaleString()} / ${b.next.toLocaleString()} ${b.what}. Next: ${b.nextName}`
                      : `Maxed: ${Math.floor(b.value).toLocaleString()} ${b.what}`}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <p className="text-xs text-center pb-4" style={{ color: 'var(--dim)' }}>
            XP: habit 10 · logged lift 15 · personal record 50 · every $10 saved 1 · note 5 · mood 2
          </p>
        </div>
      </div>
    </div>
  );
}
