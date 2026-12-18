# REBORN on the App Store and Google Play

The phone apps are the same REBORN code, packed into a real iPhone and Android
app with [Capacitor](https://capacitorjs.com). The website keeps working
exactly as before.

| Folder / file | What it is |
| --- | --- |
| `capacitor.config.json` | App name (REBORN), app ID (`com.rebornlife.app`), colors |
| `android/` | The Android Studio project |
| `ios/` | The Xcode project (iPhone) |
| `src/platform.js` | `isNativeApp`: switches off website-only parts inside the store apps |
| `scripts/make-native-icons.mjs` | Draws the app icons and launch screens from the logo |
| `.github/workflows/native.yml` | Builds both apps on every change that touches them |

**App ID:** `com.rebornlife.app` can still be changed now, but never after the
first upload to either store. Change it in `capacitor.config.json`, then in
`android/app/build.gradle` (`namespace`, `applicationId`) and the Xcode
project's bundle identifier.

## Build the apps

```bash
npm run build:native      # build the app in "native" mode and copy it into android/ and ios/
```

- **Android:** `npm run open:android` opens Android Studio (Run ▶ on a phone or emulator).
  Without Android Studio: `cd android && ./gradlew assembleDebug` makes
  `android/app/build/outputs/apk/debug/app-debug.apk`.
  Every pull request that touches the apps also builds this .apk on GitHub:
  Actions → "Phone apps" → the run → Artifacts → `reborn-android-debug`.
- **iPhone:** needs a Mac with Xcode (or a cloud Mac service such as Codemagic).
  `npm run open:ios`, pick a simulator or your iPhone, press Run.
  GitHub also checks that the iPhone project compiles (simulator build, no signing).

After changing the logo: `node scripts/make-native-icons.mjs`.

## What's different inside the store apps

- No offline service worker: the app's files are already on the phone.
- No web push and no Vercel analytics (they only exist on the website).
- Sign-up and password-reset emails link to the website, since the app's
  own address (`capacitor://localhost`) means nothing in an email.
- The website's password gate doesn't apply: the app's files are on the phone.

## Still to do before the stores

1. Native notifications for reminders, and native data saving.
2. Apple Developer Program ($99/year) and Google Play Console ($25 once).
3. A unique store name (another app is already called "ReBorn").
4. Cloud sync working (Supabase restored), so data survives reinstalling.
5. Pro payments through Apple / Google where their rules require it.
6. Store listing: screenshots, description, privacy page details, age rating.
