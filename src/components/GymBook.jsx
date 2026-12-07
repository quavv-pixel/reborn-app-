// The Gym book: a searchable, illustrated guide to 302 exercises. Tap one to
// see it move (three frames on a loop) and log it straight into "Log a set".
import { useEffect, useMemo, useState } from 'react';
import { MUSCLE_GROUPS, MONO, RADIUS_SM } from '../lib/constants.js';
import { ATTRIBUTION, TYPE_LABEL, frameUrl, loadCatalog, normName, searchBook } from '../lib/gymBook.js';
import { dimText, inputStyle } from './ui.jsx';

// Loads the catalog once; every caller shares the same copy.
export function useGymBook() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    loadCatalog().then(c => { if (live) setCatalog(c); }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, []);
  return { catalog, error };
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// One exercise drawing. The SVGs are white shapes on transparent, so they're
// used as a mask and filled with the theme's text color: dark ink in light
// mode, light ink in dark mode. `animate` steps 1 → 2 → 3 → 2 → 1 …
export function ExerciseFigure({ slug, size = 160, animate = false, frame = 1, label }) {
  const [step, setStep] = useState(0);
  const loop = [1, 2, 3, 2];
  useEffect(() => {
    if (!animate || prefersReducedMotion()) return undefined;
    const t = setInterval(() => setStep(s => (s + 1) % loop.length), 650);
    return () => clearInterval(t);
  }, [animate, slug]);
  const n = animate && !prefersReducedMotion() ? loop[step] : frame;
  const url = `url("${frameUrl(slug, n)}")`;
  return (
    <div role="img" aria-label={label || slug} style={{
      width: size, height: size, flexShrink: 0,
      background: 'var(--text)',
      WebkitMaskImage: url, maskImage: url,
      WebkitMaskSize: 'contain', maskSize: 'contain',
      WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
      WebkitMaskPosition: 'center', maskPosition: 'center',
    }} />
  );
}

const PAGE = 24;

