$ErrorActionPreference = 'Stop'
$port = 3000
Set-Location -LiteralPath $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js was not found. Install Node.js 22.13 or newer first.'
}

$nodeVersion = [version]((node --version).TrimStart('v'))
if ($nodeVersion -lt [version]'22.13.0') {
    throw "Node.js 22.13 or newer is required; found $nodeVersion."
}

$owners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
foreach ($ownerId in $owners) {
    if ($ownerId -eq $PID -or $ownerId -eq 0) {
        throw "Cannot stop process $ownerId on port $port."
    }
    $process = Get-Process -Id $ownerId -ErrorAction SilentlyContinue
    if ($null -ne $process) {
        Write-Host "Stopping process $($process.ProcessName) (PID $ownerId) listening on port $port..."
        Stop-Process -Id $ownerId -Force
        Wait-Process -Id $ownerId -Timeout 10 -ErrorAction SilentlyContinue
    }
}

$remaining = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
if ($remaining.Count -gt 0) {
    throw "Port $port is still in use. Check process permissions and try again."
}

$env:PORT = "$port"
Write-Host "Starting Account at http://127.0.0.1:$port ..."
node server.js
exit $LASTEXITCODE
