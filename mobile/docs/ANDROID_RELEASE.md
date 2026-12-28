# Android release build

The release APK is built locally with a dedicated non-debug signing key and TinyASR only. The generated `android` project, signing material, local JDK, and pinned TinyASR build artifacts are ignored by source control. The Android module refuses to build unless the verified TinyASR assets and native library are supplied.

## Prerequisites

- Android SDK at `E:\Android\Sdk`
- JDK 21 (the local ignored copy is under `.tools\temurin21`)
- Node dependencies installed with `npm.cmd ci`
- The ignored release key at `.signing\ombor-release.jks`
- The release password available only through `OMBOR_RELEASE_PASSWORD`

The local password is stored in `.signing\password.clixml` using Windows DPAPI. It is machine/user scoped and is not portable. Back up the keystore securely: losing it prevents future APKs from upgrading this package on devices that already installed it.

## Build

For the hosted API release, run this from `E:\AdminShoeStoreApp\mobile`:

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\scripts\build-hosted-apk.ps1
```

The script prepares the pinned TinyASR model and native library, increments
`android.versionCode`, builds with the existing release signing key, verifies
the APK signature, package, TinyASR entries, absence of Vosk files, and
`https://ombor.me` API origin, then replaces
`E:\AdminShoeStoreApp\artifacts\Ombor-latest.apk`.
Keep the release keystore: Android can upgrade the installed app only when later
builds use the same signing key.

The native project is generated and ignored. From `E:\AdminShoeStoreApp\mobile`, regenerate it and immediately apply the tracked release patch:

```powershell
npx.cmd expo prebuild --platform android --clean --no-install
powershell.exe -ExecutionPolicy Bypass -File .\scripts\configure-android-release.ps1
```

`expo prebuild --clean` removes the prior native directory, so the configuration script must be run after every clean prebuild. It restores the dedicated release signing configuration and the arm64 ABI setting without embedding a password.

Then change to `E:\AdminShoeStoreApp\mobile\android` and build:

```powershell
$securePassword = Import-Clixml -LiteralPath '..\.signing\password.clixml'
$env:OMBOR_RELEASE_PASSWORD = [System.Net.NetworkCredential]::new('', $securePassword).Password
$env:JAVA_HOME = 'E:\AdminShoeStoreApp\mobile\.tools\temurin21\jdk-21.0.13+9'
$env:ANDROID_HOME = 'E:\Android\Sdk'
$env:ANDROID_SDK_ROOT = 'E:\Android\Sdk'
$env:NODE_ENV = 'production'
.\gradlew.bat assembleRelease --no-daemon
Remove-Item Env:OMBOR_RELEASE_PASSWORD
```

The configuration script sets `reactNativeArchitectures=arm64-v8a` to avoid Windows path-length failures in the 32-bit native build. Change the tracked script only if another ABI is required and build from a shorter checkout path.

## Verify

```powershell
E:\Android\Sdk\build-tools\36.0.0\apksigner.bat verify --verbose --print-certs .\app\build\outputs\apk\release\app-release.apk
E:\Android\Sdk\build-tools\36.0.0\aapt.exe dump badging .\app\build\outputs\apk\release\app-release.apk
Get-FileHash -Algorithm SHA256 .\app\build\outputs\apk\release\app-release.apk
```

Before publishing a later build, increment `android.versionCode` in `app.json`. A Play Store release should use an owner-controlled production key or Play App Signing rather than this local test/distribution key.
