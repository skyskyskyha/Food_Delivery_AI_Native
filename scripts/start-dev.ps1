$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot

function Stop-PortProcess {
  param (
    [int]$Port
  )

  $connections = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique

  foreach ($processId in $connections) {
    if ($processId -and $processId -ne 0) {
      try {
        Stop-Process -Id $processId -Force -ErrorAction Stop
        Write-Host "Stopped process $processId on port $Port"
      } catch {
        Write-Warning "Failed to stop process $processId on port ${Port}: $($_.Exception.Message)"
      }
    }
  }
}

Write-Host "Checking occupied ports..."
Stop-PortProcess -Port 4000
Stop-PortProcess -Port 5173

Write-Host "Starting backend..."
Start-Process powershell -WorkingDirectory $projectRoot -ArgumentList @(
  "-NoExit",
  "-Command",
  "cd '$projectRoot'; npm run start:server"
)

Write-Host "Starting frontend..."
Start-Process powershell -WorkingDirectory $projectRoot -ArgumentList @(
  "-NoExit",
  "-Command",
  "cd '$projectRoot'; npm run dev:web"
)

Write-Host ""
Write-Host "Backend:  http://localhost:4000/api/health"
Write-Host "Frontend: http://localhost:5173"
Write-Host "Merchant: http://localhost:5173/#merchant"
