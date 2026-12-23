// Home's streak flame: a gold, glowing badge with the current streak in heavy
// type and a tiny BEST label under it. Shows nothing until there is a streak.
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
    <div className="flex items-center gap-2.5" data-testid="home-streak" role="img" aria-label={label}>
      <span className="flame-orb" aria-hidden="true"><Flame size={20} fill="currentColor" strokeWidth={1.5} /></span>
      <span className="min-w-0 leading-none" aria-hidden="true">
        <span className="flex items-baseline gap-1">
          <span ref={num} className="inline-block gold-text font-black-display" style={{ fontSize: 26, paddingBottom: 2 }}>{current}</span>
          <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>day streak</span>
        </span>
        {bestText && <span className="block text-[11px] font-bold uppercase mt-1" style={{ color: 'var(--accent)', letterSpacing: '0.12em' }}>{bestText}</span>}
      </span>
    </div>
  );
}
