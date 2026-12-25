// Android's back button / back swipe.
//
// Without this, "back" with a screen open (My plan, the guide, history...)
// leaves REBORN altogether. LifeTracker listens for BACK_EVENT and decides:
// close the top screen, then go to Home, and only from Home leave the app.
//
// Only loaded inside the store app (see isNativeApp in ../platform.js).
export const BACK_EVENT = 'reborn:back';

const load = () => import('@capacitor/app').then(m => ({ App: m.App })); // wrapped: see reminders.js

export async function listenForBack() {
  try { await (await load()).App.addListener('backButton', () => window.dispatchEvent(new Event(BACK_EVENT))); } catch { /* iPhone and web: no back button */ }
}
/** Leave the app the way Home does: it stays open in the background. */
export async function leaveApp() {
  try { await (await load()).App.minimizeApp(); } catch { /* web */ }
}

/** Closes the top full-screen dialog or open menu, the same way the Escape key does. True if there was one. */
export function closeTopDialog(doc = document) {
  const open = doc.querySelectorAll('[role="dialog"][aria-modal="true"], [role="menu"]');
  const top = open[open.length - 1];
  if (!top) return false;
  top.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return true;
}
