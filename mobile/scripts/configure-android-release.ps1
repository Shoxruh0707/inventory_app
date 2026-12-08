param(
    [string]$AndroidDirectory = (Join-Path (Split-Path -Parent $PSScriptRoot) 'android')
)

$ErrorActionPreference = 'Stop'
$gradleFile = Join-Path $AndroidDirectory 'app\build.gradle'
$propertiesFile = Join-Path $AndroidDirectory 'gradle.properties'

if (-not (Test-Path -LiteralPath $gradleFile) -or -not (Test-Path -LiteralPath $propertiesFile)) {
    throw 'Generated Android files are missing. Run Expo prebuild before this script.'
}

$utf8 = [System.Text.UTF8Encoding]::new($false)
$gradle = [System.IO.File]::ReadAllText($gradleFile)

if ($gradle -notmatch "(?m)^\s*release\s*\{\s*$" -or $gradle -notmatch 'OMBOR_RELEASE_PASSWORD') {
    $signingPattern = "(?s)(signingConfigs\s*\{\s*debug\s*\{.*?keyPassword\s+'android'\s*\}\s*)(\})"
    if ($gradle -notmatch $signingPattern) {
        throw 'Could not locate the generated debug signing configuration.'
    }
    $releaseSigning = @'
        release {
            storeFile file('../../.signing/ombor-release.jks')
            storePassword System.getenv('OMBOR_RELEASE_PASSWORD')
            keyAlias 'ombor'
            keyPassword System.getenv('OMBOR_RELEASE_PASSWORD')
        }
'@
    $gradle = [regex]::Replace(
        $gradle,
        $signingPattern,
        { param($match) $match.Groups[1].Value + $releaseSigning + "`r`n    " + $match.Groups[2].Value },
        1
    )
}

$releasePattern = "(?s)(buildTypes\s*\{.*?release\s*\{.*?)(signingConfig\s+signingConfigs\.debug)"
if ($gradle -notmatch $releasePattern -and $gradle -notmatch "(?s)buildTypes\s*\{.*?release\s*\{.*?signingConfig\s+signingConfigs\.release") {
    throw 'Could not locate the generated release build type.'
}
$gradle = [regex]::Replace($gradle, $releasePattern, '${1}signingConfig signingConfigs.release', 1)
[System.IO.File]::WriteAllText($gradleFile, $gradle, $utf8)

$properties = [System.IO.File]::ReadAllText($propertiesFile)
if ($properties -notmatch '(?m)^reactNativeArchitectures=') {
    throw 'Could not locate reactNativeArchitectures in generated gradle.properties.'
}
$properties = [regex]::Replace(
    $properties,
    '(?m)^reactNativeArchitectures=.*$',
    'reactNativeArchitectures=arm64-v8a',
    1
)
[System.IO.File]::WriteAllText($propertiesFile, $properties, $utf8)

$verifiedGradle = [System.IO.File]::ReadAllText($gradleFile)
$verifiedProperties = [System.IO.File]::ReadAllText($propertiesFile)
if (
    $verifiedGradle -notmatch 'OMBOR_RELEASE_PASSWORD' -or
    $verifiedGradle -notmatch 'signingConfig\s+signingConfigs\.release' -or
    $verifiedProperties -notmatch '(?m)^reactNativeArchitectures=arm64-v8a$'
) {
    throw 'Release configuration verification failed.'
}

Write-Host 'Configured generated Android project for arm64 release signing.'
