param(
  [switch]$SkipDeploy,
  [switch]$DoctorOnly,
  [switch]$Compact
)

$ErrorActionPreference = "Stop"

function Write-ReadyBanner {
  param(
    [Parameter(Mandatory = $true)]
    [bool]$Ready
  )

  Write-Host ""
  if ($Ready) {
    Write-Host "=========================="
    Write-Host " RELEASE STATUS: READY"
    Write-Host "=========================="
  } else {
    Write-Host "=============================="
    Write-Host " RELEASE STATUS: NOT READY"
    Write-Host "=============================="
  }
}

Write-Host ""
Write-Host "STAVION release runner"
Write-Host ""

$doctorScript = if ($Compact) { "npm run preflight:doctor:compact" } else { "npm run preflight:doctor" }

if ($DoctorOnly) {
  Write-Host "[doctor] Running preflight doctor only..."
  Invoke-Expression $doctorScript
  if ($LASTEXITCODE -ne 0) {
    Write-ReadyBanner -Ready $false
    Write-Host "preflight:doctor failed."
    exit 1
  }
  Write-Host ""
  Write-Host "Doctor-only check finished successfully."
  Write-ReadyBanner -Ready $true
  exit 0
}

Write-Host "[1/2] Running preflight:secrets (cloud secrets metadata)..."
npm run preflight:secrets

if ($LASTEXITCODE -ne 0) {
  Write-Host "Cloud secrets preflight failed."
  $secretsOutput = & powershell -ExecutionPolicy Bypass -File ".\docs\preflight-secrets.ps1" 2>&1
  $missingOnlyStripe = $false
  foreach ($line in $secretsOutput) {
    $txt = $line.ToString()
    if ($txt -match "^Preflight failed\. Missing secrets:\s*STRIPE_API_KEY\s*$") {
      $missingOnlyStripe = $true
      break
    }
  }
  Write-Host "Hint (nejrychlejsi cesta pro STRIPE_API_KEY):"
  Write-Host " 1) `$env:STRIPE_API_KEY = 'sk_live_...'"
  Write-Host " 2) npm run secrets:set:stripe-api-key"
  Write-Host " 3) npm run preflight:secrets"
  Write-Host "   (alternativa: npm run secrets:set:stripe-api-key:prompt)"
  if (-not $missingOnlyStripe) {
    Write-Host ""
    Write-Host "Alternativne muzes nastavovat tajemstvi primo:"
    Write-Host " - firebase functions:secrets:set STRIPE_API_KEY"
    Write-Host " - firebase functions:secrets:set STRIPE_WEBHOOK_SECRET"
    Write-Host " - firebase functions:secrets:set SMTP_HOST"
    Write-Host " - firebase functions:secrets:set SMTP_PORT"
    Write-Host " - firebase functions:secrets:set SMTP_USER"
    Write-Host " - firebase functions:secrets:set SMTP_PASS"
  }
  Write-ReadyBanner -Ready $false
  Write-Host "preflight:secrets failed, release stopped."
  exit 1
}

Write-Host ""
Write-Host "[1b/2] Running preflight:all (env+firebase+quality)..."
npm run preflight:all

if ($LASTEXITCODE -ne 0) {
  Write-Host "Preflight failed."
  Write-Host "Hint: zkopiruj app/.env.production.example -> app/.env.production a public/.env.production.example -> public/.env.production, pak dopln hodnoty."
  Write-Host ""
  Write-Host "Running doctor summary before exit..."
  Invoke-Expression $doctorScript
  Write-ReadyBanner -Ready $false
  Write-Host "preflight:all failed, release stopped."
  exit 1
}

if ($SkipDeploy) {
  Write-Host ""
  Write-Host "Preflight finished. Deploy skipped by -SkipDeploy."
  Write-ReadyBanner -Ready $true
  exit 0
}

Write-Host ""
Write-Host "[2/2] Running deploy..."
npm run deploy

if ($LASTEXITCODE -ne 0) {
  Write-ReadyBanner -Ready $false
  Write-Host "deploy failed."
  exit 1
}

Write-Host ""
Write-Host "Release finished successfully."
Write-ReadyBanner -Ready $true
