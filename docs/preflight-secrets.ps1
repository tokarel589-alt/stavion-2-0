param()

$ErrorActionPreference = "Stop"

function Test-SecretExists {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Name
  )

  # Use metadata-only describe to avoid printing secret values.
  $raw = & cmd /c "firebase functions:secrets:describe $Name --json 2>&1" | ForEach-Object { $_.ToString() }
  $text = $raw -join "`n"

  if ($LASTEXITCODE -eq 0) {
    try {
      $obj = $text | ConvertFrom-Json
      if ($obj.status -and [string]$obj.status -ne "success") {
        return $false
      }
      if (-not $obj.result) {
        return $false
      }
      return $true
    } catch {
      return $false
    }
  }

  if ($text -match "404" -or $text -match "not found" -or $text -match "has no versions") {
    return $false
  }

  throw "Secret metadata check failed for '$Name'. Details: $text"
}

Write-Host ""
Write-Host "STAVION preflight secrets check"
Write-Host ""

$required = @(
  "STRIPE_API_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS"
)

$missing = @()
foreach ($name in $required) {
  try {
    $ok = Test-SecretExists -Name $name
    if ($ok) {
      Write-Host "OK:   $name"
    } else {
      Write-Host "MISS: $name"
      $missing += $name
    }
  } catch {
    Write-Host $_.Exception.Message
    exit 1
  }
}

if ($missing.Count -gt 0) {
  Write-Host ""
  Write-Host "Preflight failed. Missing secrets: $($missing -join ', ')"
  Write-Host ""
  Write-Host "Fix hint:"
  if ($missing.Count -eq 1 -and $missing[0] -eq "STRIPE_API_KEY") {
    Write-Host " - Pouzij helper (bez ulozeni klice do repa):"
    Write-Host "   1) `$env:STRIPE_API_KEY = 'sk_live_...'"
    Write-Host "   2) npm run secrets:set:stripe-api-key"
    Write-Host "   3) npm run preflight:secrets"
    Write-Host " - Nebo interaktivne (skryty input):"
    Write-Host "   1) npm run secrets:set:stripe-api-key:prompt"
    Write-Host "   2) npm run preflight:secrets"
    exit 1
  }
  Write-Host " - Nastav verze tajemstvi (jednou pro kazde):"
  foreach ($name in $missing) {
    Write-Host "   firebase functions:secrets:set $name"
  }
  exit 1
}

Write-Host ""
Write-Host "Preflight passed."
