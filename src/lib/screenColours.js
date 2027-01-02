// The top bar, the menu and the phone's own status bar wear the open screen's colours.
// `look` is a name the stylesheet knows (html[data-look="gym"] …); nothing happens without one.
import { useLayoutEffect } from 'react';
import { isDark } from './mode.js';

// The top colour of each tab's scene (.hero-gym … in index.css), by day and by night.
const DAY = { gym: '#ff8a4c', routine: '#7446cf', budget: '#1a68b8', notes: '#f58bb6' };
const NIGHT = { gym: '#7e2f3f', routine: '#39227f', budget: '#101f5c', notes: '#77265f' };
export const tabTop = (tab, dark) => (dark ? NIGHT : DAY)[tab];

export function useScreenColours(look, top) {
  useLayoutEffect(() => {
    if (!look || !top) return undefined;
    const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
    root.dataset.look = look; root.style.setProperty('--look-top', top);
    if (meta) meta.content = top;
    return () => { delete root.dataset.look; root.style.removeProperty('--look-top'); if (meta) meta.content = isDark() ? '#14142b' : '#ffffff';   /* --bg in index.css */ };
  }, [look, top]);
}
