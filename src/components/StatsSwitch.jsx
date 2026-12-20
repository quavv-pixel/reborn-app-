// "Share anonymous usage counts" switch (plan #6). Only shown when the owner
// has set up the stats tool (a VITE_UMAMI_WEBSITE_ID at build time); with no
// key there's nothing to switch, so it stays hidden.
import { useState } from 'react';
import { setStatsEnabled, statsAvailable, statsEnabled } from '../stats.js';

export default function StatsSwitch() {
  const [on, setOn] = useState(() => statsEnabled());
  if (!statsAvailable()) return null;
  const flip = () => { setStatsEnabled(!on); setOn(!on); };
  return (
    <div className="mt-4 p-3 text-xs" style={{ background: 'var(--field)', borderRadius: 12, color: 'var(--dim)' }} data-testid="stats-switch">
      <label className="flex items-center justify-between gap-3" style={{ minHeight: 44 }}>
        <span style={{ color: 'var(--text)', fontSize: 14 }}>Share anonymous usage counts</span>
        <button type="button" role="switch" aria-checked={on} onClick={flip} aria-label="Share anonymous usage counts"
          style={{ width: 48, height: 28, borderRadius: 999, background: on ? 'var(--accent)' : 'var(--border)', position: 'relative', flexShrink: 0 }}>
          <span aria-hidden="true" style={{ position: 'absolute', top: 3, left: on ? 23 : 3, width: 22, height: 22, borderRadius: 999, background: 'var(--bg)', transition: 'left .15s' }} />
        </button>
      </label>
      <p className="mt-1">Only counts like “the app was opened” or “a first habit was ticked”. Never names, habits, notes or amounts.</p>
    </div>
  );
}
