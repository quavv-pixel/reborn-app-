// A one-time "how this tab works" card at the top of each tab. Three short
// steps, "Got it" hides it for good (per profile), "More help" opens the Guide.
import { Lightbulb, X } from 'lucide-react';
import { dimText } from './ui.jsx';
import { TAB_TIPS } from './guideContent.js';

export default function TabTip({ tab, onDismiss, onMore }) {
  const tip = TAB_TIPS[tab];
  if (!tip) return null;
  return (
    <div className="mb-3 p-3.5 relative" data-testid="tab-tip" role="note" aria-label={tip.title}
      style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent)', borderRadius: 14 }}>
      <button onClick={onDismiss} aria-label="Hide this tip" className="absolute top-2 right-2 p-1.5" style={dimText}><X size={15} /></button>
      <div className="flex items-center gap-2 mb-2 pr-6">
        <Lightbulb size={16} style={{ color: 'var(--accent)' }} />
        <span className="text-sm font-semibold">{tip.title}</span>
      </div>
      <ol className="space-y-1 mb-3">
        {tip.steps.map((s, i) => (
          <li key={s} className="flex gap-2 text-sm">
            <span className="flex-shrink-0 text-[11px] font-bold flex items-center justify-center" style={{ width: 18, height: 18, borderRadius: 999, background: 'var(--accent)', color: 'var(--on-accent)', marginTop: 1 }}>{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <button onClick={onDismiss} className="text-xs font-semibold px-3 py-1.5" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 999 }}>Got it</button>
        <button onClick={onMore} className="text-xs px-3 py-1.5" style={{ color: 'var(--accent)', border: '1px solid var(--accent)', borderRadius: 999, background: 'transparent' }}>More help</button>
      </div>
    </div>
  );
}
