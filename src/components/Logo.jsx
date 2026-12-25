// The Trackrise logo: a gold road that climbs, falls back and still reaches the
// flag, on a black tile. The drawing lives in src/lib/logoMark.js, shared with the app
// icons (scripts/make-icons.mjs).
import { useId } from 'react';
import { markSvg } from '../lib/logoMark.js';

export function LogoMark({ size = 28, title }) {
  const id = `rb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? 'img' : undefined}
      aria-label={title} aria-hidden={title ? undefined : true} style={{ flexShrink: 0, display: 'block' }}
      dangerouslySetInnerHTML={{ __html: markSvg({ id }) }} />
  );
}

// Mark + the Trackrise wordmark.
export default function Logo({ size = 28, textSize = 20 }) {
  return (
    <span className="flex items-center gap-2" role="img" aria-label="Trackrise">
      <LogoMark size={size} />
      <span aria-hidden="true" className="brand-text font-display" style={{ fontSize: textSize, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1 }}>Trackrise</span>
    </span>
  );
}
