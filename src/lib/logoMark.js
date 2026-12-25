// The logo: a gold road on a black tile. The way up is hard on purpose: it
// climbs, falls back, climbs, slips again, and then reaches the flag. The lane
// marks and the flag are what make it a road and not a letter, so keep them.
// One drawing (100 x 100) shared by the in-app logo (src/components/Logo.jsx),
// the share cards (shareCard.js) and the app icons (scripts/make-icons.mjs),
// so they can never drift apart.
export const TILE_TOP = '#17171B';
export const TILE_BOTTOM = '#050506';
export const GOLD = ['#FFE9A6', '#E6B34A', '#B07A28'];   // top, middle, foot of the road
export const LANE_COLOR = '#0B0B0D';
export const FLAG_COLOR = '#F5F6FA';

const POINTS = [[3, 90], [28, 55], [45, 84], [64, 45], [76, 64], [79, 33]];
const START = 19, END = 12, BEND = 6;   // width at the foot and at the top, and how round the corners are
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const at = p => p.map(v => +v.toFixed(2)).join(' ');

// The middle of the road, one point about every unit.
const LINE = (() => {
  const line = [POINTS[0]], out = [POINTS[0]];
  for (let i = 1; i < POINTS.length - 1; i++) {
    const p = POINTS[i], cut = q => mix(p, q, Math.min(0.5, BEND / gap(p, q))), a = cut(POINTS[i - 1]), b = cut(POINTS[i + 1]);
    for (let s = 0; s <= 14; s++) line.push(mix(mix(a, p, s / 14), mix(p, b, s / 14), s / 14));
  }
  line.push(POINTS[POINTS.length - 1]);
  for (let i = 1; i < line.length; i++) { const k = Math.max(1, Math.ceil(gap(line[i - 1], line[i]))); for (let s = 1; s <= k; s++) out.push(mix(line[i - 1], line[i], s / k)); }
  return out;
})();
const LAST = LINE.length - 1;
const width = i => START + (END - START) * (i / LAST);

// Short round-ended strokes, each a little thinner than the last: [{ d, w }].
export const TRACK = LINE.slice(1).map((p, i) => ({ d: `M${at(LINE[i])}L${at(p)}`, w: +width(i).toFixed(2) }));
// The dashes down the middle, flat-ended: [{ d, w }].
export const LANE = (() => {
  const dashes = [];
  for (let i = 3; i < LAST - 2;) {
    const end = Math.min(LAST - 2, i + Math.round(width(i) * 0.62));
    dashes.push({ d: `M${LINE.slice(i, end + 1).map(at).join('L')}`, w: +(width(i) * 0.16).toFixed(2) });
    i = end + Math.round(width(i) * 0.5);
  }
  return dashes;
})();
export const FLAG_POLE = 'M79 33V6';
export const FLAG_CLOTH = 'M80 6L99 13.500L80 21Z';

// The whole mark as SVG markup. `id` keeps gradient names unique when
// several logos are on one page.
// `tile: false` draws the mark alone on transparency (Android's adaptive
// icon foreground, which Android lays over its own background).
export function markSvg({ id = 'tr', rx = 24, scale = 1, tile = true } = {}) {
  return `<defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TILE_TOP}"/><stop offset="1" stop-color="${TILE_BOTTOM}"/></linearGradient>
    <linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="26" x2="0" y2="98"><stop offset="0" stop-color="${GOLD[0]}"/><stop offset=".45" stop-color="${GOLD[1]}"/><stop offset="1" stop-color="${GOLD[2]}"/></linearGradient>
  </defs>
  ${tile ? `<rect width="100" height="100" rx="${rx}" fill="url(#${id}t)"/>` : ''}
  <g transform="translate(50 50) scale(${+(scale * 0.8).toFixed(3)}) translate(-46.500 -52)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="url(#${id}g)">${TRACK.map(s => `<path d="${s.d}" stroke-width="${s.w}"/>`).join('')}</g>
    <g stroke="${LANE_COLOR}" stroke-linecap="butt">${LANE.map(s => `<path d="${s.d}" stroke-width="${s.w}"/>`).join('')}</g>
    <path d="${FLAG_POLE}" stroke="${FLAG_COLOR}" stroke-width="4.500"/><path d="${FLAG_CLOTH}" fill="${FLAG_COLOR}" stroke="${FLAG_COLOR}" stroke-width="2.500"/>
  </g>`;
}
