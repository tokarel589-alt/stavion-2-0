param(
  [string]$Region = "europe-west1",
  [string]$AppBaseUrl = "https://app.stavion.cz"
)

$ErrorActionPreference = "Stop"

function Parse-EnvFile {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path
  )

  $map = @{}
  if (-not (Test-Path $Path)) {
    return $map
  }

  $lines = Get-Content -Path $Path
  foreach ($line in $lines) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith("#")) {
      continue
    }
    $parts = $trimmed.Split("=", 2)
    if ($parts.Length -ne 2) {
      continue
    }
    $map[$parts[0].Trim()] = $parts[1].Trim()
  }

  return $map
}

function Set-EnvValue {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$Map,
    [Parameter(Mandatory = $true)]
    [string]$Key,
    [Parameter(Mandatory = $true)]
    [string]$Value
  )

  $current = if ($Map.ContainsKey($Key)) { [string]$Map[$Key] } else { "" }
  $normalized = $current.Trim().ToLower()
  $isPlaceholder =
    $normalized -match "<[^>]+>" -or
    $normalized -match "your[-_]" -or
    $normalized -match "example" -or
    $normalized -eq "changeme" -or
    $normalized -eq "todo"

  if ([string]::IsNullOrWhiteSpace($current) -or $isPlaceholder) {
    $Map[$Key] = $Value
    return "filled"
  }
  return "kept"
}

function Write-EnvFile {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path,
    [Parameter(Mandatory = $true)]
    [string[]]$Order,
    [Parameter(Mandatory = $true)]
    [hashtable]$Map
  )

  $output = @()
  foreach ($key in $Order) {
    $value = if ($Map.ContainsKey($key)) { [string]$Map[$key] } else { "" }
    $output += "$key=$value"
  }
  Set-Content -Path $Path -Value ($output -join "`r`n") -Encoding UTF8
}

if (-not (Test-Path ".firebaserc")) {
  throw "Missing required file: .firebaserc"
}

$firebaserc = Get-Content -Raw -Path ".firebaserc" | ConvertFrom-Json
$projectId = [string]$firebaserc.projects.default
if ([string]::IsNullOrWhiteSpace($projectId)) {
  throw "Missing default Firebase project in .firebaserc"
}

$appEnvPath = "app/.env.production"
$publicEnvPath = "public/.env.production"

if (-not (Test-Path $appEnvPath) -or -not (Test-Path $publicEnvPath)) {
  throw "Missing .env.production files. Run npm run env:init:production first."
}

$appEnv = Parse-EnvFile -Path $appEnvPath
$publicEnv = Parse-EnvFile -Path $publicEnvPath

$changes = @()
$changes += "app:VITE_FIREBASE_PROJECT_ID=" + (Set-EnvValue -Map $appEnv -Key "VITE_FIREBASE_PROJECT_ID" -Value $projectId)
$changes += "app:VITE_FIREBASE_AUTH_DOMAIN=" + (Set-EnvValue -Map $appEnv -Key "VITE_FIREBASE_AUTH_DOMAIN" -Value "$projectId.firebaseapp.com")
$changes += "app:VITE_FIREBASE_STORAGE_BUCKET=" + (Set-EnvValue -Map $appEnv -Key "VITE_FIREBASE_STORAGE_BUCKET" -Value "$projectId.appspot.com")
$changes += "public:VITE_APP_BASE_URL=" + (Set-EnvValue -Map $publicEnv -Key "VITE_APP_BASE_URL" -Value $AppBaseUrl)
$changes += "public:VITE_FUNCTIONS_BASE_URL=" + (Set-EnvValue -Map $publicEnv -Key "VITE_FUNCTIONS_BASE_URL" -Value "https://$Region-$projectId.cloudfunctions.net")

Write-EnvFile -Path $appEnvPath -Order @(
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID"
) -Map $appEnv

Write-EnvFile -Path $publicEnvPath -Order @(
  "VITE_APP_BASE_URL",
  "VITE_FUNCTIONS_BASE_URL"
) -Map $publicEnv

Write-Host ""
Write-Host "STAVION env autofill (production)"
Write-Host "Project: $projectId"
Write-Host "Region: $Region"
Write-Host ""
Write-Host "Updated keys:"
foreach ($change in $changes) {
  Write-Host " - $change"
}
Write-Host ""
Write-Host "Next: dopln rucne tajne hodnoty v app/.env.production (API key, App ID, sender ID), potom spust npm run preflight:env."
