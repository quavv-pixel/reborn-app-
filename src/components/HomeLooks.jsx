// The four looks of Home's first screen: Balloons (the default), Records, Gems and Buddies.
// Each one draws the same habits and the same Cobble, and marks a habit done through `onTap(id)`.
// A look only changes how things are drawn: no look has data or rules of its own.
//   items  [{ id, name, color, icon, on, skip, time, counted }]   already in today's order
//   cobble (className) => the character, as a button that opens Me
import { useLayoutEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Balloons, HabitIcon, Sunrise, skyTop } from './art.jsx';
import { balloonSpots, mixHex, trayColumns } from '../lib/life.js';
import { useDark } from '../lib/mode.js';
import { getAnimate, usePopWhenOn } from '../lib/motion.js';

export const LOOKS = [
  { id: 'balloons', name: 'Balloons', dots: ['#7a3b8f', '#ff8a4c', '#4fb8e8'] },
  { id: 'records', name: 'Records', dots: ['#ffc09c', '#ff8a4c', '#141216'] },
  { id: 'gems', name: 'Gems', dots: ['#0f6e72', '#a78bfa', '#56c98d'] },
  { id: 'buddies', name: 'Buddies', dots: ['#ffd9c2', '#f472a6', '#56c98d'] },
];
const INK = '#1d2233';
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const state = it => (it.on ? 'Done' : it.skip ? 'Skipped today' : it.when);

// The colour behind the top bar, so the bar and the scene are one picture.
export const lookTop = (look, { light, color, dark }) => (look === 'records' ? mixHex(color, 55, dark ? '#1b1030' : '#ffffff') : look === 'gems' ? '#0f6e72' : look === 'buddies' ? (dark ? '#2c2158' : '#ffd9c2') : skyTop(light, dark));

