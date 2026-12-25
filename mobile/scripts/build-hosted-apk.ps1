param(
    [string]$OutputPath = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'artifacts\Ombor-latest.apk')
)

$ErrorActionPreference = 'Stop'
$mobile = Split-Path -Parent $PSScriptRoot
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { 'E:\Android\Sdk' }
$jdk = Get-ChildItem -Directory (Join-Path $mobile '.tools\temurin21') -ErrorAction SilentlyContinue |
    Where-Object { Test-Path (Join-Path $_.FullName 'bin\java.exe') } | Select-Object -First 1
if (-not $jdk) { throw 'JDK 21 is missing. See docs/ANDROID_RELEASE.md.' }
if (-not (Test-Path -LiteralPath (Join-Path $mobile '.signing\ombor-release.jks')) -or
    -not (Test-Path -LiteralPath (Join-Path $mobile '.signing\password.clixml'))) {
    throw 'The release keystore or its local password is missing. See docs/ANDROID_RELEASE.md.'
}
$signer = Join-Path $sdk 'build-tools\36.0.0\apksigner.bat'
$aapt = Join-Path $sdk 'build-tools\36.0.0\aapt.exe'
if (-not (Test-Path -LiteralPath $signer) -or -not (Test-Path -LiteralPath $aapt)) {
    throw 'Android SDK Build Tools 36.0.0 are required.'
}

$appJsonPath = Join-Path $mobile 'app.json'
$appJsonText = [System.IO.File]::ReadAllText($appJsonPath)
$appJson = $appJsonText | ConvertFrom-Json
$newVersionCode = [int]$appJson.expo.android.versionCode + 1
$updatedAppJson = [regex]::Replace($appJsonText, '("versionCode"\s*:\s*)\d+', { param($m) $m.Groups[1].Value + $newVersionCode }, 1)
if ($updatedAppJson -eq $appJsonText) { throw 'Could not increment android.versionCode.' }
[System.IO.File]::WriteAllText($appJsonPath, $updatedAppJson, [System.Text.UTF8Encoding]::new($false))

$password = Import-Clixml -LiteralPath (Join-Path $mobile '.signing\password.clixml')
$previous = @{}
$settings = @{
    JAVA_HOME = $jdk.FullName
    ANDROID_HOME = $sdk
    ANDROID_SDK_ROOT = $sdk
    NODE_ENV = 'production'
    EXPO_PUBLIC_API_ORIGIN = 'https://ombor.me'
    OMBOR_RELEASE_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
    OMBOR_TINYASR_ARTIFACTS = (Join-Path $mobile '.tools\tinyasr-f23187c\artifacts')
}
Push-Location $mobile
try {
    foreach ($key in $settings.Keys) {
        $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
        [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
    }
    [Environment]::SetEnvironmentVariable('OMBOR_LAN_BUILD', $null, 'Process')
    & (Join-Path $PSScriptRoot 'prepare-tinyasr-artifacts.ps1')
    if ($LASTEXITCODE -ne 0) { throw 'TinyASR artifact preparation failed.' }
    & .\node_modules\.bin\expo.cmd prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw 'Expo Android prebuild failed.' }
    & (Join-Path $PSScriptRoot 'configure-android-release.ps1')
    Push-Location android
    try {
        & .\gradlew.bat assembleRelease :app:createBundleReleaseJsAndAssets --rerun --no-daemon --console=plain
        if ($LASTEXITCODE -ne 0) { throw 'Android release APK build failed.' }
        $apk = 'app\build\outputs\apk\release\app-release.apk'
        & $signer verify --verbose $apk
        if ($LASTEXITCODE -ne 0) { throw 'Release APK signature verification failed.' }
        $metadata = (& $aapt dump badging $apk) -join [Environment]::NewLine
        if ($LASTEXITCODE -ne 0 -or $metadata -notmatch "package: name='me\.ombor\.mobile' versionCode='$newVersionCode'") {
            throw "Built APK metadata does not match package me.ombor.mobile versionCode $newVersionCode."
        }
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $archive = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path $apk))
        try {
            $entries = @($archive.Entries | ForEach-Object FullName)
            foreach ($entry in @('assets/uz.tzf.gzip','assets/silero_vad.onnx.gzip','assets/tinyasr-LICENSE.txt','lib/arm64-v8a/libtinyasr.so')) {
                if ($entry -notin $entries) { throw "APK is missing TinyASR entry $entry." }
            }
            $voskEntries = @($entries | Where-Object { $_ -match '(?i)vosk|uzbek-model-assets' })
            if ($voskEntries.Count -gt 0) { throw "APK unexpectedly contains Vosk files: $($voskEntries -join ', ')" }
        } finally { $archive.Dispose() }
        $bundle = [System.IO.File]::ReadAllBytes((Resolve-Path 'app\build\generated\assets\react\release\index.android.bundle'))
        if (-not [System.Text.Encoding]::ASCII.GetString($bundle).Contains('https://ombor.me')) {
            throw 'The APK bundle does not target https://ombor.me.'
        }
        $resolvedOutput = [System.IO.Path]::GetFullPath($OutputPath)
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $resolvedOutput) | Out-Null
        $temporaryOutput = $resolvedOutput + '.new'
        Copy-Item -LiteralPath $apk -Destination $temporaryOutput -Force
        Move-Item -LiteralPath $temporaryOutput -Destination $resolvedOutput -Force
        Write-Host "Built and verified versionCode $newVersionCode. Replaced $resolvedOutput"
    } finally { Pop-Location }
} finally {
    foreach ($key in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process')
    }
    Pop-Location
}
