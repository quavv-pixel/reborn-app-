// "Your week" on Home, as a recap you want to look at: one big gold number
// (days shown up, with a dot for each day), then workouts and money as small
// icon cards, then the best moment. Reveals with a quick staggered fade.
import { useEffect, useRef } from 'react';
import { Dumbbell, Share2, Sparkles, Wallet } from 'lucide-react';
import { Panel, dimText } from './ui.jsx';
import { countTo } from '../lib/motion.js';
import { fmtMoney } from '../lib/utils.js';

const dayName = (date, style) => new Date(date + 'T00:00:00').toLocaleDateString(undefined, { weekday: style });

function MiniStat({ icon: Icon, value, label, i, testid, zero = false }) {
  return (
    <div className="stagger flex items-center gap-3 p-3 min-w-0" style={{ '--i': i, background: 'var(--field)', borderRadius: 16 }} data-testid={testid}>
      <span className="w-10 h-10 flex items-center justify-center flex-shrink-0" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: 12, opacity: zero ? 0.6 : 1 }}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block font-bold-display truncate" style={{ fontSize: 22, lineHeight: 1.05, color: zero ? 'var(--dim)' : 'var(--text)' }}>{value}</span>
        <span className="block text-xs mt-0.5" style={dimText}>{label}</span>
      </span>
    </div>
  );
}

export default function WeekRecap({ week, shareProgress }) {
  const n = week.daysShown;
  const num = useRef(null);
  // The big number counts up from 0 (just shows the number with Reduce motion).
  useEffect(() => {
    const run = countTo(0, n, v => { if (num.current) num.current.textContent = String(Math.round(v)); });
    return () => { if (run && run.stop) run.stop(); };
  }, [n]);

  const perfect = n === 7;
  const dots = week.shown || [];
  const best = week.bestDay
    ? `Best day: ${dayName(week.bestDay, 'long')}${week.bestCount ? ` · ${week.bestCount} ${week.bestCount === 1 ? 'habit' : 'habits'} done` : ''}`
    : n > 0 ? 'Every day you show up counts.' : 'Tick a habit or log a workout and this fills in.';
  const dotsLabel = `Days shown up in the last 7 days: ${dots.map(d => `${dayName(d.date, 'short')} ${d.shown ? 'yes' : 'no'}`).join(', ')}`;

  return (
    <Panel title="Your last 7 days" right={n === 0 ? null : (
      <button onClick={shareProgress} className="flex items-center gap-1.5 text-sm font-semibold px-3" aria-label="Share your last 7 days"
        style={{ minHeight: 44, margin: '-6px 0', border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: 999 }}>
        <Share2 size={14} aria-hidden="true" /> Share
      </button>
    )}>
      <div data-testid="week-summary">
        {/* 1. The big one */}
        <div className="stagger p-4 text-center" data-testid="week-days-shown"
          style={{ '--i': 0, borderRadius: 20, border: '1px solid var(--accent)', background: 'linear-gradient(160deg, var(--accent-soft) 0%, var(--panel) 80%)', boxShadow: n > 0 ? '0 0 12px var(--glow)' : 'none' }}>
          <div className="flex items-baseline justify-center gap-1.5">
            <span ref={num} className="gold-text font-black-display" style={{ fontSize: 64, paddingBottom: 6 }}>{n}</span>
            <span className="font-bold-display" style={{ fontSize: 24, color: 'var(--dim)' }}>/ 7</span>
          </div>
          <p className="text-sm font-bold uppercase" style={{ letterSpacing: '0.16em', color: 'var(--text)' }}>
            days shown up{perfect ? ' · perfect week' : ''}
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--dim)' }}>in the last 7 days, up to today</p>
          <div className="flex justify-between mt-4 mx-auto" role="img" aria-label={dotsLabel} style={{ maxWidth: 280 }}>
            {dots.map((d, i) => (
              <span key={d.date} className="flex flex-col items-center gap-1.5" aria-hidden="true">
                <span className="flex items-center justify-center text-xs font-bold"
                  style={{ width: 28, height: 28, borderRadius: 999, background: d.shown ? 'var(--accent)' : 'transparent', color: 'var(--on-accent)', border: `1.5px solid ${d.shown ? 'var(--accent)' : 'var(--border)'}`, boxShadow: d.shown && i === dots.length - 1 ? '0 0 10px var(--glow)' : 'none' }}>
                  {d.shown ? '✓' : ''}
                </span>
                <span className="text-[12px] font-semibold" style={{ color: i === dots.length - 1 ? 'var(--text)' : 'var(--dim)' }}>{dayName(d.date, 'narrow')}</span>
              </span>
            ))}
          </div>
        </div>

        {/* 2. Workouts and money */}
        <div className="grid grid-cols-2 gap-2 mt-2">
          <MiniStat i={1} icon={Dumbbell} value={week.workouts} zero={!week.workouts} label={week.workouts === 1 ? 'gym day' : 'gym days'} testid="week-workouts" />
          <MiniStat i={2} icon={Wallet} value={fmtMoney(week.saved)} zero={!week.saved} label="saved" testid="week-saved" />
        </div>

        {/* 3. Best moment */}
        <p className="stagger flex items-start gap-2 text-sm mt-3" style={{ '--i': 3, color: 'var(--text)' }} data-testid="week-best">
          <Sparkles size={16} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <span>{best}</span>
        </p>
      </div>
    </Panel>
  );
}
