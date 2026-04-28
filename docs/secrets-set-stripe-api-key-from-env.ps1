param(
  [string]$ProjectId
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($env:STRIPE_API_KEY)) {
  throw "Nastav nejdriv promennou prostredi STRIPE_API_KEY (napr. v teto session: `$env:STRIPE_API_KEY = 'sk_live_...'). Hodnota se do repozitare neuklada."
}

$fbArgs = @("functions:secrets:set", "STRIPE_API_KEY", "--data-file", "-", "--format", "string")
if (-not [string]::IsNullOrWhiteSpace($ProjectId)) {
  $fbArgs = @("-P", $ProjectId) + $fbArgs
}

Write-Host "Nastavuji secret STRIPE_API_KEY v Firebase (hodnota se nevypisuje)..."
# Pipe raw secret from env; do not log $env:STRIPE_API_KEY
$env:STRIPE_API_KEY | & firebase @fbArgs
if ($LASTEXITCODE -ne 0) {
  throw "firebase functions:secrets:set failed (exit $LASTEXITCODE)"
}

Write-Host "Hotovo. Over: npm run preflight:secrets"
