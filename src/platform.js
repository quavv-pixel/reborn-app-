// Which kind of REBORN is running.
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
export const isNativeApp = import.meta.env.MODE === 'native';

// Where links in emails (sign-up confirm, password reset) should open. On the
// website that's the site itself; inside the store app the page's own address
// (capacitor://localhost) means nothing to an email, so use the website.
export const WEB_URL = (import.meta.env.VITE_SITE_URL || 'https://reborn-app-nine.vercel.app/').replace(/\/?$/, '/');
