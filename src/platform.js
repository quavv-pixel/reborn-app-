// Which kind of Trackrise is running.
//
// The same code ships two ways:
//   - the website / Home Screen web app (`npm run build`), served by Vercel
//   - the App Store / Google Play app (`npm run build:native`), where
//     Capacitor packs the built files inside a real iPhone/Android app.
//
// The store app loads its files from inside the app itself, so the
// website-only parts are switched off there: the offline service worker
// (the app is already offline), web push (store apps get native
// notifications instead) and links back to the site use its real address.
// Each setting is named in full on purpose: a bare `import.meta.env` makes the build copy the
// WHOLE settings list (git author, old database address) into a public file.
const setting = read => { try { return read(); } catch { return undefined; } }; // no env: unit tests in Node
export const isNativeApp = setting(() => import.meta.env.MODE) === 'native';

// Where links in emails (sign-up confirm, password reset) should open. On the
// website that's the site itself; inside the store app the page's own address
// (capacitor://localhost) means nothing to an email, so use the website.
export const WEB_URL = (setting(() => import.meta.env.VITE_SITE_URL) || 'https://reborn-app-nine.vercel.app/').replace(/\/?$/, '/');

// Privacy, Terms, Refunds. In the store app these open the live pages in the
// phone's browser: the app's own address can't be opened outside the app.
export const legalUrl = page => `${isNativeApp ? WEB_URL : import.meta.env.BASE_URL}${page}.html`;

// Folders with their own page (Gym Progress). The store app only finds the
// page when its file is named; "gym-progress/" would open Trackrise's Home again.
export const pageUrl = folder => `${import.meta.env.BASE_URL}${folder}${isNativeApp ? 'index.html' : ''}`;
