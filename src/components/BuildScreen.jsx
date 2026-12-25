// The "Real-Life Build" screen: a full-screen page that slides over the app
// when you tap the score pill in the header. It only reads your data; closing
// it puts you back exactly where you were.
import { useEffect, useState } from 'react';
import { ArrowLeft, Share2 } from 'lucide-react';
import { STAGES, healedCracks, nextStage, stageFor } from '../lib/life.js';
import { Mended } from './Mended.jsx';

const TIER_COLORS = ['#6b7280', '#cd7f32', '#c0c7d1', '#e8c547', '#E2C27A'];

// Rating colour and label, like grades on a player card.
export function grade(v) {
  if (v >= 90) return { color: '#E2C27A', label: 'Elite' };
  if (v >= 80) return { color: '#4ade80', label: 'Great' };
  if (v >= 70) return { color: '#facc15', label: 'Good' };
  if (v >= 60) return { color: '#fb923c', label: 'Okay' };
  return { color: '#a1a1aa', label: 'Building' };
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
      {[0.25, 0.5, 0.75, 1].map(f => <polygon key={f} points={poly(R * f)} fill="none" stroke="#27272a" strokeWidth="1" />)}
      {stats.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="#27272a" strokeWidth="1" />; })}
      <polygon points={shape} fill="rgba(226,194,122,.18)" stroke="#E2C27A" strokeWidth="2" strokeLinejoin="round" />
      {stats.map((st, i) => { const [x, y] = pt(i, (R * st.value) / 99); return <circle key={st.code} cx={x} cy={y} r="3" fill="#E2C27A" />; })}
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
  const g = grade(st.value);
  return (
    <button onClick={onTap} data-testid={`stat-${st.code}`} aria-expanded={open}
      aria-label={`${st.name} ${st.value}, ${g.label}. Tap for how to raise it`}
      className="text-left p-3 w-full"
      style={{ background: open ? '#1f1f23' : '#0f0f11', border: `1px solid ${open ? g.color : '#27272a'}`, borderRadius: 14 }}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold truncate" style={{ color: '#e4e4e7' }}>{st.name}</span>
        {st.change !== 0 && st.change != null && (
          <span className="text-[12px] font-semibold" style={{ color: st.change > 0 ? '#E2C27A' : '#f87171' }}>
            {st.change > 0 ? `▲${st.change}` : `▼${-st.change}`}
          </span>
        )}
      </div>
      <p className="text-3xl font-black leading-none mt-1" style={{ color: g.color }} data-testid={`stat-value-${st.code}`}>{st.value}</p>
      {/* 10-segment meter */}
      <div className="flex gap-[2px] mt-2" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: st.value >= (i + 1) * 10 - 5 ? g.color : '#27272a' }} />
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
    <section className="p-4" style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: 20 }}>
      <div className="flex items-baseline justify-between">
        <p className="font-semibold">Attributes</p>
        <p className="text-[12px]" style={{ color: '#71717a' }}>last 2–4 weeks</p>
      </div>
      <Radar stats={stats} />
      {differ && <div className="flex gap-2 text-xs mb-3" data-testid="best-worst">
        <span className="flex-1 px-2 py-1.5 text-center" style={{ background: '#0f0f11', borderRadius: 10, color: '#a1a1aa' }}>
          Best: <b style={{ color: grade(best.value).color }}>{best.name}</b>
        </span>
        <span className="flex-1 px-2 py-1.5 text-center" style={{ background: '#0f0f11', borderRadius: 10, color: '#a1a1aa' }}>
          Work on: <b style={{ color: '#f4f4f5' }}>{weakest.name}</b>
        </span>
      </div>}
      <div className="grid grid-cols-3 gap-2">
        {stats.map(st => (
          <StatTile key={st.code} st={st} open={openCode === st.code}
            onTap={() => setOpenCode(openCode === st.code ? null : st.code)} />
        ))}
      </div>
      {open ? (
        <div className="mt-3 p-3 text-sm" data-testid="stat-how" style={{ background: '#0f0f11', borderRadius: 12, borderLeft: `3px solid ${grade(open.value).color}` }}>
          <b>{open.name} · {grade(open.value).label}</b>
          <p className="text-xs mt-1" style={{ color: '#a1a1aa' }}>To raise it: {open.how}</p>
        </div>
      ) : (
        <p className="text-xs mt-3 text-center" style={{ color: '#71717a' }}>Tap a stat to see how to raise it. Slack off and stats slowly drop.</p>
      )}
    </section>
  );
}

