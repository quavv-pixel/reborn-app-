// Every drawing in the app except the character (see Mended.jsx). Plain SVG, drawn for Trackrise, so it stays sharp, small and works offline.
import { BedDouble, BookOpen, Dumbbell, Footprints, GlassWater, HeartHandshake, Leaf, PencilLine, PersonStanding, PiggyBank, Salad, Smartphone, Sparkles, SprayCan } from 'lucide-react';
import { Mended } from './Mended.jsx';

const ICON = { water: GlassWater, walk: Footprints, book: BookOpen, gym: Dumbbell, stretch: PersonStanding, phone: Smartphone, bed: BedDouble, calm: Leaf, food: Salad, write: PencilLine, money: PiggyBank, people: HeartHandshake, clean: SprayCan, spark: Sparkles };

export const HabitIcon = ({ name, size = 24 }) => { const I = ICON[name]; return <I size={size} strokeWidth={2.3} aria-hidden="true" />; };

// The sky behind Cobble. `light` runs from 0 (night) to 1 (the day is done: a bright blue day).
// `lift` also runs from 0 to 1: the mountains sink away as the balloons carry Cobble up.
// `big` is Home's tall scene: a larger sun that climbs the whole sky.
// SKY_TOPS are the top colours of .sky0 to .sky4 in index.css: the top bar wears the same one.
export const SKY_TOPS = ['#241a4d', '#4a2a78', '#7a3b8f', '#a8407a', '#1a68b8'];
const NIGHT_TOPS = ['#14103a', '#27185a', '#43215f', '#5c2668', '#16307a'];   // the same skies in dark mode
export const skyTop = (light, dark) => (dark ? NIGHT_TOPS : SKY_TOPS)[skyStep(light)];
export const skyStep = light => (light >= 1 ? 4 : light >= 0.75 ? 3 : light >= 0.5 ? 2 : light > 0 ? 1 : 0);
export function Sunrise({ light, lift = 0, big = false }) {
  const step = skyStep(light);
  return (
    <div className="sunrise" aria-hidden="true" data-light={light.toFixed(2)}>
      {[0, 1, 2, 3, 4].map(i => <div key={i} className={`sky sky${i}`} style={{ opacity: i <= step ? 1 : 0 }} />)}
      {big && <div className="big-sun" style={{ top: `${44 + (1 - light) * 46}%` }} />}
      <svg viewBox="0 0 390 330">
        <g fill="#fff" className="stars" style={{ opacity: 1 - light, transition: 'opacity .8s' }}>{[[30, 40], [86, 118], [142, 34], [208, 92], [262, 28], [318, 104], [362, 54], [54, 168], [340, 160]].map(([x, y], i) => <circle key={i} className="star" style={{ animationDelay: `${i * 0.4}s` }} cx={x} cy={y} r={i % 3 ? 1.4 : 2.2} />)}</g>
        {!big && <g style={{ transform: `translateY(${(1 - light) * 92}px)`, transition: 'transform .9s cubic-bezier(.2,.9,.3,1)' }}>
          <circle cx="195" cy="172" r="98" fill="#ffd977" opacity=".16" /><circle cx="195" cy="172" r="74" fill="#ffd977" opacity=".26" /><circle cx="195" cy="172" r="54" fill="#ffe08a" />
        </g>}
        <g fill="#fff" className="clouds" style={{ opacity: step === 4 ? 0.92 : 0 }}><path d="M-12 214q2-17 20-15 7-19 27-12 15 4 14 17 18-1 18 14 0 11-14 11H0q-14-2-12-15Z" /><path d="M322 236q1-14 17-13 6-16 23-10 12 4 12 15 15-1 15 11 0 10-12 10h-44q-12-1-11-13Z" /></g>
        <g style={{ transform: `translateY(${lift * 86}px)`, transition: 'transform 1s cubic-bezier(.2,.9,.3,1)' }}>
        <path d="M0 238l58-58 40 34 62-76 58 66 44-40 66 62 62-44v148H0Z" fill="#5c2f78" />
        <path d="M0 262l70-34 60 26 74-42 72 40 58-24 56 26v76H0Z" fill="#3f2160" />
        <path d="M0 292c70-24 130-30 195-30s125 6 195 30v38H0Z" fill="#2a1547" />
        </g>
      </svg>
    </div>
  );
}

