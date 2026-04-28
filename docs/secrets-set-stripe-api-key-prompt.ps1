param(
  [string]$ProjectId
)

$ErrorActionPreference = "Stop"

function Read-SecretAsPlainText {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Prompt
  )

  $secure = Read-Host -Prompt $Prompt -AsSecureString
  if (-not $secure) {
    throw "Nebyl zadan zadny klic."
  }

  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

$stripeApiKey = Read-SecretAsPlainText -Prompt "Zadej STRIPE_API_KEY (input je skryty)"
if ([string]::IsNullOrWhiteSpace($stripeApiKey)) {
  throw "Nebyl zadan zadny klic."
}

$fbArgs = @("functions:secrets:set", "STRIPE_API_KEY", "--data-file", "-", "--format", "string")
if (-not [string]::IsNullOrWhiteSpace($ProjectId)) {
  $fbArgs = @("-P", $ProjectId) + $fbArgs
}

Write-Host "Nastavuji secret STRIPE_API_KEY v Firebase (hodnota se nevypisuje)..."
$stripeApiKey | & firebase @fbArgs
if ($LASTEXITCODE -ne 0) {
  throw "firebase functions:secrets:set failed (exit $LASTEXITCODE)"
}

Write-Host "Hotovo. Over: npm run preflight:secrets"
