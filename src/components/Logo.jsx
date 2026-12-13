// The REBORN logo: a sun rising over the horizon (a new day, a fresh start)
// on the sunrise gradient. The same drawing makes the app icons
// (scripts/make-icons.mjs), so keep the two in step.
import { useId } from 'react';

export function LogoMark({ size = 28, title }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? 'img' : undefined}
      aria-label={title} aria-hidden={title ? undefined : true} style={{ flexShrink: 0, display: 'block' }}>
      <defs>
        <linearGradient id={`sun${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4B3F8F" />
          <stop offset=".55" stopColor="#A9566F" />
          <stop offset="1" stopColor="#D98A5F" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="24" fill={`url(#sun${id})`} />
      <g fill="none" stroke="#fff" strokeLinecap="round">
        <path d="M50 22 V30 M27 31 L32.5 36.5 M73 31 L67.5 36.5 M17 52 H25 M83 52 H75" strokeWidth="5.5" />
        <path d="M22 62 H78" strokeWidth="6" />
        <path d="M33 73 H67" strokeWidth="5" opacity=".75" />
        <path d="M42 83 H58" strokeWidth="4.5" opacity=".5" />
      </g>
      <path d="M31 62 A19 19 0 0 1 69 62 Z" fill="#fff" />
    </svg>
  );
}

// Mark + the REBORN wordmark in the gradient.
export default function Logo({ size = 28, textSize = 20 }) {
  return (
    <span className="flex items-center gap-2" role="img" aria-label="REBORN">
      <LogoMark size={size} />
      <span aria-hidden="true" className="brand-text font-display" style={{ fontSize: textSize, fontWeight: 800, letterSpacing: '0.04em', lineHeight: 1 }}>REBORN</span>
    </span>
  );
}
