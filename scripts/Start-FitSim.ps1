# Start the existing local stack without resetting data or leaving servers tied to a chat command.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$pythonPath = Join-Path $projectRoot 'backend/.venv/Scripts/python.exe'
$vitePath = Join-Path $projectRoot 'frontend/node_modules/vite/bin/vite.js'
$nodePath = (Get-Command node -ErrorAction Stop).Source
if (!(Test-Path -LiteralPath $pythonPath) -or !(Test-Path -LiteralPath $vitePath)) {
    throw 'Install the documented frontend/backend dependencies first. No files were reset.'
}

function Test-FitSimEndpoint([string]$Url, [string]$ExpectedText) {
    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
        if ($response.Content -notmatch $ExpectedText) { throw "Port is serving a different application: $Url" }
        return $true
    } catch [System.Net.WebException] {
        return $false
    }
}

$logPrefix = Join-Path ([System.IO.Path]::GetTempPath()) ('fitsim-' + [guid]::NewGuid().ToString('N'))
if (!(Test-FitSimEndpoint 'http://127.0.0.1:8000/api/v1/health' 'fitsim-ai-api')) {
    $previousAuth = $env:ALLOW_DEV_FALLBACK_AUTH
    try {
        $env:ALLOW_DEV_FALLBACK_AUTH = 'true'
        Start-Process -FilePath $pythonPath -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8000' `
            -WorkingDirectory (Join-Path $projectRoot 'backend') -WindowStyle Hidden `
            -RedirectStandardOutput ($logPrefix + '-backend.log') -RedirectStandardError ($logPrefix + '-backend-error.log') | Out-Null
    } finally { $env:ALLOW_DEV_FALLBACK_AUTH = $previousAuth }
}
if (!(Test-FitSimEndpoint 'http://127.0.0.1:5173' 'FitSim')) {
    Start-Process -FilePath $nodePath -ArgumentList ('"' + $vitePath + '"'),'--host','127.0.0.1','--port','5173','--strictPort' `
        -WorkingDirectory (Join-Path $projectRoot 'frontend') -WindowStyle Hidden `
        -RedirectStandardOutput ($logPrefix + '-frontend.log') -RedirectStandardError ($logPrefix + '-frontend-error.log') | Out-Null
}
foreach ($endpoint in @(@('http://127.0.0.1:8000/api/v1/health','fitsim-ai-api'), @('http://127.0.0.1:8000/api/v1/ready','"status"\s*:\s*"ready"'), @('http://127.0.0.1:5173','FitSim'))) {
    $ready = $false
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        if (Test-FitSimEndpoint $endpoint[0] $endpoint[1]) { $ready = $true; break }
        Start-Sleep -Milliseconds 250
    }
    if (!$ready) {
        if ($endpoint[0] -like '*/ready') {
            throw "The API is running but the database, journal schema or exercise catalog is not ready. Check docs/DEPLOYMENT.md before migrating; no automatic reset was attempted."
        }
        throw "Startup failed for $($endpoint[0]). Inspect logs matching $logPrefix*"
    }
    Write-Output "Ready: $($endpoint[0])"
}
Write-Output "New-server logs (if started): $logPrefix*"
