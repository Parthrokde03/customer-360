param([string]$Architecture = 'arm64-v8a')
$ErrorActionPreference = 'Stop'
$mobileRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not $env:JAVA_HOME -or -not (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe'))) {
    $env:JAVA_HOME = Split-Path (Split-Path (Get-Command java.exe).Source)
}
$drive = @('S:','T:','U:','V:','W:','X:','Y:','Z:') | Where-Object { -not (Test-Path ($_ + '\')) } | Select-Object -First 1
if (-not $drive) { throw 'No free temporary drive letter is available for the native build.' }
& subst.exe $drive $mobileRoot
if ($LASTEXITCODE -ne 0) { throw 'Unable to create the temporary short workspace path.' }
$previousCache = $env:CUSTOMER360_NATIVE_CACHE
Push-Location $mobileRoot
try {
    $env:CUSTOMER360_NATIVE_CACHE = $drive + '\.native-cache'
    & npx.cmd expo prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw 'Android project generation failed.' }
    Push-Location (Join-Path $mobileRoot 'android')
    try {
        & .\gradlew.bat assembleRelease "-PreactNativeArchitectures=$Architecture" '-Pandroid.enableMinifyInReleaseBuilds=false' '-Pandroid.enableShrinkResourcesInReleaseBuilds=false' --max-workers=2 --no-daemon --console=plain
        if ($LASTEXITCODE -ne 0) { throw 'Android APK compilation failed.' }
    } finally { Pop-Location }
    Write-Output (Join-Path $mobileRoot 'android\app\build\outputs\apk\release\app-release.apk')
} finally {
    Pop-Location
    $env:CUSTOMER360_NATIVE_CACHE = $previousCache
    & subst.exe $drive /D
}
