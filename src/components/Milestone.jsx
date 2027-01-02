// The full-screen "you showed up" moment for Day 7, 30 and 100.
// Black screen, a gold glow rising behind a big bouncing number, gold confetti.
// Tap "Keep going" (or press Escape) to close. All motion is plain CSS (see
// "Celebration kit" in index.css) and is off for people who chose "Reduce motion".
import { useEffect, useRef } from 'react';
import { Share2 } from 'lucide-react';
import { celebrate } from '../lib/confetti.js';
import { milestoneCopy } from '../lib/milestones.js';
import { healedCracks, stageFor } from '../lib/life.js';
import { Mended } from './Mended.jsx';

export default function Milestone({ day, firstName, onClose, onShare }) {
  const copy = milestoneCopy(day, firstName);
  const closeBtn = useRef(null);
  const root = useRef(null);

  useEffect(() => {
    celebrate({ count: 80, originY: 0.3, gold: true, zIndex: 80 });   // above the milestone screen (70)
    if (closeBtn.current) closeBtn.current.focus();
  }, []);

  // Escape closes; Tab stays on the two buttons (this is a modal screen).
  function onKeyDown(e) {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
    if (e.key !== 'Tab' || !root.current) return;
    const btns = [...root.current.querySelectorAll('button')];
    if (!btns.length) return;
    const first = btns[0], last = btns[btns.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  return (
    <div ref={root} className="milestone-screen" role="dialog" aria-modal="true" aria-label={copy.aria} data-testid="milestone" data-full-screen onKeyDown={onKeyDown}>
      <div className="relative flex flex-col items-center w-full" style={{ maxWidth: 340 }}>
        {/* The halo behind the number. */}
        <div aria-hidden="true" className="glow-halo absolute" style={{ top: 28, width: 300, height: 300, borderRadius: 999, background: 'radial-gradient(circle, var(--glow-strong) 0%, var(--glow-soft) 50%, transparent 72%)' }} />

        <div className="relative" style={{ width: 168 }}><Mended stage={stageFor(day).id} gold={healedCracks(day)} mood="happy" className="arrive" /></div>
        <p className="stagger relative text-sm font-bold uppercase mt-2" style={{ '--i': 0, color: 'var(--accent)', letterSpacing: '0.18em' }}>{copy.kicker}</p>

        <div className="bounce-in relative gold-text font-black-display" data-testid="milestone-number"
          style={{ fontSize: 'clamp(72px, 24vw, 104px)', margin: '12px 0 4px', paddingBottom: 6, filter: 'drop-shadow(0 0 18px var(--glow))' }}>
          {day}
        </div>
        <p className="stagger relative text-sm font-bold uppercase" style={{ '--i': 2, color: 'var(--text)', letterSpacing: '0.22em' }}>days shown up</p>

        <h2 className="stagger relative font-bold-display mt-3" style={{ '--i': 3, fontSize: 30, lineHeight: 1.1, color: 'var(--text)' }}>
          {copy.title}
        </h2>
        <p className="stagger relative mt-3" style={{ '--i': 4, fontSize: 16, lineHeight: 1.5, color: 'var(--dim)' }}>
          {copy.text}
        </p>

        <div className="stagger relative w-full flex flex-col gap-2 mt-6" style={{ '--i': 5 }}>
          <button ref={closeBtn} type="button" onClick={onClose} data-testid="milestone-close" className="w-full font-bold"
            style={{ minHeight: 52, borderRadius: 16, fontSize: 17, background: 'var(--accent)', color: 'var(--on-accent)', boxShadow: '0 0 12px var(--glow)' }}>
            Keep going
          </button>
          {onShare && (
            <button type="button" onClick={onShare} className="w-full font-semibold inline-flex items-center justify-center gap-2"
              style={{ minHeight: 48, borderRadius: 16, fontSize: 16, background: 'transparent', color: 'var(--accent)', border: '1px solid var(--accent)' }}>
              <Share2 size={16} aria-hidden="true" /> Share this
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
