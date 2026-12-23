// The "Bounced back" toast: shows when you show up again after a missed day.
// It flips in with a quick pop (1 -> .8 -> 1.2 -> 1, half a second), stays for
// about 4.5 seconds, and closes when tapped. Quiet about the miss, loud about the return.
import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { BOUNCE_TEXT, BOUNCE_TITLE } from '../lib/comeback.js';

export default function BounceToast({ onClose }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => { const t = setTimeout(() => close.current(), 4500); return () => clearTimeout(t); }, []);
  return (
    <div className="fixed inset-x-0 z-50 flex justify-center px-4" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 64px)' }}>
      <button type="button" onClick={onClose} role="status" data-testid="bounce-toast" aria-label={`${BOUNCE_TITLE}. ${BOUNCE_TEXT} Tap to close.`}
        className="flip-pop flex items-center gap-3 text-left px-4 py-3 w-full"
        style={{ maxWidth: 340, minHeight: 64, borderRadius: 20, background: 'var(--panel)', border: '1.5px solid var(--accent)', boxShadow: '0 0 12px var(--glow), 0 6px 24px rgba(0,0,0,.35)', color: 'var(--text)' }}>
        <span className="flame-orb" aria-hidden="true"><RotateCcw size={18} strokeWidth={2.5} /></span>
        <span className="min-w-0">
          <span className="block font-bold-display gold-text" style={{ fontSize: 20, lineHeight: 1.1 }}>{BOUNCE_TITLE}</span>
          <span className="block text-sm mt-0.5" style={{ color: 'var(--text)' }}>{BOUNCE_TEXT}</span>
        </span>
      </button>
    </div>
  );
}
