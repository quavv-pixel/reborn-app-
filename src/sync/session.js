// Should this visit load the cloud-sync library right away?
//
// The Supabase library is the biggest download in the app (~60 KB zipped),
// and the first screen waits for it when it loads at startup. Most people
// never make an account, so at startup we only load it when this visit
// might actually be signed in:
//   - a saved sign-in exists on this device (Supabase keeps it under
//     storage keys starting with "reborn-auth"), or
//   - the page was opened from an account email (confirm-your-email or
//     reset-password link), which carries a token in the address.
// Everyone else gets it later, only when they use the Account form.
// Kept free of Vite-only code so test/sync.test.js can run it in Node.
export const AUTH_STORAGE_KEY = 'reborn-auth';

const EMAIL_LINK = /(?:^|[#?&])(access_token|refresh_token|code|token_hash|error_description)=/;

export function mightBeSignedIn(location, storage) {
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(AUTH_STORAGE_KEY)) return true;
    }
  } catch { /* storage blocked (private mode): fall through to the link check */ }
  const where = `${(location && location.hash) || ''}&${(location && location.search) || ''}`;
  return EMAIL_LINK.test(where);
}

// Turns raw errors into words people understand. When the cloud can't be
// reached at all, phones only say "Load failed" (iPhone) or "Failed to
// fetch" (Chrome), which tells nobody anything.
export function friendlyError(e) {
  const msg = (e && e.message) || String(e || '');
  const network = /load failed|failed to fetch|networkerror|network request failed|fetch failed|err_name_not_resolved|importing a module script failed|error loading dynamically imported module/i.test(msg)
    || (e && e.name === 'AuthRetryableFetchError');
  if (!network) return msg;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return "You're offline. Connect to the internet and try again.";
  }
  return "Can't reach the Trackrise cloud right now, so this didn't go through. Your data on this phone is safe. Please try again later.";
}
