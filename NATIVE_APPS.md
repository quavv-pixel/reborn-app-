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
- Nothing is sold: no "Upgrade to Pro", Stripe or refund links. Apple and
  Google reject apps that send people to an outside checkout for app features.
- Privacy and Terms open the live website pages in the phone's browser.

## Phone features (store apps only)

- **Reminders** (`src/native/reminders.js`): the bell hands the phone a daily
  alarm for every habit with a time, so reminders show even with REBORN
  closed or after a restart. Android may deliver them a few minutes late
  unless the person allows "Alarms & reminders" for REBORN in Settings.
- **File copy of the data** (`src/native/durable.js`): every save is also
  written to the app's private files (included in the phone's iCloud /
  Google backup). If the phone clears the web view's storage, the data is put
  back on the next open. The cloud sign-in token is not copied.
  Erasing on purpose ("Delete my account", "Sign out & clear this device")
  deletes this copy too.
- **Back button** (`src/native/back.js`, Android): closes the open screen, then
  goes to Home, and only from Home leaves the app.
- **Sharing files** (`src/native/share.js`): backups, plans, cards, the calendar
  file and gym exports go through the phone's share sheet. Downloads don't work
  inside an Android app.
- Tested by `npm run test:e2e:native` (the store build in Chromium, using the
  plugins' web fallbacks) and `test/native.test.js`.

## Version numbers

The version people see is `version` in `package.json` (Android reads it from
there; for iPhone set `MARKETING_VERSION` in Xcode to the same). Android's
upload number goes up by itself with every "Store builds" run.

## Google Play upload key (once, about 10 minutes, only you)

Google needs every upload signed with your own key. Do this on your computer
(it needs Java, which comes with Android Studio) and never send the file or
password to anyone, including in chat.

1. Make the key. It asks for a password and your name:

   ```bash
   keytool -genkeypair -v -keystore reborn-upload.jks -alias reborn -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Put `reborn-upload.jks` and its password in your password manager.
3. Turn the file into text. Windows PowerShell:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("reborn-upload.jks")) | Set-Clipboard
   ```

4. GitHub → the repository → Settings → Secrets and variables → Actions → New
   repository secret, four times: `ANDROID_KEYSTORE_BASE64` (paste),
   `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`reborn`) and
   `ANDROID_KEY_PASSWORD` (same password).
5. On the **Variables** tab next to it add `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY`, the same public values as in Vercel.
6. Actions → **Store builds** → Run workflow. Download **reborn-google-play**
   and upload the `.aab` in the Play Console.

## iPhone upload (after joining the Apple Developer Program)

Every pull request already proves the App Store version compiles. To send it
to Apple, open `ios/App/App.xcodeproj` on a Mac (or connect the repository to a
cloud Mac service such as Codemagic), choose your team under Signing, then
Product → Archive → Distribute App.

## Still to do before the stores

1. Apple Developer Program ($99/year) and Google Play Console ($25 once).
2. A unique store name (another app is already called "ReBorn").
3. Cloud sync working (Supabase restored), so data survives reinstalling.
4. Pro payments through Apple / Google where their rules require it.
5. Store listing: screenshots, description, privacy page details, age rating.
