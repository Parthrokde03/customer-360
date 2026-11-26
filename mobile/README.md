# Native Customer 360

This is the native Expo/React Native companion, with Expo Router navigation.

## Sign in

Open the app and enter your Customer 360 work email and password. The release connects to the production workspace and uses the same account and permissions as the web app. Sign out from Alerts when finished.

Features: customer history/brief, quick feedback, keyboard dictation, action progress/closure/confirmation, PDF/image evidence picker, current alerts and opt-in device due-date reminders. Refresh local reminders after due dates change. Sign-out clears credentials and device reminders. Network access is required.

## Source and local build

```powershell
npm ci
npx tsc --noEmit
npx expo lint
npx expo start
```

For a locally installable APK, install Android SDK 37/build tools 37, NDK 28.2.13676358, and JDK 17. Set `ANDROID_HOME` and `JAVA_HOME`, then:

```powershell
.\scripts\build-android.ps1
```

Artifact: `android/app/build/outputs/apk/release/app-release.apk`. The script temporarily maps the existing mobile workspace to a free drive letter and puts native build intermediates in `.native-cache` to avoid Windows path-length limits. It removes its drive mapping afterward. The default architecture is arm64 for Android phones; use `-Architecture 'arm64-v8a,x86_64'` to include emulator support.

This local evaluation APK is debug-key signed and bundles JavaScript; it is not an app-store release. The config plugin pins the complete local NDK version; generated Android files are not hand edited. iOS packaging requires macOS.

No physical device or configured emulator was available in the review environment. Type/build/API checks do not replace a device walkthrough of navigation, dictation, evidence picking and notification permissions. Nothing has been uploaded or published.
