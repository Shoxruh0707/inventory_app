param(
    [string]$DemoPath = 'E:\Speech-to-text-Uzbek',
    [string]$CargoPath = "$env:USERPROFILE\.cargo\bin\cargo.exe"
)

$ErrorActionPreference = 'Stop'
$revision = 'f23187c8fe49c6a6bb6ddf4ff887a8dfa25d9784'
$mobile = Split-Path -Parent $PSScriptRoot
$work = Join-Path $mobile '.tools\tinyasr-f23187c'
$source = Join-Path $work 'source'
$artifacts = Join-Path $work 'artifacts'
$assets = Join-Path $artifacts 'assets'
$native = Join-Path $artifacts 'jniLibs\arm64-v8a'
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { 'E:\Android\Sdk' }
$llvm = Join-Path $sdk 'ndk\27.1.12297006\toolchains\llvm\prebuilt\windows-x86_64\bin'
$clang = Join-Path $llvm 'clang.exe'
if (-not (Test-Path -LiteralPath $clang)) { throw 'Android NDK 27.1.12297006 is required.' }
if (-not (Test-Path -LiteralPath $CargoPath)) { throw 'Install Rust with the aarch64-linux-android target.' }
& $CargoPath --version
if ($LASTEXITCODE -ne 0) { throw 'Rust installation is incomplete.' }

New-Item -ItemType Directory -Force -Path $source,$assets,$native | Out-Null
if (-not (Test-Path -LiteralPath (Join-Path $source '.git'))) {
    git init --quiet $source
    if ($LASTEXITCODE -ne 0) { throw 'Could not initialize the TinyASR source directory.' }
}
$head = git -C $source rev-parse --verify --quiet HEAD
if ($head -ne $revision) {
    git -C $source fetch --depth 1 --filter=blob:none https://github.com/dkaraush/tinyasr.git $revision
    if ($LASTEXITCODE -ne 0) { throw 'Could not fetch the pinned TinyASR source.' }
    git -C $source sparse-checkout set src include
    if ($LASTEXITCODE -ne 0) { throw 'Could not select the TinyASR source files.' }
    git -C $source checkout --quiet --detach FETCH_HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Could not check out the pinned TinyASR source.' }
}

$models = @{
    'uz.tzf.gz' = '525696FB30A35CA5ADB5615FAEC55553F451B9C2AA5401B33FA15BEC2AE833B6'
    'silero_vad.onnx.gz' = '4F4FD094F7D05A852D037C5C190C91FD2C0B87047F4F788DA63AD7322E7FBC13'
}
foreach ($name in $models.Keys) {
    $model = Join-Path $DemoPath "vendor\tinyasr\models\$name"
    if ((Get-FileHash -LiteralPath $model -Algorithm SHA256).Hash -ne $models[$name]) {
        throw "TinyASR model checksum mismatch: $name"
    }
    Copy-Item -LiteralPath $model -Destination (Join-Path $assets ([IO.Path]::ChangeExtension($name, '.gzip'))) -Force
    $oldAsset = Join-Path $assets $name
    if (Test-Path -LiteralPath $oldAsset -PathType Leaf) { Remove-Item -LiteralPath $oldAsset }
}
Copy-Item -LiteralPath (Join-Path $source 'LICENSE') -Destination (Join-Path $assets 'tinyasr-LICENSE.txt') -Force

Push-Location $source
try {
    & $CargoPath rustc --release --target aarch64-linux-android --features c-api --lib --crate-type cdylib -- -C "linker=$clang" -C 'link-arg=--target=aarch64-linux-android24' -C 'link-arg=-Wl,-z,max-page-size=16384'
    if ($LASTEXITCODE -ne 0) { throw 'TinyASR Android cross-compilation failed.' }
} finally { Pop-Location }
Copy-Item -LiteralPath (Join-Path $source 'target\aarch64-linux-android\release\libtinyasr.so') -Destination $native -Force

foreach ($relative in @('assets\uz.tzf.gzip','assets\silero_vad.onnx.gzip','assets\tinyasr-LICENSE.txt','jniLibs\arm64-v8a\libtinyasr.so')) {
    if (-not (Test-Path -LiteralPath (Join-Path $artifacts $relative) -PathType Leaf)) {
        throw "TinyASR artifact missing: $relative"
    }
}
Write-Host "Prepared verified TinyASR artifacts at $artifacts"
