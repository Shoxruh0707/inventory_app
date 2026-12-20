param(
    [string]$BackendDirectory = 'E:\AdminShoeStore',
    [string]$Address,
    [switch]$Rebuild
)

$ErrorActionPreference = 'Stop'
$backend = (Resolve-Path -LiteralPath $BackendDirectory).Path
if (-not (Test-Path -LiteralPath (Join-Path $backend 'server.js')) -or
    -not (Test-Path -LiteralPath (Join-Path $backend '.env'))) {
    throw 'Configure the backend .env and local MySQL first. See the backend README.'
}

$interfaces = Get-NetIPConfiguration | Where-Object { $_.IPv4Address }
if (-not $Address) {
    $wifi = $interfaces | Where-Object {
        $_.NetAdapter.NdisPhysicalMedium -in @(1, 9) -or $_.InterfaceAlias -match 'Wi.?Fi|WLAN|Wireless'
    } | Where-Object IPv4DefaultGateway | Select-Object -First 1
    $Address = $wifi.IPv4Address | Select-Object -First 1 -ExpandProperty IPAddress
}
if (-not $Address -or $Address -notin $interfaces.IPv4Address.IPAddress -or
    $Address -match '^(127\.|169\.254\.|0\.)') {
    throw 'No active Wi-Fi IPv4 address found. Connect to Wi-Fi or pass -Address with this PC''s LAN IPv4 address.'
}

$apk = Join-Path $PSScriptRoot "artifacts\Ombor-WiFi-$Address.apk"
$hasTinyAsr = $false
if (-not $Rebuild -and (Test-Path -LiteralPath $apk -PathType Leaf)) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    try {
        $archive = [IO.Compression.ZipFile]::OpenRead($apk)
        try {
            $hasTinyAsr = $null -ne $archive.GetEntry('assets/uz.tzf.gzip') -and
                $null -ne $archive.GetEntry('assets/silero_vad.onnx.gzip') -and
                $null -ne $archive.GetEntry('assets/tinyasr-LICENSE.txt') -and
                $null -ne $archive.GetEntry('lib/arm64-v8a/libtinyasr.so')
        } finally { $archive.Dispose() }
    } catch [System.IO.InvalidDataException] {
        Write-Warning 'The cached Wi-Fi APK is unreadable. Rebuilding it.'
    }
}
if (-not $hasTinyAsr) {
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $apk) | Out-Null
    & (Join-Path $PSScriptRoot 'mobile\scripts\build-tinyasr-test-apk.ps1') -Address $Address -OutputPath $apk
}

$origin = "http://${Address}:4173"
$settings = @{
    NODE_ENV = 'development'
    HOST = $Address
    PORT = '4173'
    PUBLIC_URL = $origin
    SESSION_COOKIE_SECURE = 'false'
    API_AUTH_REQUIRED = 'true'
    SWAGGER_ENABLED = 'false'
    OMBOR_LAN_APK = $apk
}
$previous = @{}
Push-Location $backend
try {
    foreach ($key in $settings.Keys) {
        $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
        [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
    }
    if (-not (Test-Path -LiteralPath 'node_modules\express\package.json')) {
        npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'Backend dependency installation failed.' }
    }
    Write-Host "Starting Ombor Wi-Fi. Open $origin on your phone once the backend is listening."
    & node server.js
    if ($LASTEXITCODE -ne 0) { throw "The local backend exited with code $LASTEXITCODE." }
} finally {
    foreach ($key in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process')
    }
    Pop-Location
}