// The Mended One: name it, and see every form it takes.
function FriendCard({ shownUp, friend, setFriend }) {
  const stage = stageFor(shownUp), next = nextStage(shownUp);
  return (
    <section className="p-4" data-testid="friend-card" style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: 20 }}>
      <div className="flex items-center gap-4">
        <div style={{ width: 116, flexShrink: 0 }}><Mended stage={stage.id} gold={healedCracks(shownUp)} mood={shownUp ? 'happy' : 'awake'} /></div>
        <div className="min-w-0">
          <p className="text-xl font-bold break-words">{friend || 'The Mended One'}</p>
          <p className="text-sm mt-1" style={{ color: '#a1a1aa' }}>{healedCracks(shownUp)} of 10 cracks healed. {next ? `${next.name} on day ${next.at}.` : 'You did that.'}</p>
        </div>
      </div>
      <label className="block text-sm mt-3" style={{ color: '#a1a1aa' }}>Give it a name
        <input value={friend} maxLength={20} onChange={e => setFriend(e.target.value)} placeholder="Anything you like" className="w-full px-3 py-2.5 mt-1"
          style={{ background: '#0f0f11', border: '1px solid #3a3a40', color: '#f4f4f5' }} />
      </label>
      <ul className="forms mt-4" aria-label="From broken to golden">
        {STAGES.map(f => (
          <li key={f.id} className={shownUp >= f.at ? '' : 'locked'}>
            <Mended stage={f.id} gold={healedCracks(f.at)} />
            <span className="block text-[12px] mt-1" style={{ color: '#d4d4d8' }}>{shownUp >= f.at ? f.name : `Day ${f.at}`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function BuildScreen({ shownUp = 0, friend = '', setFriend, build, profile, onClose, onShare }) {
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
      style={{ background: '#0b0b0d', color: '#f4f4f5', animation: 'buildIn .22s ease-out' }}>
      <style>{`@keyframes buildIn { from { transform: translateX(24px); opacity: 0 } to { transform: none; opacity: 1 } }`}</style>
      <div className="flex-shrink-0 px-4 pb-2 flex items-center gap-2"
        style={{ paddingTop: 'calc(0.6rem + env(safe-area-inset-top, 0px))', borderBottom: '1px solid #27272a' }}>
        <button onClick={onClose} aria-label="Close my build" className="p-2 -ml-2" style={{ color: '#f4f4f5', background: 'transparent' }}>
          <ArrowLeft size={20} />
        </button>
        <span className="text-sm font-bold" style={{ letterSpacing: 3, color: '#E2C27A' }}>MY BUILD</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden" style={{ overscrollBehavior: 'contain', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="max-w-md mx-auto px-4 py-4 space-y-4">
          {/* Player card */}
          <section className="p-4" style={{ background: 'linear-gradient(160deg, #18181b, #0f0f11)', border: '1px solid #27272a', borderRadius: 20 }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-2xl font-bold truncate">{profile}</p>
                <p className="text-sm" style={{ color: '#E2C27A' }} data-testid="build-archetype">{archetype}</p>
                <p className="text-xs mt-2" style={{ color: '#a1a1aa' }}>Level {level} · {xp.toLocaleString()} XP</p>
              </div>
              <div className="text-center px-3 py-2" style={{ background: '#E2C27A', color: '#0b0b0d', borderRadius: 14, minWidth: 76 }}>
                <p className="text-3xl font-black leading-none" data-testid="build-ovr">{ovr}</p>
                <p className="text-[12px] font-bold" style={{ letterSpacing: 2 }}>SCORE</p>
              </div>
            </div>
            <p className="text-xs mt-2" data-testid="build-change"
              style={{ color: change > 0 ? '#E2C27A' : change < 0 ? '#f87171' : '#a1a1aa' }}>
              {change > 0 ? `▲ +${change} this week` : change < 0 ? `▼ ${change} this week. Slacking lowers your stats, so get back in.` : 'Everyone starts at 40. It goes up when you tick habits, train, save and write notes. It drops slowly if you stop.'}
            </p>
            <div className="mt-3">
              <div style={{ height: 8, background: '#27272a', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${levelPct}%`, height: '100%', background: '#E2C27A' }} />
              </div>
              <p className="text-xs mt-1" style={{ color: '#a1a1aa' }}>{toNext.toLocaleString()} XP to level {level + 1}</p>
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

          {setFriend && <FriendCard shownUp={shownUp} friend={friend} setFriend={setFriend} />}

          <Attributes stats={stats} />

          {/* Badges */}
          <section className="p-4" style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: 20 }}>
            <p className="font-semibold">Badges <span className="text-xs font-normal" style={{ color: '#a1a1aa' }}>{earned} of {badges.length} earned</span></p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {badges.map(b => (
                <div key={b.id} data-testid={`badge-${b.id}`} className="p-3"
                  style={{ background: '#0f0f11', border: `1px solid ${b.tier ? TIER_COLORS[b.tier] : '#27272a'}`, borderRadius: 14, opacity: b.tier ? 1 : 0.7 }}>
                  <p className="text-[12px] font-bold" style={{ color: TIER_COLORS[b.tier], letterSpacing: 1.5 }}>{b.tierName.toUpperCase()}</p>
                  <p className="text-sm font-semibold">{b.name}</p>
                  <p className="text-xs mt-1" style={{ color: '#a1a1aa' }}>
                    {b.next
                      ? `${Math.floor(b.value).toLocaleString()} / ${b.next.toLocaleString()} ${b.what}. Next: ${b.nextName}`
                      : `Maxed: ${Math.floor(b.value).toLocaleString()} ${b.what}`}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <p className="text-xs text-center pb-4" style={{ color: '#71717a' }}>
            XP: habit 10 · logged lift 15 · personal record 50 · every $10 saved 1 · note 5 · mood 2
          </p>
        </div>
      </div>
    </div>
  );
}
