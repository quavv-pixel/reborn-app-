// A second, sturdier copy of Trackrise's saved data inside the store app.
//
// The app normally keeps everything in the web view's localStorage. Phones
// can clear that to free space, which would wipe every habit and workout. So
// the store app also writes a copy into its own private files folder, which
// the phone never clears on its own, and which the phone's normal backup
// (iCloud / Google) includes. When the app opens and its localStorage is
// empty but the file copy is there, the data is put back before the first
// screen draws.
//
// The sign-in token is left out on purpose: after a restore, signing in to
// the cloud again is safer than reviving an old token.
//
// Only loaded inside the store app (see isNativeApp in ../platform.js).
const FILE = 'reborn-data.json';
const DATA_KEY = 'ops-log:__all__';
// Sign-in secrets never go into the file copy: the cloud session
// ('reborn-auth' plus Supabase's helper keys like 'reborn-auth-code-verifier'
// and 'reborn-auth-user') and the self-hosted backend token.
const SKIP_PREFIXES = ['reborn-auth', 'reborn:api-token'];
const SKIP = { has: k => typeof k === 'string' && SKIP_PREFIXES.some(p => k.startsWith(p)) };

/** Everything in `store` (a localStorage-like object) as a plain object. */
export function snapshotOf(store) {
  const out = {};
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k != null && !SKIP.has(k)) out[k] = store.getItem(k);
  }
  return out;
}

/** Put a snapshot back, but only if `store` lost its data. Returns true if it did. */
export function restoreInto(store, snap) {
  if (!snap || typeof snap !== 'object' || typeof snap[DATA_KEY] !== 'string') return false;
  if (store.getItem(DATA_KEY)) return false; // data is there: never overwrite it
  for (const [k, v] of Object.entries(snap)) {
    if (typeof v === 'string' && !SKIP.has(k)) store.setItem(k, v);
  }
  return true;
}

const fs = () => import('@capacitor/filesystem');

/** Before the first screen: bring the data back if the web view lost it. */
export async function restoreIfWiped() {
  try {
    if (localStorage.getItem(DATA_KEY)) return false;
    const { Filesystem, Directory, Encoding } = await fs();
    const { data } = await Filesystem.readFile({ path: FILE, directory: Directory.Data, encoding: Encoding.UTF8 });
    return restoreInto(localStorage, JSON.parse(data));
  } catch {
    return false; // no copy yet (first open) or unreadable: start as normal
  }
}

let timer = null;
async function writeNow() {
  timer = null;
  try {
    if (!localStorage.getItem(DATA_KEY)) return; // never replace a good copy with nothing
    const { Filesystem, Directory, Encoding } = await fs();
    await Filesystem.writeFile({
      path: FILE, directory: Directory.Data, encoding: Encoding.UTF8,
      data: JSON.stringify(snapshotOf(localStorage)),
    });
  } catch { /* the localStorage copy is still there */ }
}

/** After a save: write the file copy shortly (many quick saves = one write). */
export function mirrorSoon() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(writeNow, 800);
}

/** The person chose to erase this phone's data: the copy has to go too, or it would come back. */
export async function forgetCopy() {
  if (timer) { clearTimeout(timer); timer = null; }
  const { Filesystem, Directory } = await fs();
  await Filesystem.deleteFile({ path: FILE, directory: Directory.Data }).catch(() => {}); // no copy yet
}

// Leaving the app: write straight away, in case the phone closes it.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (timer) clearTimeout(timer); writeNow(); }
});
