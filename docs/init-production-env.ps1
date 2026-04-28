param()

$ErrorActionPreference = "Stop"

function Copy-IfMissing {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Source,
    [Parameter(Mandatory = $true)]
    [string]$Destination
  )

  if (-not (Test-Path $Source)) {
    throw "Missing template file: $Source"
  }

  if (Test-Path $Destination) {
    Write-Host "Skip (already exists): $Destination"
    return
  }

  Copy-Item -Path $Source -Destination $Destination
  Write-Host "Created: $Destination"
}

Write-Host ""
Write-Host "STAVION init production env"
Write-Host ""

Copy-IfMissing -Source "app/.env.production.example" -Destination "app/.env.production"
Copy-IfMissing -Source "public/.env.production.example" -Destination "public/.env.production"

Write-Host ""
Write-Host "Done. Doplň hodnoty v .env.production souborech."
