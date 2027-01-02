// Cobble, the app's own character: a stone figure that fell apart, is mended with gold, and
// climbs. It gets a scarf on day 7, a hat and a pack on day 30, and its flag at the top on day 100.
// Its happy eyes are two little peaks.
const CLAY = '#574f7a', LIGHT = '#7d74a6', DARK = '#3a3357', FACE = '#17122a', GOLD = '#ffcb52', DEEP = '#d99a2b', RED = '#ff6b4a', RED2 = '#c9432b', WOOL = '#fff1dc', TEAL = '#2fa79b', PACK = '#9a6238';

// Cracks in the order they heal. Each one is dark until enough days have gone by.
const CRACKS = [
  'M100 44l-6 9 8 8-4 8', 'M100 112l6 14-9 10 6 14-5 18', 'M63 74l8 4-4 12 9 5', 'M138 142l-16-5-6 9-12-3',
  'M136 84l-7 5 3 9-7 7', 'M66 130l14 2 5 11 11-1', 'M80 47l4 9-7 9', 'M124 114l-6 11 7 7',
  'M80 168l5-13-5-7', 'M70 105l14-1 6 3',
];
const arrow = (x, y, w, h) => `M${x - w} ${y + h}L${x} ${y}L${x + w} ${y + h}`;

function Eyes({ mood, dim }) {
  const color = dim ? '#b98a3c' : GOLD;
  if (mood === 'happy') return <g fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"><path d={arrow(87, 80, 7, 8)} /><path d={arrow(113, 80, 7, 8)} /></g>;
  if (mood === 'asleep') return <g stroke={color} strokeWidth="5" strokeLinecap="round"><path d="M80 87h14M106 87h14" /></g>;
  return <g className="blink"><g fill={color}><rect x="80" y="75" width="13" height="19" rx="6.5" /><rect x="107" y="75" width="13" height="19" rx="6.5" /></g>{!dim && <g fill="#fff"><circle cx="89" cy="80" r="2.6" /><circle cx="116" cy="80" r="2.6" /></g>}</g>;
}
const Head = ({ mood, dim, chip, crown }) => (
  <g>
    <path d="M62 70L78 44H122L138 70L132 108H68Z" fill={CLAY} /><path d="M78 44H122L113 58H87Z" fill={crown ? DEEP : LIGHT} /><path d="M62 70L78 44L87 58L74 70Z" fill="#685f8f" /><path d="M138 70L132 108H120L126 70Z" fill={DARK} />
    <path d="M122 44L138 70H126L113 58Z" fill={chip ? GOLD : FACE} />
    <path d="M74 70H126L121 101H79Z" fill={FACE} /><Eyes mood={mood} dim={dim} />
    {!dim && <g><ellipse cx="82" cy="97" rx="5" ry="2.6" fill={RED} opacity=".6" /><ellipse cx="118" cy="97" rx="5" ry="2.6" fill={RED} opacity=".6" /><path d={mood === 'asleep' ? 'M97 96h6' : 'M94 94q6 6 12 0'} fill="none" stroke={GOLD} strokeWidth="3" strokeLinecap="round" /></g>}
  </g>
);

// Cracks on the head are drawn with the head, the rest with the body, so the two can sit at
// different depths in the 3D version (Cobble3D.jsx) and still line up.
const HEAD_CRACKS = new Set([0, 2, 4, 6, 9]);

