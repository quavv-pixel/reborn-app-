// Home's streak flame, as a glowing gold tile: the flame and the current streak
// in heavy type, "DAY STREAK" under it, and a tiny BEST label. It sits beside
// the "shown up" tile and has the same shape. Shows nothing until there is a streak.
import { useRef } from 'react';
import { Flame } from 'lucide-react';
import { streakWords } from '../lib/firstwin.js';
import { useBumpWhenUp } from '../lib/motion.js';

export default function StreakFlame({ current = 0, best = 0 }) {
  const num = useRef(null);
  useBumpWhenUp(num, current);
  const { showFlame, bestText, label } = streakWords(current, best, 'days');
  if (!showFlame) return null;
  return (
    <div className="min-w-0 px-3 py-2" data-testid="home-streak" role="img" aria-label={label}
      style={{ borderRadius: 14, minHeight: 72, border: '1px solid var(--accent)', background: 'var(--accent-soft)', boxShadow: '0 0 12px var(--glow)' }}>
      <span className="flex items-center gap-1.5 leading-none" aria-hidden="true">
        <Flame size={24} fill="currentColor" strokeWidth={1.5} style={{ color: 'var(--accent)', filter: 'drop-shadow(0 0 6px var(--glow))', flexShrink: 0 }} />
        <span ref={num} className="inline-block gold-text font-black-display" style={{ fontSize: 30, paddingBottom: 2 }}>{current}</span>
      </span>
      <span className="block text-[12px] font-bold uppercase mt-1.5" aria-hidden="true" style={{ color: 'var(--text)', letterSpacing: '0.1em' }}>Day streak</span>
      {bestText && <span className="block text-[12px] font-bold uppercase mt-0.5" aria-hidden="true" style={{ color: 'var(--accent)', letterSpacing: '0.1em' }}>{bestText}</span>}
    </div>
  );
}