// Today's balloons. `items` is [{ id, color, on }]; a ticked one is blown up and tied to Cobble.
export function Balloons({ items, spots }) {
  const drawn = items.slice(0, spots.length).map((it, i) => ({ ...it, ...spots[i] })).sort((a, b) => a.row - b.row);
  return (
    <svg className="balloons drift" viewBox="0 0 320 250" aria-hidden="true">
      {drawn.map(b => { const ry = b.r * 1.17, foot = b.y + ry; return (
        <g key={b.id} className={`balloon${b.on ? '' : ' flat'}`} data-on={b.on ? 1 : 0}>
          <path d={`M${b.x} ${foot}Q${(b.x + 160) / 2 + (b.x - 160) * 0.1} ${(foot + 200) / 2 + 12} 160 206`} fill="none" stroke="#fff" strokeWidth="1.8" opacity=".9" />
          <path d={`M${b.x - 5} ${foot + 6}L${b.x} ${foot - 3}L${b.x + 5} ${foot + 6}Z`} fill={b.color} />
          <ellipse cx={b.x} cy={b.y} rx={b.r} ry={ry} fill={b.color} />
          <path d={`M${b.x + b.r * 0.42} ${b.y - ry * 0.9}A${b.r} ${ry} 0 0 1 ${b.x - b.r * 0.2} ${b.y + ry * 0.98}A${b.r * 1.4} ${ry * 1.25} 0 0 0 ${b.x + b.r * 0.42} ${b.y - ry * 0.9}Z`} opacity=".12" />
          <ellipse cx={b.x - b.r * 0.4} cy={b.y - ry * 0.42} rx={b.r * 0.16} ry={b.r * 0.3} fill="#fff" opacity=".8" transform={`rotate(24 ${b.x - b.r * 0.4} ${b.y - ry * 0.42})`} />
        </g>); })}
    </svg>
  );
}

const Muscle = ({ level = 0, children }) => <g className={`muscle m${Math.min(3, level)}`}>{children}</g>;
const lvl = n => (!n ? 0 : n < 3 ? 1 : n < 7 ? 2 : 3);
const Frame = () => <g style={{ fill: 'var(--body)' }}><circle cx="50" cy="16" r="12" /><rect x="44" y="26" width="12" height="10" /><circle cx="17" cy="103" r="5" /><circle cx="83" cy="103" r="5" /><path d="M31 38h38l-3 60H34Z" /><rect x="34" y="188" width="12" height="7" rx="3" /><rect x="54" y="188" width="12" height="7" rx="3" /></g>;
const Pair = ({ d }) => <><path d={d} /><path d={d} transform="translate(100 0) scale(-1 1)" /></>;

export function BodyMap({ work }) {
  const w = m => lvl(work[m]);
  const limbs = <><Muscle level={w('shoulders')}><Pair d="M34 37c-10 0-14 7-13 16l9 1c2-6 6-10 8-16Z" /></Muscle><Muscle level={w('arms')}><Pair d="M21 56l9 1c0 10-2 16-5 22l-8-2c1-8 2-14 4-21Z" /><Pair d="M16 80l8 2-4 17-7-1Z" /></Muscle></>;
  return (
    <div className="body-map" role="img" aria-label={Object.keys(work).length ? `Trained in the last 7 days: ${Object.keys(work).join(', ')}` : 'No muscles trained in the last 7 days'}>
      <figure><svg viewBox="0 0 100 200"><Frame />{limbs}
        <Muscle level={w('chest')}><Pair d="M49 40H37c-4 6-4 14-1 20 6 2 10 1 13-2Z" /></Muscle>
        <Muscle level={w('core')}>{[62, 73, 84].map(y => <g key={y}><rect x="40" y={y} width="9" height="9" rx="2.5" /><rect x="51" y={y} width="9" height="9" rx="2.5" /></g>)}</Muscle>
        <Muscle level={w('quads')}><Pair d="M33 99h16l-2 44H36c-3-14-5-28-3-44Z" /></Muscle><Muscle level={w('calves')}><Pair d="M36 147h11l-1 38H37c-3-14-3-26-1-38Z" /></Muscle>
      </svg><figcaption>Front</figcaption></figure>
      <figure><svg viewBox="0 0 100 200"><Frame />{limbs}
        <Muscle level={w('back')}><Pair d="M49 34l-14 5c-3 16 2 32 8 45h6Z" /></Muscle>
        <Muscle level={w('glutes')}><Pair d="M49 88H36c-4 7-4 14-1 20 6 3 11 2 14-1Z" /></Muscle>
        <Muscle level={w('hamstrings')}><Pair d="M34 112c5 2 10 1 14-1l-1 32H36c-2-10-3-20-2-31Z" /></Muscle><Muscle level={w('calves')}><Pair d="M36 147h11l-1 38H37c-3-14-3-26-1-38Z" /></Muscle>
      </svg><figcaption>Back</figcaption></figure>
    </div>
  );
}