// Fills the screen from the top bar to the menu, whatever phone it is on.
export function FirstScreen({ children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current.closest('.app-scroll');
    if (!box) return undefined;
    const fit = () => ref.current && ref.current.style.setProperty('--view', `${box.clientHeight}px`);
    fit();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(fit); ro.observe(box);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className="first">{children}</div>;
}
const Head = ({ title, sub }) => <div className="look-head"><h1 data-testid="home-headline">{title}</h1>{sub && <p data-testid="home-sub">{sub}</p>}</div>;
const Count = ({ done, total }) => <p className="sr-only">{done}/{total} habits done today</p>;

function BalloonButton({ it, onTap }) {
  const ball = useRef(null), dark = useDark();
  usePopWhenOn(ball, it.on);
  return (
    <li>
      <button type="button" onClick={() => onTap(it.id)} aria-pressed={it.on} aria-label={`Done today: ${it.name}`} className="balloon-btn" style={{ opacity: it.skip && !it.on ? 0.6 : 1 }}>
        <span ref={ball} className={`ball${it.on ? ' full' : ''}${it.on && !getAnimate() ? ' tick-pop' : ''}`} style={{ background: it.on ? it.color : mixHex(it.color, dark ? 30 : 20, dark ? '#14142b' : '#ffffff'), borderColor: it.color }}>
          {it.on ? <Check size={26} strokeWidth={3.2} aria-hidden="true" /> : <HabitIcon name={it.icon} size={25} />}
        </span>
        <span className="name">{it.name}</span>
        {it.skip && !it.on && <span className="when">Skipped</span>}
      </button>
    </li>
  );
}
export function BalloonTray({ items, done, total, onTap, children }) {
  return (
    <section className="tray" data-testid="home-today" aria-label="Today’s habits">
      {children}
      <ul className="tray-grid" style={{ '--cols': trayColumns(items.map(i => i.name)) }}>{items.map(it => <BalloonButton key={it.id} it={it} onTap={onTap} />)}</ul>
      <Count done={done} total={total} />
    </section>
  );
}
function BalloonsLook({ items, done, total, light, title, sub, pal, cobble, onTap, children }) {
  const dark = useDark(), up = items.filter(i => i.counted), lift = total ? done / total : 0, left = total - done;
  return (
    <>
      <section className="scene flight" data-testid="home-hero">
        <Sunrise light={light} lift={lift} big />
        <Head title={title} sub={sub || (left ? `${plural(left, 'balloon')} to go. Lift ${pal} up.` : `${pal} made it to the ${dark ? 'moon' : 'sunshine'}.`)} />
        <div className="rig" data-lift={lift.toFixed(2)} style={{ '--lift': lift }}>
          {up.length > 0 && <Balloons items={up} spots={balloonSpots(up.length)} />}
          {cobble()}
        </div>
      </section>
      <BalloonTray items={items} done={done} total={total} onTap={onTap}>{children}</BalloonTray>
    </>
  );
}

function RecordsLook({ items, done, total, title, cobble, onTap, pal, cur, setCur, children }) {
  const n = items.length, it = items[cur], from = useRef(0), half = Math.floor((n - 1) / 2);
  const go = by => setCur((cur + by + n) % n);
  return (
    <>
      <section className="shelf" data-testid="home-hero" onTouchStart={e => { from.current = e.touches[0].clientX; }}
        onTouchEnd={e => { const d = e.changedTouches[0].clientX - from.current; if (Math.abs(d) > 45) go(d < 0 ? 1 : -1); }}>
        <h1 className="sr-only" data-testid="home-headline">{title}</h1>
        {items.map((r, i) => {
          const d = ((i - cur + half + n) % n) - half, far = Math.abs(d) > 1;
          return (
            <button key={r.id} type="button" tabIndex={-1} aria-hidden="true" onClick={() => setCur(i)} className={`rec${!d && r.on ? ' spin' : ''}`}
              style={{ '--d': r.color, zIndex: 3 - Math.abs(d), opacity: far ? 0 : 1, visibility: far ? 'hidden' : 'visible', transform: d ? `translateX(${Math.sign(d) * 166}px) translateZ(-120px) rotateY(${-Math.sign(d) * 62}deg)` : 'none' }}>
              <span className="disc" /><span className="lab"><HabitIcon name={r.icon} size={52} /></span>
            </button>
          );
        })}
        <div className={`dancer${it.on ? ' dance' : ''}`}>{cobble()}</div>
      </section>
      <section className="deck" data-testid="home-today" aria-label="Today’s habits">
        {children}
        <div className="now">
          <div className="min-w-0 flex-1" aria-live="polite"><h2 className="long-name">{it.name}</h2><p>{it.on ? `Done. ${pal}’s dancing.` : it.skip ? 'Skipped today. Your streak is safe.' : `${it.when ? `${it.when}. ` : ''}Press play when it’s done.`}</p></div>
          <button type="button" className="play" onClick={() => onTap(it.id)} aria-pressed={it.on} aria-label={`Done today: ${it.name}`} style={{ background: it.on ? '#fff' : it.color }}>
            {it.on ? <Check size={34} strokeWidth={3.2} aria-hidden="true" /> : <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.500Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>}
          </button>
        </div>
        <ul>{items.map((r, i) => <li key={r.id}><button type="button" onClick={() => setCur(i)} aria-current={i === cur || undefined}><i style={{ background: r.color }} /><span className="long-name flex-1">{r.name}</span><em>{state(r)}</em></button></li>)}</ul>
        <Count done={done} total={total} />
      </section>
    </>
  );
}

// A gem is eight sides of cut faces. Before the habit is done it's the same shape as a rough grey rock.
const around = (r, k, off) => { const t = ((k + off) / 8) * Math.PI * 2 - Math.PI / 2; return [50 + Math.cos(t) * r, 50 + Math.sin(t) * r]; };
const pts = list => list.map(p => p.map(v => v.toFixed(1)).join()).join(' ');
const CUT = [92, 60, 100, 78, 70, 88, 55, 82], ROUGH = [46, 38, 52, 34, 42, 30, 48, 36], EDGE = [47, 41, 46, 39, 47, 43, 45, 40], TOP = [25, 18, 27, 20];
function Gem({ color, on, seed }) {
  const out = EDGE.map((_, k) => around(on ? 46 : EDGE[(k + seed) % 8], k, 0.5)), inn = EDGE.map((_, k) => around(on ? 26 : TOP[(k + seed) % 4], k, on ? 0 : 0.3));
  const fill = (k, d) => { const v = (on ? CUT : ROUGH)[(k * 3 + d + seed) % 8]; return !on ? `hsl(250, 9%, ${v}%)` : v > 90 ? mixHex(color, 58) : v > 75 ? color : v > 65 ? mixHex(color, 82) : mixHex(color, 72, '#1b1030'); };
  return (
    <svg className="gem" viewBox="0 0 100 100" aria-hidden="true">
      {out.map((a, k) => { const b = out[(k + 1) % 8], i = inn[k], j = inn[(k + 1) % 8]; return <g key={k}><polygon points={pts([a, i, j])} fill={fill(k, 0)} /><polygon points={pts([a, b, j])} fill={fill(k, 4)} /></g>; })}
      <polygon points={pts(inn)} fill={on ? mixHex(color, 45) : 'hsl(250, 9%, 56%)'} />
      {on ? <path d="M36 42L46 32L52 34L38 52Z" fill="#fff" opacity=".8" /> : <path d="M38 30l8 12-6 9 9 12" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
const NUMBER = ['', 'The gem is yours!', 'Both gems!', 'All three gems!', 'All four gems!', 'All five gems!', 'All six gems!', 'All seven gems!', 'All eight gems!', 'All nine gems!'];
function GemsLook({ items, done, total, title, sub, pal, cobble, onTap, week, children }) {
  const size = Math.min(21, Math.floor(104 / Math.max(1, items.length)));
  return (
    <>
      <section className="split" data-testid="home-hero">
        <Head title={sub ? title : !done ? 'Time to dig!' : done === total ? NUMBER[total] || `All ${total} gems!` : `${plural(done, 'gem')} found`} sub={sub || (done === total ? `${pal} is so proud of you.` : 'Tap a rock when you’ve done it.')} />
        {cobble()}
      </section>
      <section className="mine" data-testid="home-today" aria-label="Today’s habits">
        {children}
        <ul data-small={items.length > 4 || undefined}>{items.map((it, i) => (
          <li key={it.id}><button type="button" onClick={() => onTap(it.id)} aria-pressed={it.on} aria-label={`Done today: ${it.name} ${state(it)}`} style={{ background: it.on ? mixHex(it.color, 34, '#06383d') : '#0a5055' }}>
            <span key={it.on} className={it.on ? 'gem-pop' : ''}><Gem color={it.color} on={it.on} seed={i} /></span><b className="long-name line-clamp-2">{it.name}</b>{' '}<small>{state(it)}</small>
          </button></li>))}</ul>
        <div className="haul" role="img" aria-label={`This week: ${week.map(d => `${d.name} ${d.ids.length}`).join(', ')}`}>
          {week.map(d => <div key={d.name} className={d.today ? 'now-day' : ''}><span>{d.name[0]}</span>{items.filter(i => d.ids.includes(i.id)).map(i => <svg key={i.id} width={size} height={size} viewBox="0 0 20 20"><path d="M6 1h8l5 5v8l-5 5H6l-5-5V6Z" fill={i.color} /><path d="M7.500 5h5L15 7.500v5L12.500 15h-5L5 12.500v-5Z" fill={mixHex(i.color, 45)} /></svg>)}</div>)}
        </div>
        <Count done={done} total={total} />
      </section>
    </>
  );
}

const Buddy = ({ color, on }) => (
  <svg className="buddy" viewBox="0 0 100 100" aria-hidden="true">
    <path d={on ? 'M50 3C60 3 64 15 74 17S97 22 97 38 88 54 90 66 82 92 67 91 54 97 45 96 24 97 18 84 10 66 6 54 4 30 18 24 38 3 50 3Z' : 'M50 14C76 14 95 34 95 60S78 92 50 92 5 86 5 60 24 14 50 14Z'} fill="#fff" />
    {on ? <><path d="M28 50q7-11 14 0M58 50q7-11 14 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" /><path d="M36 61h28q-2 17-14 17T36 61Z" fill={INK} /><path d="M42 73q8-6 16 0-3 5-8 5t-8-5Z" fill="#ff6b4a" /></>
      : <path d="M27 55h15M58 55h15M45 71h10" stroke={INK} strokeWidth="5" strokeLinecap="round" />}
    <circle cx="22" cy="64" r="5" fill={color} /><circle cx="78" cy="64" r="5" fill={color} />
  </svg>
);
function BuddiesLook({ items, done, total, title, sub, cobble, onTap, children }) {
  const left = total - done;
  return (
    <>
      <section className="split" data-testid="home-hero">
        <Head title={title} sub={sub || (left ? `${left} ${left === 1 ? 'is' : 'are'} still asleep. Tap to wake ${left === 1 ? 'it' : 'them'}.` : 'Everybody’s awake and happy.')} />
        {cobble()}
      </section>
      <section className="pile" data-testid="home-today" aria-label="Today’s habits">
        {children}
        <ul data-small={items.length > 4 || undefined}>{items.map(it => (
          <li key={it.id}><button type="button" onClick={() => onTap(it.id)} aria-pressed={it.on} aria-label={`Done today: ${it.name} ${it.on ? 'Done. Nice one!' : state(it)}`} className={it.on ? 'awake' : ''} style={{ background: it.color }}>
            <span className="min-w-0 flex-1"><b className="long-name line-clamp-2">{it.name}</b>{' '}<small>{it.on ? 'Done. Nice one!' : state(it)}</small></span><Buddy color={it.color} on={it.on} />
          </button></li>))}</ul>
        <Count done={done} total={total} />
      </section>
    </>
  );
}

const VIEW = { balloons: BalloonsLook, records: RecordsLook, gems: GemsLook, buddies: BuddiesLook };
export function HomeLook({ look, ...props }) { const View = VIEW[look]; return <FirstScreen><View {...props} /></FirstScreen>; }

// Pick a look (inside "Edit Home").
export function LookPicker({ look, setLook }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Home look" data-testid="home-looks">
      {LOOKS.map(l => (
        <button key={l.id} type="button" onClick={() => setLook(l.id)} aria-pressed={look === l.id} className="flex items-center gap-2.5 px-3 text-sm font-semibold text-left"
          style={{ minHeight: 48, borderRadius: 14, background: look === l.id ? 'var(--accent-soft)' : 'var(--field)', border: `2px solid ${look === l.id ? 'var(--accent)' : 'transparent'}`, color: 'var(--text)' }}>
          <span aria-hidden="true" className="flex">{l.dots.map((c, i) => <i key={c} style={{ width: 20, height: 20, borderRadius: 999, background: c, marginLeft: i ? -7 : 0, border: '2px solid var(--panel)' }} />)}</span>{l.name}
        </button>
      ))}
    </div>
  );
}

export function useRecord(items) {
  const [id, setId] = useState(() => (items.find(i => !i.on && !i.skip) || items[0] || {}).id);
  const at = Math.max(0, items.findIndex(i => i.id === id));
  return [at, i => setId(items[i].id)];
}
