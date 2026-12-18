// The REBORN mark: a gold ring of renewal, open at the top, with two
// "level up" arrows rising out of it (silver, then gold): breaking out of the
// old cycle and getting better every day. On a black tile.
// One drawing (100 x 100) shared by the in-app logo (src/components/Logo.jsx)
// and the app icons (scripts/make-icons.mjs), so they can never drift apart.
export const TILE_TOP = '#1E1E22';
export const TILE_BOTTOM = '#0B0B0D';
export const SILVER = ['#FFFFFF', '#A9ABB3'];            // light to dark
export const GOLD = ['#F6DD92', '#D4A84B', '#9C7428'];   // light, mid, dark
export const RING = 'M68 23.6 A31 31 0 1 1 32 23.6';   // open at the top
export const LOW_ARROW = 'M36 64 L50 51 L64 64';
export const HIGH_ARROW = 'M36 48 L50 35 L64 48';
export const RING_STROKE = 7;
export const ARROW_STROKE = 7.5;

// The whole mark as SVG markup. `id` keeps gradient names unique when
// several logos are on one page.
// `tile: false` draws the mark alone on transparency (Android's adaptive
// icon foreground, which Android lays over its own background).
export function markSvg({ id = 'rb', rx = 24, scale = 1, tile = true } = {}) {
  return `<defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TILE_TOP}"/><stop offset="1" stop-color="${TILE_BOTTOM}"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${SILVER[0]}"/><stop offset="1" stop-color="${SILVER[1]}"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GOLD[0]}"/><stop offset=".5" stop-color="${GOLD[1]}"/><stop offset="1" stop-color="${GOLD[2]}"/></linearGradient>
  </defs>
  ${tile ? `<rect width="100" height="100" rx="${rx}" fill="url(#${id}t)"/>` : ''}
  <g transform="translate(50 50) scale(${scale}) translate(-50 -50)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${RING}" stroke="url(#${id}g)" stroke-width="${RING_STROKE}"/>
    <path d="${LOW_ARROW}" stroke="url(#${id}s)" stroke-width="${ARROW_STROKE}"/>
    <path d="${HIGH_ARROW}" stroke="url(#${id}g)" stroke-width="${ARROW_STROKE}"/>
  </g>`;
}