export default function GymBook({ onPick, workouts = [], favorites = [], onToggleFavorite }) {
  const { catalog, error } = useGymBook();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [equipment, setEquipment] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(null); // slug of the exercise being viewed

  const equipmentList = useMemo(
    () => [...new Set((catalog || []).map(e => e.equipment))].sort(),
    [catalog],
  );
  // "⭐ Mine": exercises you saved or have logged before.
  const mineSet = useMemo(() => new Set([...favorites, ...workouts.map(w => w.exercise)].map(normName)), [favorites, workouts]);
  const isFav = e => favorites.some(f => normName(f) === normName(e.name));
  const results = useMemo(() => {
    const list = searchBook(catalog, { query, group: group === 'mine' ? '' : group, equipment });
    return group === 'mine' ? list.filter(e => mineSet.has(normName(e.name))) : list;
  }, [catalog, query, group, equipment, mineSet]);
  useEffect(() => { setShown(PAGE); }, [query, group, equipment]);

  if (error) return <p className="text-sm" style={dimText}>The Gym book couldn't load. Check your connection and reopen the tab.</p>;
  if (!catalog) return <p className="text-sm" style={dimText}>Opening the Gym book…</p>;

  const current = open && catalog.find(e => e.slug === open);
  if (current) {
    const mine = workouts.filter(w => normName(w.exercise) === normName(current.name));
    const best = mine.reduce((m, w) => Math.max(m, parseFloat(w.weight) || 0), 0);
    return (
      <div data-testid="gym-book-detail">
        <button onClick={() => setOpen(null)} className="text-xs mb-2" style={{ color: 'var(--accent)' }}>← Back to the book</button>
        <div className="flex flex-col items-center p-3 mb-3" style={{ background: 'var(--field)', borderRadius: RADIUS_SM }}>
          <ExerciseFigure slug={current.slug} size={220} animate label={`${current.name} illustration`} />
          <div className="flex gap-2 mt-2">
            {[1, 2, 3].map(n => <ExerciseFigure key={n} slug={current.slug} size={56} frame={n} label={`${current.name} step ${n}`} />)}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">{current.name}</h3>
          {onToggleFavorite && (
            <button onClick={() => onToggleFavorite(current.name)} aria-pressed={isFav(current)} className="text-xs px-3 py-1.5 whitespace-nowrap"
              style={{ borderRadius: 999, border: '1px solid var(--accent)', background: isFav(current) ? 'var(--accent)' : 'transparent', color: isFav(current) ? 'var(--on-accent)' : 'var(--accent)' }}>
              {isFav(current) ? '⭐ Saved' : '☆ Save'}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5 my-2">
          <Tag accent>{current.muscle}</Tag>
          {(current.also || []).map(m => <Tag key={m}>{m}</Tag>)}
          <Tag>{current.equipment}</Tag>
          <Tag>{TYPE_LABEL[current.type] || current.type}</Tag>
          {current.stretch && <Tag>Stretch</Tag>}
        </div>
        <p className="text-xs mb-3" style={dimText}>
          {mine.length
            ? `You've logged this ${mine.length} time${mine.length === 1 ? '' : 's'}${best ? ` — best ${best} lb` : ''}.`
            : "You haven't logged this one yet."}
        </p>
        <button onClick={() => { onPick(current); setOpen(null); }} className="w-full text-sm font-semibold py-2.5"
          style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: RADIUS_SM }}>
          Log this exercise
        </button>
        <Credit source={current.source} />
      </div>
    );
  }

  return (
    <div data-testid="gym-book">
      <input type="search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder={`Search ${catalog.length} exercises…`} aria-label="Search the Gym book"
        className="w-full text-sm px-3 py-2 mb-2 focus:outline-none" style={inputStyle} />
      <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Gym book muscle groups">
        {['', 'mine', ...MUSCLE_GROUPS].map(mg => (
          <button key={mg || 'all'} onClick={() => setGroup(mg)} aria-pressed={group === mg}
            className="text-xs px-2.5 py-1"
            style={{
              border: `1px solid ${group === mg ? 'var(--accent)' : 'var(--border)'}`,
              background: group === mg ? 'var(--accent-soft)' : 'transparent',
              color: group === mg ? 'var(--accent)' : 'var(--dim)',
            }}>{mg === 'mine' ? '⭐ Mine' : mg || 'All'}</button>
        ))}
      </div>
      <select value={equipment} onChange={e => setEquipment(e.target.value)} aria-label="Equipment"
        className="w-full text-sm px-3 py-2 mb-3 focus:outline-none" style={inputStyle}>
        <option value="">Any equipment</option>
        {equipmentList.map(eq => <option key={eq} value={eq}>{eq}</option>)}
      </select>
      <p className="text-xs mb-2" style={{ fontFamily: MONO, ...dimText }}>{results.length} exercise{results.length === 1 ? '' : 's'}</p>
      {results.length === 0 ? (
        <p className="text-sm" style={dimText}>{group === 'mine' ? 'Nothing saved yet. Open an exercise and tap ☆ Save.' : 'Nothing matches. Try fewer words or another muscle group.'}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 max-h-[28rem] overflow-y-auto">
          {results.slice(0, shown).map(e => (
            <button key={e.slug} onClick={() => setOpen(e.slug)} data-slug={e.slug}
              className="flex flex-col items-center p-2 text-center"
              style={{ background: 'var(--field)', border: '1px solid var(--border)', borderRadius: RADIUS_SM }}>
              <ExerciseFigure slug={e.slug} size={72} label={e.name} />
              <span className="text-xs mt-1 leading-tight">{isFav(e) ? '⭐ ' : ''}{e.name}</span>
              <span className="text-[10px] mt-0.5" style={dimText}>{e.muscle}</span>
            </button>
          ))}
        </div>
      )}
      {results.length > shown && (
        <button onClick={() => setShown(s => s + PAGE)} className="w-full text-xs mt-2 py-2"
          style={{ border: '1px solid var(--border)', color: 'var(--accent)', borderRadius: RADIUS_SM }}>
          Show more ({results.length - shown} left)
        </button>
      )}
      <Credit />
    </div>
  );
}

function Tag({ children, accent }) {
  return (
    <span className="text-[11px] px-2 py-0.5" style={{
      fontFamily: MONO, borderRadius: 999,
      border: `1px solid ${accent ? 'var(--accent)' : 'var(--border)'}`,
      color: accent ? 'var(--accent)' : 'var(--dim)',
    }}>{children}</span>
  );
}

export function Credit({ source }) {
  return (
    <p className="text-[10px] mt-3" style={dimText}>
      {ATTRIBUTION.text} · <a href={ATTRIBUTION.licenseUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{ATTRIBUTION.license}</a>
      {' · '}<a href={source || ATTRIBUTION.sourceUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>source</a>
    </p>
  );
}
