// Pick how Home looks and what it shows. In "Edit Home" and in Settings.
import { HOME_PARTS, LOOKS, useHomeHidden, useHomeLook } from '../lib/homePrefs.js';
import { dimText } from './ui.jsx';

export default function HomeOptions({ profile }) {
  const [look, setLook] = useHomeLook(profile), [hidden, toggle] = useHomeHidden(profile);
  return (
    <>
      <p className="text-sm font-semibold mb-2">Home look</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Home look" data-testid="home-looks">
        {LOOKS.map(l => (
          <button key={l.id} type="button" onClick={() => setLook(l.id)} aria-pressed={look === l.id} className="flex items-center gap-2.5 px-3 text-sm font-semibold text-left"
            style={{ minHeight: 48, borderRadius: 14, background: look === l.id ? 'var(--accent-soft)' : 'var(--field)', border: `2px solid ${look === l.id ? 'var(--accent)' : 'transparent'}`, color: 'var(--text)' }}>
            <span aria-hidden="true" className="flex">{l.dots.map((c, i) => <i key={c} style={{ width: 20, height: 20, borderRadius: 999, background: c, marginLeft: i ? -7 : 0, border: '2px solid var(--panel)' }} />)}</span>{l.name}
          </button>
        ))}
      </div>
      <p className="text-sm font-semibold mt-4">Show on Home</p>
      <p className="text-xs mt-0.5 mb-3" style={dimText}>Turn off what you don't use. Your greeting and habits always stay.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Show on Home">
        {HOME_PARTS.map(([part, label]) => {
          const on = !hidden.includes(part);
          return (
            <button key={part} type="button" onClick={() => toggle(part)} aria-pressed={on} className="text-sm px-3.5"
              style={{ minHeight: 44, borderRadius: 999, border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent-soft)' : 'transparent', color: on ? 'var(--accent)' : 'var(--dim)' }}>
              {on ? '✓ ' : ''}{label}
            </button>
          );
        })}
      </div>
    </>
  );
}
