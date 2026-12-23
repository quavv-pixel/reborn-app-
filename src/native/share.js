// Getting a file (or a line of text) out of the store app.
//
// On the website a backup is "downloaded" with a hidden link. Inside an
// Android app that link does nothing at all, so a backup would look saved
// without existing anywhere. The store app writes the file to its temporary
// folder instead and opens the phone's own share sheet: Files, iCloud Drive,
// Google Drive, WhatsApp, email...
//
// Only loaded inside the store app (see isNativeApp in ../platform.js).
const FOLDER = 'share'; // inside the app's cache folder

/** A name every phone accepts: no slashes, colons or other special signs. */
export function safeFileName(name) {
  const s = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').replace(/^[.\s-]+/, '').trim();
  return s.slice(-100) || 'reborn-file';
}

/** Closing the share sheet is a choice, not an error. */
export const wasCancelled = e => /cancel|abort/i.test(`${(e && e.name) || ''} ${(e && e.message) || ''}`);

const toBase64 = blob => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] || '');
  r.onerror = () => reject(r.error || new Error('Could not read the file'));
  r.readAsDataURL(blob);
});

// Plugins stay wrapped in an object (see the note in reminders.js).
const load = async () => {
  const [f, s] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  return { FS: f.Filesystem, Directory: f.Directory, Share: s.Share };
};

/** Opens the share sheet with one file. Returns 'shared' or 'cancelled'; throws if it failed. */
export async function shareFile({ name, blob, title, text }) {
  const { FS, Directory, Share } = await load();
  // Clear files from earlier shares: they can hold someone's whole backup.
  await FS.rmdir({ path: FOLDER, directory: Directory.Cache, recursive: true }).catch(() => {});
  const { uri } = await FS.writeFile({
    path: `${FOLDER}/${safeFileName(name)}`, directory: Directory.Cache, recursive: true, data: await toBase64(blob),
  });
  try {
    await Share.share({ title, text, files: [uri], dialogTitle: title });
    return 'shared';
  } catch (e) {
    if (wasCancelled(e)) return 'cancelled';
    throw e;
  }
}

/** Opens the share sheet with some text. */
export async function shareText(text) {
  const { Share } = await load();
  try { await Share.share({ text }); return 'shared'; }
  catch (e) { if (wasCancelled(e)) return 'cancelled'; throw e; }
}
