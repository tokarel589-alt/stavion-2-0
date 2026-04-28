param(
  [switch]$Compact
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "STAVION release with Stripe prompt"
Write-Host ""
Write-Host "[1/2] Set STRIPE_API_KEY (interactive hidden prompt)..."
powershell -ExecutionPolicy Bypass -File ".\docs\secrets-set-stripe-api-key-prompt.ps1"
if ($LASTEXITCODE -ne 0) {
  Write-Host "Stripe secret setup failed."
  exit 1
}

Write-Host ""
Write-Host "[2/2] Run release..."
$releaseArgs = @()
if ($Compact) {
  $releaseArgs += "-Compact"
}

powershell -ExecutionPolicy Bypass -File ".\docs\release.ps1" @releaseArgs
exit $LASTEXITCODE
