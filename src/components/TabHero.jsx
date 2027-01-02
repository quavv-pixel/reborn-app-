// The bright scene at the top of Gym, Routine and Notes: a big headline, with the character beside it.
import { healedCracks, stageFor } from '../lib/life.js';
import { Mended } from './Mended.jsx';

const Barbell = () => (
  <svg className="barbell" viewBox="0 0 200 64" aria-hidden="true">
    <rect x="8" y="28" width="184" height="8" rx="4" fill="#5b6478" />
    {[[14, '#4fb8e8', 14], [32, '#f472a6', 6], [154, '#f472a6', 6], [172, '#4fb8e8', 14]].map(([x, c, y]) => <rect key={x} x={x} y={y} width="14" height={64 - y * 2} rx="6" fill={c} />)}
  </svg>
);
const Pencil = () => (
  <svg className="pencil" viewBox="0 0 30 110" aria-hidden="true">
    <rect x="5" y="4" width="20" height="18" rx="6" fill="#ff6b4a" /><rect x="5" y="16" width="20" height="8" fill="#dfe4f0" />
    <path d="M5 24h20v54H5Z" fill="#4fb8e8" /><path d="M18 24h7v54h-7Z" fill="#2f97c9" /><path d="M5 78h20L15 106Z" fill="#ffe3c4" /><path d="M11.500 96h7L15 106Z" fill="#1d2233" />
  </svg>
);

export default function TabHero({ tab, title, sub, shownUp = 0, happy, children }) {
  return (
    <section className={`hero split hero-${tab}`} data-testid="tab-hero">
      <div className="look-head"><h1>{title}</h1><p>{sub}</p>{children}</div>
      <div className={`cobble${happy ? ' cheer' : ''}${shownUp ? '' : ' resting'}`} aria-hidden="true">
        {tab === 'gym' && <Barbell />}
        <Mended stage={stageFor(shownUp).id} gold={healedCracks(shownUp)} mood={happy ? 'happy' : 'awake'} />
        {tab === 'notes' && <Pencil />}
      </div>
    </section>
  );
}
