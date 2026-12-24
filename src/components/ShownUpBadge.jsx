// "27 shown up": the number of days you have shown up (a habit or a workout),
// in gold, with a thin rail along the bottom that fills toward the next
// milestone (Day 7 / 30 / 100 / 365). The number never goes down, even after a
// bad week. Same tile shape as the streak flame next to it.
import { useRef } from 'react';
import { milestoneProgress } from '../lib/milestones.js';
import { useBumpWhenUp } from '../lib/motion.js';

export default function ShownUpBadge({ count = 0 }) {
  const num = useRef(null);
  useBumpWhenUp(num, count);
  const { next, pct, toGo } = milestoneProgress(count);
  const sub = next ? `${toGo} more ${toGo === 1 ? 'day' : 'days'} to Day ${next}` : 'Every day counts';
  const label = `${count} ${count === 1 ? 'day' : 'days'} shown up. ${next ? `${toGo} more to Day ${next}.` : 'Every day counts.'}`;
  return (
    <div className="relative overflow-hidden min-w-0 px-3 pt-2 pb-3" data-testid="shown-up" role="img" aria-label={label}
      style={{ borderRadius: 14, minHeight: 72, border: '1px solid var(--border)', background: 'var(--field)' }}>
      <span className="block leading-none" aria-hidden="true">
        <span ref={num} className="inline-block gold-text font-black-display" style={{ fontSize: 30, paddingBottom: 2 }}>{count}</span>
      </span>
      <span className="block text-[12px] font-bold uppercase mt-1.5" aria-hidden="true" style={{ color: 'var(--text)', letterSpacing: '0.1em' }}>{count === 1 ? 'Day' : 'Days'} shown up</span>
      <span className="block text-[12px] font-semibold mt-0.5" aria-hidden="true" style={{ color: 'var(--dim)' }}>{sub}</span>
      {/* The rail */}
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0" style={{ height: 4, background: 'var(--border)' }}>
        <span data-testid="shown-up-rail" className="block h-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, var(--gold-deep), var(--accent), var(--gold-light))', transition: 'width .4s ease' }} />
      </span>
    </div>
  );
}
