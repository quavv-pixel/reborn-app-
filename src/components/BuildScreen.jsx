// The "Real-Life Build" screen: a full-screen page that slides over the app
// when you tap the OVR badge in the header. It only reads your data; closing
// it puts you back exactly where you were.
import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';


const TIER_COLORS = ['#6b7280', '#cd7f32', '#c0c7d1', '#e8c547', '#b9f227'];

function StatBar({ code, name, how, value }) {
  return (
    <div data-testid={`stat-${code}`}>
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold" style={{ color: '#f4f4f5' }}>
          <span style={{ color: '#b9f227', letterSpacing: 1 }}>{code}</span> {name}
        </span>
        <span className="text-lg font-bold" style={{ color: value >= 80 ? '#b9f227' : '#f4f4f5' }}>{value}</span>
      </div>
      <div style={{ height: 6, background: '#27272a', borderRadius: 999, overflow: 'hidden', marginTop: 4 }}>
        <div style={{ width: `${value}%`, height: '100%', background: value >= 80 ? '#b9f227' : value >= 60 ? '#a3a3a3' : '#52525b', borderRadius: 999 }} />
      </div>
      <p className="text-xs mt-1" style={{ color: '#a1a1aa' }}>{how}</p>
    </div>
  );
}

export default function BuildScreen({ build, profile, onClose }) {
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
        <span className="text-sm font-bold" style={{ letterSpacing: 3, color: '#b9f227' }}>MY BUILD</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto" style={{ overscrollBehavior: 'contain', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="max-w-md mx-auto px-4 py-4 space-y-4">
          {/* Player card */}
          <section className="p-4" style={{ background: 'linear-gradient(160deg, #18181b, #0f0f11)', border: '1px solid #27272a', borderRadius: 20 }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-2xl font-bold truncate">{profile}</p>
                <p className="text-sm" style={{ color: '#b9f227' }} data-testid="build-archetype">{archetype}</p>
                <p className="text-xs mt-2" style={{ color: '#a1a1aa' }}>Level {level} · {xp.toLocaleString()} XP</p>
              </div>
              <div className="text-center px-3 py-2" style={{ background: '#b9f227', color: '#0b0b0d', borderRadius: 14, minWidth: 76 }}>
                <p className="text-3xl font-black leading-none" data-testid="build-ovr">{ovr}</p>
                <p className="text-[10px] font-bold" style={{ letterSpacing: 2 }}>OVR</p>
              </div>
            </div>
            <p className="text-xs mt-2" data-testid="build-change"
              style={{ color: change > 0 ? '#b9f227' : change < 0 ? '#f87171' : '#a1a1aa' }}>
              {change > 0 ? `▲ +${change} this week` : change < 0 ? `▼ ${change} this week. Slacking lowers your stats, so get back in.` : 'Same as last week'}
            </p>
            <div className="mt-3">
              <div style={{ height: 8, background: '#27272a', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${levelPct}%`, height: '100%', background: '#b9f227' }} />
              </div>
              <p className="text-xs mt-1" style={{ color: '#a1a1aa' }}>{toNext.toLocaleString()} XP to level {level + 1}</p>
            </div>
          </section>

          {/* Stats */}
          <section className="p-4 space-y-4" style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: 20 }}>
            <div>
              <p className="font-semibold">Attributes</p>
              <p className="text-xs" style={{ color: '#a1a1aa' }}>Based on your last few weeks. Show up and they go up; slack and they slowly drop.</p>
            </div>
            {stats.map(s => <StatBar key={s.code} {...s} />)}
          </section>

          {/* Badges */}
          <section className="p-4" style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: 20 }}>
            <p className="font-semibold">Badges <span className="text-xs font-normal" style={{ color: '#a1a1aa' }}>{earned} of {badges.length} earned</span></p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {badges.map(b => (
                <div key={b.id} data-testid={`badge-${b.id}`} className="p-3"
                  style={{ background: '#0f0f11', border: `1px solid ${b.tier ? TIER_COLORS[b.tier] : '#27272a'}`, borderRadius: 14, opacity: b.tier ? 1 : 0.7 }}>
                  <p className="text-[10px] font-bold" style={{ color: TIER_COLORS[b.tier], letterSpacing: 1.5 }}>{b.tierName.toUpperCase()}</p>
                  <p className="text-sm font-semibold">{b.name}</p>
                  <p className="text-xs mt-1" style={{ color: '#a1a1aa' }}>
                    {b.next
                      ? `${Math.floor(b.value).toLocaleString()} / ${b.next.toLocaleString()} ${b.what} for ${b.nextName}`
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
