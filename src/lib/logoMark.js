// The Retrack mark: Mount Everest on a black tile, with a gold track climbing
// to the summit. The track follows the way climbers really go from the Nepal
// side: up the valley, across to the South Col (the dip on the right), then
// along the ridge to the top.
// One drawing (100 x 100) shared by the in-app logo (src/components/Logo.jsx),
// the share cards (shareCard.js) and the app icons (scripts/make-icons.mjs),
// so they can never drift apart.
export const TILE_TOP = '#17171B';
export const TILE_BOTTOM = '#050506';
export const GOLD = ['#FFE9A6', '#E6B34A', '#B9832A'];   // summit, middle, foot of the track

// Bottom layer first. West Shoulder on the left, the summit, then the South Col and Lhotse.
export const ROCK = [
  { d: 'M3 85L21 58L31 48L39 50L55 13L71 44L77 46L85 37L98 85Z', fill: '#5A5D6B' },
  { d: 'M55 13L71 44L77 46L85 37L98 85H64L60 62L62 42Z', fill: '#343640' },          // the side in shade
  { d: 'M31 48L39 50L46 36L49 56L37 68L21 58Z', fill: '#73778A' },                     // the lit shoulder
  { d: 'M55 13L43 40L48.500 37L52.500 44L57.500 36L62 39L64.500 31Z', fill: '#F5F6FA' },         // snow
  { d: 'M85 37L79 45L84 46L89 52Z', fill: '#D5D8E2' },
];

// The track, as a ribbon that gets thinner toward the top (further away).
const POINTS = [[10, 86], [32, 75], [58, 69], [71, 50], [63.5, 33], [55, 15.5]];
const START = 9, END = 4.6, STEPS = 14;

function ribbon(growFoot = 0, growTop = growFoot) {
  const at = i => POINTS[Math.max(0, Math.min(POINTS.length - 1, i))], line = [];
  for (let i = 0; i < POINTS.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS;                                            // a smooth curve through the points
      line.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  line.push(at(POINTS.length - 1));
  const left = [], right = [], n = line.length - 1;
  line.forEach((p, i) => {
    const q = line[Math.min(n, i + 1)], o = line[Math.max(0, i - 1)], len = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
    const w = (START + (END - START) * (i / n)) / 2 + growFoot + (growTop - growFoot) * (i / n), x = (-(q[1] - o[1]) / len) * w, y = ((q[0] - o[0]) / len) * w;
    left.push([p[0] + x, p[1] + y]); right.unshift([p[0] - x, p[1] - y]);
  });
  const f = p => p.map(v => v.toFixed(1)).join(' '), e = END / 2 + growTop, b = START / 2 + growFoot;
  return `M${left.map(f).join('L')}A${e} ${e} 0 0 0 ${f(right[0])}L${right.slice(1).map(f).join('L')}A${b} ${b} 0 0 0 ${f(left[0])}Z`;
}
export const TRACK = ribbon();
export const TRACK_EDGE = ribbon(1.8, 0.7);   // a dark edge, so the gold stands clear of the rock

// The whole mark as SVG markup. `id` keeps gradient names unique when
// several logos are on one page.
// `tile: false` draws the mark alone on transparency (Android's adaptive
// icon foreground, which Android lays over its own background).
export function markSvg({ id = 'rt', rx = 24, scale = 1, tile = true } = {}) {
  return `<defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TILE_TOP}"/><stop offset="1" stop-color="${TILE_BOTTOM}"/></linearGradient>
    <linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="15" x2="0" y2="88"><stop offset="0" stop-color="${GOLD[0]}"/><stop offset=".5" stop-color="${GOLD[1]}"/><stop offset="1" stop-color="${GOLD[2]}"/></linearGradient>
  </defs>
  ${tile ? `<rect width="100" height="100" rx="${rx}" fill="url(#${id}t)"/>` : ''}
  <g transform="translate(50 50) scale(${scale * 0.9}) translate(-50.500 -51)">
    ${ROCK.map(r => `<path d="${r.d}" fill="${r.fill}"/>`).join('')}
    <path d="${TRACK_EDGE}" fill="#0B0B0D"/><path d="${TRACK}" fill="url(#${id}g)"/>
  </g>`;
}
