// A one-time card the first time the OVR badge changes (this used to be a slide
// in the welcome tour). "Got it" hides it for good, per profile.
import { dimText } from './ui.jsx';

export default function OvrTip({ onDismiss }) {
  return (
    <div className="mb-3 p-3.5" data-testid="ovr-tip" role="note" aria-label="That’s your OVR"
      style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent)', borderRadius: 14 }}>
      <div className="text-sm font-semibold mb-1">That’s your OVR</div>
      <p className="text-sm mb-3" style={dimText}>An overall score from 1 to 99. It rises when you show up. Tap it to see what moves each stat.</p>
      <div className="flex gap-2">
        <button onClick={onDismiss} className="text-xs font-semibold px-4" style={{ minHeight: 44, background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 999 }}>Got it</button>
      </div>
    </div>
  );
}