// `gold` is how many of the ten cracks have healed.
// `layer` ('back' | 'body' | 'head') draws one depth layer of the same picture; leave it out for the whole picture.
export function Mended({ stage, gold = 0, mood = 'awake', className = '', label, layer }) {
  const show = part => !layer || layer === part;
  const at = ['shards', 'risen', 'standing', 'crowned', 'golden'].indexOf(stage);
  const frame = { viewBox: '0 0 200 200', className: `${layer && layer !== 'body' ? 'mascot-layer' : 'mascot'} ${className}`, 'data-stage': stage, 'data-mood': mood, 'data-gold': gold, ...(label && (!layer || layer === 'body') ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }) };
  if (at === 0) return layer && layer !== 'body' ? <svg {...frame} /> : (
    <svg {...frame}>
      <ellipse cx="100" cy="182" rx="74" ry="9" fill="#000" opacity=".28" />
      <path d="M22 184l12-30 24-6 10 36Z" fill={CLAY} /><path d="M34 154l24-6-8 14Z" fill={LIGHT} /><path d="M136 184l4-26 26-10 16 36Z" fill={DARK} /><path d="M140 158l26-10-6 18Z" fill={CLAY} />
      <g className="stir"><g transform="translate(-4 70) rotate(-13 100 90)"><Head mood={mood} dim /><path d="M100 44l-6 12 8 8-4 6M62 70l12 6-5 12 10 6" fill="none" stroke={FACE} strokeWidth="4" strokeLinejoin="round" /></g></g>
      <path d="M60 186l14-22 30 4 14 18Z" fill={CLAY} /><path d="M74 164l30 4-16 8Z" fill={LIGHT} /><path className="glow" d="M108 186l8-9 7 9Z" fill={GOLD} />
    </svg>
  );
  const cracks = onHead => (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">{CRACKS.map((d, i) => HEAD_CRACKS.has(i) === onHead && <path key={i} className={i < gold ? 'seam' : ''} d={d} stroke={i < gold ? GOLD : '#241d3c'} strokeWidth={i < gold ? 4 : 3} />)}</g>
  );
  // One layer at a time doesn't breathe: each layer would breathe around its own middle and drift apart.
  // The 3D version floats the whole figure instead.
  return (
    <svg {...frame}>
      {show('back') && <>
        <ellipse cx="100" cy="188" rx={at > 1 ? 50 : 38} ry="8" fill="#000" opacity=".28" />
        {at === 4 && <>{[96, 78, 60].map(r => <circle key={r} cx="100" cy="100" r={r} fill={GOLD} opacity=".06" />)}
          <path d="M174 188V52" stroke={WOOL} strokeWidth="5" strokeLinecap="round" /><path className="flag" d="M174 54l23 9-23 11Z" fill={GOLD} stroke={GOLD} strokeWidth="4" strokeLinejoin="round" /></>}
      </>}
      <g className={layer ? undefined : 'breathe'}>
        <g transform={at === 1 ? 'translate(18 38) scale(.82)' : undefined}>
          {show('body') && <>
            <path d="M79 166H97V188H73Z" fill={DARK} /><path d="M103 166H121L127 188H103Z" fill={DARK} />
            {at >= 3 && <rect x="59" y="100" width="82" height="58" rx="14" fill={PACK} />}
            {at >= 2 && <>
              <g className="arm"><path d="M58 113L42 122L36 148L48 156L60 142Z" fill={CLAY} /><path d="M58 113L42 122L50 128Z" fill={at === 4 ? GOLD : LIGHT} /></g>
              <g transform={at === 4 ? 'rotate(-62 146 119)' : mood === 'happy' ? 'rotate(-128 146 119)' : undefined}><g className="arm right"><path d="M142 113L158 122L164 148L152 156L140 142Z" fill={DARK} /><path d="M142 113L158 122L150 128Z" fill={at === 4 ? GOLD : CLAY} /></g></g>
            </>}
            <path d="M70 110H130L139 148L121 169H79L61 148Z" fill={CLAY} /><path d="M70 110H130L122 120H78Z" fill={at === 4 ? DEEP : LIGHT} /><path d="M130 110L139 148L121 169L117 150L122 120Z" fill={DARK} />
            {cracks(false)}
            {at >= 3 && <g fill="none" strokeLinecap="round"><path d="M77 116L75 150M124 116L126 150" stroke={PACK} strokeWidth="7" /><path d="M75 138h1M125.500 138h1" stroke={GOLD} strokeWidth="7" /></g>}
          </>}
          {show('head') && <>
            <Head mood={mood} chip={at >= 2} crown={at === 4} />
            {cracks(true)}
            {at >= 2 && <g><path d="M118 112l16 5-4 27-13-6Z" fill={RED2} /><path d="M68 102Q100 116 132 102L134 113Q100 129 66 113Z" fill={RED} /></g>}
            {at >= 3 && <g><path d="M73 48Q75 20 100 20T127 48Z" fill={TEAL} /><path d="M78 35q22-9 44 0" fill="none" stroke={GOLD} strokeWidth="4" /><rect x="69" y="41" width="62" height="13" rx="6.5" fill="#1f7f78" /><circle cx="100" cy="18" r="7" fill={GOLD} /></g>}
            {mood === 'asleep' && at > 0 && <g className="rise" fill="none" stroke={WOOL} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M146 44h12l-12 13h12M166 22h9l-9 10h9" /></g>}
          </>}
        </g>
      </g>
    </svg>
  );
}
