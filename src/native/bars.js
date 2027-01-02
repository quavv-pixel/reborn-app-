// Store app only: the clock and battery turn white on dark screens and dark on bright ones.
// The page's own background always wears the open screen's top colour (index.css), so that
// one colour decides, for every tab, full-screen page, look and for dark mode.
import { SystemBars } from '@capacitor/core';

export const clockStyle = color => {
  const [r, g, b] = (String(color).match(/[\d.]+/g) || [255, 255, 255]).map(Number);
  return (r * 299 + g * 587 + b * 114) / 1000 < 140 ? 'DARK' : 'LIGHT';   // named after the background
};

export function matchStatusBar() {
  let last = '', timer = 0;
  const check = () => {
    const style = clockStyle(getComputedStyle(document.documentElement).backgroundColor);
    if (style !== last) { last = style; SystemBars.setStyle({ style }).catch(() => {}); }
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(check, 30); };
  new MutationObserver(soon).observe(document.documentElement, { attributes: true, childList: true, subtree: true, attributeFilter: ['data-look', 'data-mode', 'style'] });
  check();
}
