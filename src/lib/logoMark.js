// The logo: a gold track on a black tile, and nothing else. The way up is hard
// on purpose: it climbs, falls back, has to turn around, slips again, and then
// makes the last push to the top.
// One drawing (100 x 100) shared by the in-app logo (src/components/Logo.jsx),
// the share cards (shareCard.js) and the app icons (scripts/make-icons.mjs),
// so they can never drift apart.
export const TILE_TOP = '#17171B';
export const TILE_BOTTOM = '#050506';
export const GOLD = ['#FFE9A6', '#E6B34A', '#A87324'];   // top, middle, foot of the track

const POINTS = [[8, 92], [38, 56], [62, 90], [96, 66], [56, 46], [16, 40], [38, 16], [56, 34], [84, 6]];
const START = 13.5, END = 8;   // it gets thinner toward the top, which is further away
const ROUND = 0.84, STEPS = 24;

// Short round-ended strokes, each a little thinner than the last: [{ d, w }].
export const TRACK = (() => {
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const line = [POINTS[0]];
  for (let i = 1; i < POINTS.length - 1; i++) {
    const p = POINTS[i], a = mix(p, POINTS[i - 1], ROUND / 2), b = mix(p, POINTS[i + 1], ROUND / 2);
    for (let s = 0; s <= STEPS; s++) line.push(mix(mix(a, p, s / STEPS), mix(p, b, s / STEPS), s / STEPS));
  }
  line.push(POINTS[POINTS.length - 1]);
  let total = 0;
  const far = line.map((p, i) => (total += i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0));
  const at = p => p.map(v => +v.toFixed(2)).join(' ');
  return line.slice(1).map((p, i) => ({ d: `M${at(line[i])}L${at(p)}`, w: +(START + (END - START) * (far[i + 1] / total)).toFixed(2) }));
})();

// The whole mark as SVG markup. `id` keeps gradient names unique when
// several logos are on one page.
// `tile: false` draws the mark alone on transparency (Android's adaptive
// icon foreground, which Android lays over its own background).
export function markSvg({ id = 'tr', rx = 24, scale = 1, tile = true } = {}) {
  return `<defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TILE_TOP}"/><stop offset="1" stop-color="${TILE_BOTTOM}"/></linearGradient>
    <linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="92"><stop offset="0" stop-color="${GOLD[0]}"/><stop offset=".5" stop-color="${GOLD[1]}"/><stop offset="1" stop-color="${GOLD[2]}"/></linearGradient>
  </defs>
  ${tile ? `<rect width="100" height="100" rx="${rx}" fill="url(#${id}t)"/>` : ''}
  <g transform="translate(50 50) scale(${+(scale * 0.8).toFixed(3)}) translate(-50 -49)" fill="none" stroke="url(#${id}g)" stroke-linecap="round">
    ${TRACK.map(s => `<path d="${s.d}" stroke-width="${s.w}"/>`).join('')}
  </g>`;
}
