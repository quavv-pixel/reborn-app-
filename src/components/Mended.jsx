// REBORN's own character: a clay figure that was broken and is being put back together with gold.
// It is built from the REBORN logo: the open gold ring behind it, the two arrows rising out of
// the ring, and the same arrow shape for its eyes when it's happy.
const CLAY = '#574f7a', LIGHT = '#7d74a6', DARK = '#3a3357', FACE = '#17122a', GOLD = '#ffcb52', DEEP = '#d99a2b', SILVER = '#e9e6f5';

// Cracks in the order they heal. Each one is dark until enough days have gone by.
const CRACKS = [
  'M100 44l-6 9 8 8-4 8', 'M100 112l6 14-9 10 6 14-5 18', 'M63 74l8 4-4 12 9 5', 'M138 142l-16-5-6 9-12-3',
  'M136 84l-7 5 3 9-7 7', 'M66 130l14 2 5 11 11-1', 'M80 47l4 9-7 9', 'M124 114l-6 11 7 7',
  'M80 168l5-13-5-7', 'M70 105l14-1 6 3',
];
const RING = 'M130.6 35.3A54 54 0 1 1 69.4 35.3';
const arrow = (x, y, w, h) => `M${x - w} ${y + h}L${x} ${y}L${x + w} ${y + h}`;

function Eyes({ mood, dim }) {
  const color = dim ? '#b98a3c' : GOLD;
  if (mood === 'happy') return <g fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"><path d={arrow(87, 80, 7, 8)} /><path d={arrow(113, 80, 7, 8)} /></g>;
  if (mood === 'asleep') return <g stroke={color} strokeWidth="5" strokeLinecap="round"><path d="M80 87h14M106 87h14" /></g>;
  return <g className="blink" fill={color}><rect x="81" y="76" width="11" height="17" rx="5" /><rect x="108" y="76" width="11" height="17" rx="5" /></g>;
}
const Head = ({ mood, dim, chip, crown }) => (
  <g>
    <path d="M62 70L78 44H122L138 70L132 108H68Z" fill={CLAY} /><path d="M78 44H122L113 58H87Z" fill={crown ? DEEP : LIGHT} /><path d="M62 70L78 44L87 58L74 70Z" fill="#685f8f" /><path d="M138 70L132 108H120L126 70Z" fill={DARK} />
    <path d="M122 44L138 70H126L113 58Z" fill={chip ? GOLD : FACE} />
    <path d="M74 70H126L121 101H79Z" fill={FACE} /><Eyes mood={mood} dim={dim} />
  </g>
);

// `gold` is how many of the ten cracks have healed.
export function Mended({ stage, gold = 0, mood = 'awake', className = '', label }) {
  const at = ['shards', 'risen', 'standing', 'crowned', 'golden'].indexOf(stage);
  const frame = { viewBox: '0 0 200 200', className: `mascot ${className}`, 'data-stage': stage, 'data-mood': mood, 'data-gold': gold, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }) };
  if (at === 0) return (
    <svg {...frame}>
      <ellipse cx="100" cy="182" rx="74" ry="9" fill="#000" opacity=".28" />
      <path d="M22 184l12-30 24-6 10 36Z" fill={CLAY} /><path d="M34 154l24-6-8 14Z" fill={LIGHT} /><path d="M136 184l4-26 26-10 16 36Z" fill={DARK} /><path d="M140 158l26-10-6 18Z" fill={CLAY} />
      <g className="stir"><g transform="translate(-4 70) rotate(-13 100 90)"><Head mood={mood} dim /><path d="M100 44l-6 12 8 8-4 6M62 70l12 6-5 12 10 6" fill="none" stroke={FACE} strokeWidth="4" strokeLinejoin="round" /></g></g>
      <path d="M60 186l14-22 30 4 14 18Z" fill={CLAY} /><path d="M74 164l30 4-16 8Z" fill={LIGHT} /><path className="glow" d="M108 186l8-9 7 9Z" fill={GOLD} />
    </svg>
  );
  return (
    <svg {...frame}>
      <ellipse cx="100" cy="188" rx={at > 1 ? 50 : 38} ry="8" fill="#000" opacity=".28" />
      {at >= 3 && <g fill="none" strokeLinecap="round">
        {at === 4 && <path className="glow" d={RING} stroke={GOLD} strokeWidth="24" opacity=".25" />}
        <path d={RING} stroke={DEEP} strokeWidth="12" /><path d={RING} stroke={GOLD} strokeWidth="7" />
      </g>}
      <g className="breathe">
        <g transform={at === 1 ? 'translate(18 38) scale(.82)' : undefined}>
          <path d="M79 166H97V188H73Z" fill={DARK} /><path d="M103 166H121L127 188H103Z" fill={DARK} />
          {at >= 2 && <>
            <g className="arm"><path d="M58 113L42 122L36 148L48 156L60 142Z" fill={CLAY} /><path d="M58 113L42 122L50 128Z" fill={at === 4 ? GOLD : LIGHT} /></g>
            <g className="arm right"><path d="M142 113L158 122L164 148L152 156L140 142Z" fill={DARK} /><path d="M142 113L158 122L150 128Z" fill={at === 4 ? GOLD : CLAY} /></g>
          </>}
          <path d="M70 110H130L139 148L121 169H79L61 148Z" fill={CLAY} /><path d="M70 110H130L122 120H78Z" fill={at === 4 ? DEEP : LIGHT} /><path d="M130 110L139 148L121 169L117 150L122 120Z" fill={DARK} />
          <Head mood={mood} chip={at >= 2} crown={at === 4} />
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">{CRACKS.map((d, i) => <path key={i} className={i < gold ? 'seam' : ''} d={d} stroke={i < gold ? GOLD : '#241d3c'} strokeWidth={i < gold ? 4 : 3} />)}</g>
        </g>
      </g>
      {at >= 3 && <g className="rise" fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"><path d={arrow(100, 22, 12, 10)} stroke={SILVER} />{at === 4 && <path d={arrow(100, 7, 12, 10)} stroke={GOLD} />}</g>}
    </svg>
  );
}