// A small line chart. Needs at least two points to say anything.
export function LineChart({ points, format, label }) {
  if (points.length < 2) return null;
  const vals = points.map(p => p.value), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const xy = points.map((p, i) => [10 + (i / (points.length - 1)) * 300, 88 - ((p.value - lo) / span) * 68]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const [ex, ey] = xy[xy.length - 1];
  return (
    <figure className="chart">
      <svg viewBox="0 0 320 100" role="img" aria-label={`${label}: from ${format(vals[0])} to ${format(vals[vals.length - 1])}`}>
        <path d={`${line}L310 100L10 100Z`} fill="var(--tint)" opacity=".18" /><path d={line} fill="none" stroke="var(--tint)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={ex} cy={ey} r="6" fill="var(--tint)" stroke="var(--panel)" strokeWidth="3" />
      </svg>
      <figcaption className="flex justify-between gap-2 text-xs"><span style={{ color: 'var(--dim)' }}>{points[0].label}: {format(vals[0])}</span><strong>{points[points.length - 1].label}: {format(vals[vals.length - 1])}</strong></figcaption>
    </figure>
  );
}

// The climb to a money goal. Cobble stands as far up the trail as you have saved.
const TRAIL = [[34, 214], [120, 196], [70, 160], [170, 140], [118, 104], [214, 84], [196, 48]];
function onTrail(t) {
  const legs = TRAIL.slice(1).map((p, i) => Math.hypot(p[0] - TRAIL[i][0], p[1] - TRAIL[i][1]));
  let left = t * legs.reduce((a, b) => a + b, 0);
  for (let i = 0; i < legs.length; i++) {
    if (left <= legs[i] || i === legs.length - 1) { const k = Math.min(1, left / legs[i]), a = TRAIL[i], b = TRAIL[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    left -= legs[i];
  }
}
export function Climb({ percent, stage, gold }) {
  const [x, y] = onTrail(percent / 100), d = TRAIL.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('');
  return (
    <div className="climb" role="img" aria-label={`${percent}% of the way up`}>
      <svg viewBox="0 0 390 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <circle cx="322" cy="62" r="48" className="sun" fill="#ffe27a" opacity=".3" /><circle cx="322" cy="62" r="30" className="sun" fill="#ffe27a" />
        <path d="M150 240L300 96l110 144Z" className="far" fill="#2c9a70" /><path d="M-40 240L196 36l214 204Z" className="hill" fill="#3dbb86" /><path d="M196 36l-40 35 18 6 14-10 14 14 16-12 16 4Z" fill="#ffffff" />
        <path d={d} className="path" fill="none" stroke="#1b6e4f" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><path d={d} pathLength="100" strokeDasharray={`${percent} 100`} fill="none" stroke="#ffffff" strokeWidth="7" strokeLinecap={percent ? 'round' : 'butt'} strokeLinejoin="round" />
        <path d="M196 44V12l26 9-26 9" fill="#ff6b4a" stroke="#ff6b4a" strokeWidth="3" strokeLinejoin="round" />
        <svg x={x - 25} y={y - 45} width="50" height="50"><Mended stage={stage} gold={gold} mood={percent >= 100 ? 'happy' : 'awake'} /></svg>
      </svg>
    </div>
  );
}

const FACES = [['#7c8cf8', 'M36 70q14-14 28 0'], ['#4fb8e8', 'M37 67q13-7 26 0'], ['#56c98d', 'M37 65h26'], ['#f3c13a', 'M35 61q15 13 30 0'], ['#ff8a4c', 'M33 58q17 28 34 0Z']];
export const Face = ({ mood }) => (
  <svg viewBox="0 0 100 100" className="face" aria-hidden="true"><circle cx="50" cy="50" r="44" fill={FACES[mood][0]} /><g fill="#22160f"><ellipse cx="36" cy="42" rx="5" ry="7" /><ellipse cx="64" cy="42" rx="5" ry="7" /></g><path d={FACES[mood][1]} fill={mood === 4 ? '#22160f' : 'none'} stroke="#22160f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const Sparks = () => <span className="sparks" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--a': `${i * 36}deg` }} />)}</span>;
