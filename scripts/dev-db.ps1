# Starts/stops the local RaktaSetu PostgreSQL cluster.
#
# The machine may already have a PostgreSQL service with an unknown password.
# This script uses the installed binaries to run an isolated, non-admin cluster
# on port 5433 with trust auth for local development only.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts/dev-db.ps1 start
#   powershell -ExecutionPolicy Bypass -File scripts/dev-db.ps1 status
#   powershell -ExecutionPolicy Bypass -File scripts/dev-db.ps1 stop
param(
  [ValidateSet('start', 'stop', 'status')]
  [string]$Action = 'start'
)

$ErrorActionPreference = 'Stop'

$pgBin = if ($env:RaktasetuPgBin) { $env:RaktasetuPgBin } else { 'C:\Program Files\PostgreSQL\18\bin' }
$dataDir = Join-Path $env:LOCALAPPDATA 'raktasetu\pgdata'
$logFile = Join-Path $env:LOCALAPPDATA 'raktasetu\pg.log'
$port = 5433

$pgCtl = Join-Path $pgBin 'pg_ctl.exe'
if (-not (Test-Path $pgCtl)) {
  throw "PostgreSQL binaries not found at $pgBin. Install PostgreSQL or set `$env:RaktasetuPgBin."
}

if (-not (Test-Path $dataDir)) {
  if ($Action -ne 'start') { throw "No local cluster at $dataDir. Run 'start' first." }
  Write-Host "Initializing local PostgreSQL cluster at $dataDir ..."
  New-Item -ItemType Directory -Force -Path (Split-Path $dataDir) | Out-Null
  & (Join-Path $pgBin 'initdb.exe') -D $dataDir -U raktasetu --auth=trust --encoding=UTF8 --locale=C
  if ($LASTEXITCODE -ne 0) { throw 'initdb failed' }
}

switch ($Action) {
  'start' {
    & $pgCtl -D $dataDir -l $logFile -o "-p $port" start
    if ($LASTEXITCODE -eq 0) {
      & (Join-Path $pgBin 'createdb.exe') -h 127.0.0.1 -p $port -U raktasetu raktasetu 2>$null
      Write-Host "PostgreSQL ready: postgresql://raktasetu:raktasetu@127.0.0.1:$port/raktasetu"
    }
  }
  'stop' { & $pgCtl -D $dataDir stop }
  'status' { & $pgCtl -D $dataDir status }
}
