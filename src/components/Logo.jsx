// The REBORN logo: a leaf whose vein is a check mark ("turn over a new
// leaf"). The drawing lives in src/lib/logoMark.js, shared with the app
// icons (scripts/make-icons.mjs).
import { useId } from 'react';
import { CHECK, CHECK_WIDTH, LEAF, TILE_FROM, TILE_TO } from '../lib/logoMark.js';

export function LogoMark({ size = 28, title }) {
  const id = `leaf${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? 'img' : undefined}
      aria-label={title} aria-hidden={title ? undefined : true} style={{ flexShrink: 0, display: 'block' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={TILE_FROM} />
          <stop offset="1" stopColor={TILE_TO} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="24" fill={`url(#${id})`} />
      <path d={LEAF} fill="#fff" />
      <path d={CHECK} fill="none" stroke={`url(#${id})`} strokeWidth={CHECK_WIDTH} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Mark + the REBORN wordmark.
export default function Logo({ size = 28, textSize = 20 }) {
  return (
    <span className="flex items-center gap-2" role="img" aria-label="REBORN">
      <LogoMark size={size} />
      <span aria-hidden="true" className="brand-text font-display" style={{ fontSize: textSize, fontWeight: 800, letterSpacing: '0.04em', lineHeight: 1 }}>REBORN</span>
    </span>
  );
}
