// Light, dark or match the phone. public/mode.js does the switching; this reads and changes the choice.
import { useSyncExternalStore } from 'react';

const KEY = 'reborn:mode';
export const MODES = [{ id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }, { id: 'auto', name: 'Match my phone' }];

export const isDark = () => document.documentElement.dataset.mode === 'dark';
const choice = () => { try { const m = localStorage.getItem(KEY); return MODES.some(x => x.id === m) ? m : 'light'; } catch { return 'light'; } };
const watch = fn => { window.addEventListener('trackrise:mode', fn); return () => window.removeEventListener('trackrise:mode', fn); };

export const useDark = () => useSyncExternalStore(watch, isDark);
export const useModeChoice = () => useSyncExternalStore(watch, choice);
export function setMode(id) {
  try { localStorage.setItem(KEY, id); } catch { /* storage is off: nothing to remember */ }
  window.dispatchEvent(new Event('trackrise:mode-choice'));
}
