// The REBORN mark: a silver "R" (the name) whose leg turns into a gold
// check mark (the goal: get it done, become the new you), on a black tile.
// One drawing (100 x 100) shared by the in-app logo (src/components/Logo.jsx)
// and the app icons (scripts/make-icons.mjs), so they can never drift apart.
export const TILE_TOP = '#1E1E22';
export const TILE_BOTTOM = '#0B0B0D';
export const SILVER = ['#FFFFFF', '#A9ABB3'];            // light to dark
export const GOLD = ['#F6DD92', '#D4A84B', '#9C7428'];   // light, mid, dark
export const R_PATH = 'M30 80 V22 H52 a15 15 0 0 1 0 30 H30';
export const CHECK = 'M46 52 L58 68 L80 34';
export const STROKE = 10;

// The whole mark as SVG markup. `id` keeps gradient names unique when
// several logos are on one page.
export function markSvg({ id = 'rb', rx = 24, scale = 1 } = {}) {
  return `<defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TILE_TOP}"/><stop offset="1" stop-color="${TILE_BOTTOM}"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${SILVER[0]}"/><stop offset="1" stop-color="${SILVER[1]}"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GOLD[0]}"/><stop offset=".5" stop-color="${GOLD[1]}"/><stop offset="1" stop-color="${GOLD[2]}"/></linearGradient>
  </defs>
  <rect width="100" height="100" rx="${rx}" fill="url(#${id}t)"/>
  <g transform="translate(50 50) scale(${scale}) translate(-50 -50)" fill="none" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${R_PATH}" stroke="url(#${id}s)"/>
    <path d="${CHECK}" stroke="url(#${id}g)"/>
  </g>`;
}
