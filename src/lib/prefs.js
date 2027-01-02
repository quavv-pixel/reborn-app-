// Small on/off choices from Settings. They belong to this phone, not to a profile,
// and every screen that uses one updates at once when it changes.
import { useSyncExternalStore } from 'react';

const EVENT = 'trackrise:prefs';
// name -> [storage key, default]
const PREFS = {
  confetti: ['reborn:confetti', true],     // bursts when you win something
  calm: ['reborn:calm', false],            // less movement, like the phone's own "Reduce motion"
  restSound: ['reborn:rest-sound', true],  // beep when a gym rest is over
  restBuzz: ['reborn:rest-buzz', true],    // vibrate when a gym rest is over
  webReminders: ['reborn:web-reminders', true],   // the bell, on the website (the store app keeps its own)
};

export function getPref(name) {
  const [key, fallback] = PREFS[name];
  try { const v = localStorage.getItem(key); return v === 'on' ? true : v === 'off' ? false : fallback; } catch { return fallback; }
}
export function setPref(name, on) {
  try { localStorage.setItem(PREFS[name][0], on ? 'on' : 'off'); } catch { /* storage is off: nothing to remember */ }
  if (name === 'calm') applyCalm();
  changed();
}
export const changed = () => window.dispatchEvent(new Event(EVENT));
const watch = fn => { window.addEventListener(EVENT, fn); return () => window.removeEventListener(EVENT, fn); };
export const usePref = name => useSyncExternalStore(watch, () => getPref(name));
/** Any other saved text, kept live. `read` must return the same value while nothing changed. */
export const useSaved = read => useSyncExternalStore(watch, read);

// index.css switches every CSS animation off under html[data-calm].
export function applyCalm() {
  if (typeof document === 'undefined') return;
  if (getPref('calm')) document.documentElement.dataset.calm = ''; else delete document.documentElement.dataset.calm;
}

// What this phone remembers about one profile (its Home look, milestones already
// shown...) sits under "reborn:<thing>:<name>". Names can't contain ":".
const own = name => Object.keys(localStorage).filter(k => k.startsWith('reborn:') && k.endsWith(`:${name}`));
export function moveProfilePrefs(from, to) {
  try {
    for (const k of own(from)) { localStorage.setItem(k.slice(0, -from.length) + to, localStorage.getItem(k)); localStorage.removeItem(k); }
  } catch { /* not important: the look goes back to the default */ }
}
export function dropProfilePrefs(name) {
  try { own(name).forEach(k => localStorage.removeItem(k)); } catch { /* not important */ }
}
