param([ValidateRange(1,65535)][int]$Port = 5183)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Use-DevEnvironment.ps1')
& (Join-Path $projectRoot 'backend/gradlew.bat') -p (Join-Path $projectRoot 'backend') stageLocalBackend
if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' }
$env:JIBRO_VERIFY_PORT = [string]$Port
Push-Location (Join-Path $projectRoot 'frontend')
try {
    & node scripts/verify-preparation.mjs ../backend/build/local-runtime/jibro.jar
    if ($LASTEXITCODE -ne 0) { throw 'Preparation browser verification failed.' }
} finally { Pop-Location }
