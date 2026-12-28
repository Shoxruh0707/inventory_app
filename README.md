# Ombor Wi-Fi for Android

Run this from `E:\AdminShoeStoreApp` in PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\run-wifi.ps1
```

Keep the window open. Connect the Android phone to the same Wi-Fi, open the HTTP address printed by the command in your phone's browser, and tap **Download the Android APK**. Open the downloaded file, allow installation from that browser if Android asks, and launch **Ombor Wi-Fi**. Sign in with an account in the local MySQL database.

The command uses the backend at `E:\AdminShoeStore`. It needs a configured backend `.env`, a running local MySQL instance, and an up-to-date schema. See the backend README for setup on a new machine. Use `-BackendDirectory` for a different checkout path.

The arm64 APK is cached by Wi-Fi address. The first run for a new address or with an older APK builds a signed APK with TinyASR Uzbek dictation. Building requires Rust with the `aarch64-linux-android` target, Android NDK `27.1.12297006`, and the pinned model files under `E:\Speech-to-text-Uzbek\vendor\tinyasr\models`. See [Android release build](mobile/docs/ANDROID_RELEASE.md) for JDK, SDK, and signing setup. Add `-Rebuild` after changing app source, then reinstall the downloaded APK. If the router changes the PC's address, run the command again and reinstall the APK from the new URL.

The APK and API use TCP port 4173. Use a trusted Wi-Fi network because this local connection uses HTTP. If the phone cannot open the address, check Windows Firewall's inbound access for Node.js on the active network profile and whether the router allows devices on that Wi-Fi network to reach each other.
