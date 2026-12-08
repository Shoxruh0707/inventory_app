param(
    [Parameter(Mandatory)][string]$Address,
    [Parameter(Mandatory)][string]$OutputPath
)

$ErrorActionPreference = 'Stop'
$mobile = Split-Path -Parent $PSScriptRoot
$settings = @{
    OMBOR_LAN_BUILD = '1'
    EXPO_PUBLIC_API_ORIGIN = "http://${Address}:4173"
    NODE_ENV = 'production'
}

if (-not $env:JAVA_HOME) {
    $jdk = Get-ChildItem -Directory (Join-Path $mobile '.tools\temurin21') -ErrorAction SilentlyContinue |
        Where-Object { Test-Path (Join-Path $_.FullName 'bin\java.exe') } | Select-Object -First 1
    if (-not $jdk) { throw 'Set JAVA_HOME to a JDK 21 installation.' }
    $settings.JAVA_HOME = $jdk.FullName
}
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = 'E:\Android\Sdk' }
$signer = Join-Path $sdk 'build-tools\36.0.0\apksigner.bat'
if (-not (Test-Path -LiteralPath $signer)) { throw 'Android SDK Build Tools 36.0.0 are required.' }
$settings.ANDROID_HOME = $sdk
$settings.ANDROID_SDK_ROOT = $sdk

if (-not $env:OMBOR_RELEASE_PASSWORD) {
    $password = Import-Clixml -LiteralPath (Join-Path $mobile '.signing\password.clixml')
    $settings.OMBOR_RELEASE_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
}
if (-not (Test-Path -LiteralPath (Join-Path $mobile '.signing\ombor-release.jks'))) {
    throw 'The local Android release keystore is missing. See mobile/docs/ANDROID_RELEASE.md.'
}

$previous = @{}
Push-Location $mobile
try {
    foreach ($key in $settings.Keys) {
        $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
        [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
    }
    if (-not (Test-Path -LiteralPath 'node_modules\.bin\expo.cmd')) {
        npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'Mobile dependency installation failed.' }
    }
    & .\node_modules\.bin\expo.cmd prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw 'Expo Android prebuild failed.' }
    & (Join-Path $PSScriptRoot 'configure-android-release.ps1')
    Push-Location android
    try {
        & .\gradlew.bat assembleRelease :app:createBundleReleaseJsAndAssets --rerun --no-daemon --console=plain
        if ($LASTEXITCODE -ne 0) { throw 'Android APK build failed.' }
        $apk = 'app\build\outputs\apk\release\app-release.apk'
        & $signer verify $apk
        if ($LASTEXITCODE -ne 0) { throw 'Android APK signature verification failed.' }
        $bundle = [IO.File]::ReadAllBytes((Resolve-Path 'app\build\generated\assets\react\release\index.android.bundle'))
        if (-not [Text.Encoding]::ASCII.GetString($bundle).Contains($settings.EXPO_PUBLIC_API_ORIGIN)) {
            throw 'The Android bundle does not contain the selected Wi-Fi address.'
        }
        Copy-Item -LiteralPath $apk -Destination $OutputPath -Force
    } finally { Pop-Location }
} finally {
    foreach ($key in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process')
    }
    Pop-Location
}
