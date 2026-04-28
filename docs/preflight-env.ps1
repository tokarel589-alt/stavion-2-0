param()

$ErrorActionPreference = "Stop"

function Parse-EnvFile {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path
  )

  if (-not (Test-Path $Path)) {
    throw "Missing required file: $Path"
  }

  $map = @{}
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
    $key = $parts[0].Trim()
    $value = $parts[1].Trim()
    $map[$key] = $value
  }

  return $map
}

function Assert-Required {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$EnvMap,
    [Parameter(Mandatory = $true)]
    [string[]]$Keys,
    [Parameter(Mandatory = $true)]
    [string]$FileLabel
  )

  $missing = @()
  foreach ($key in $Keys) {
    $value = if ($EnvMap.ContainsKey($key)) { [string]$EnvMap[$key] } else { "" }
    $normalized = $value.Trim().ToLower()
    $looksLikePlaceholder =
      $normalized -match "<[^>]+>" -or
      $normalized -match "your[-_]" -or
      $normalized -match "example" -or
      $normalized -eq "changeme" -or
      $normalized -eq "todo"

    if ([string]::IsNullOrWhiteSpace($value) -or $looksLikePlaceholder) {
      $missing += $key
    }
  }
  if ($missing.Count -gt 0) {
    throw "Missing values in ${FileLabel}: $($missing -join ', ')"
  }
}

function Assert-HttpsUrl {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Value,
    [Parameter(Mandatory = $true)]
    [string]$Label
  )

  if ($Value -notmatch "^https://") {
    throw "$Label must start with https://"
  }

  try {
    $uri = [System.Uri]$Value
    if (-not $uri.IsAbsoluteUri) {
      throw "$Label must be an absolute URL"
    }
    if ($uri.Scheme -ne "https") {
      throw "$Label must use https scheme"
    }
  } catch {
    throw "$Label is not a valid URL"
  }
}

function Assert-NoTrailingSlash {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Value,
    [Parameter(Mandatory = $true)]
    [string]$Label
  )

  if ($Value.EndsWith("/")) {
    throw "$Label must not end with '/'"
  }
}

function Assert-FunctionsHost {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Value
  )

  $uri = [System.Uri]$Value
  if ($uri.Host -notmatch "cloudfunctions\.net$") {
    throw "VITE_FUNCTIONS_BASE_URL should point to a cloudfunctions.net host"
  }
}

function Assert-FirebaseDomainConsistency {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$EnvMap
  )

  $projectId = [string]$EnvMap["VITE_FIREBASE_PROJECT_ID"]
  $authDomain = [string]$EnvMap["VITE_FIREBASE_AUTH_DOMAIN"]
  $storageBucket = [string]$EnvMap["VITE_FIREBASE_STORAGE_BUCKET"]

  if ($authDomain -ne "$projectId.firebaseapp.com") {
    throw "VITE_FIREBASE_AUTH_DOMAIN should be '$projectId.firebaseapp.com'"
  }

  $legacyBucket = "$projectId.appspot.com"
  $modernBucket = "$projectId.firebasestorage.app"
  if ($storageBucket -ne $legacyBucket -and $storageBucket -ne $modernBucket) {
    throw "VITE_FIREBASE_STORAGE_BUCKET should be '$legacyBucket' or '$modernBucket'"
  }
}

function Assert-FirebaseFormatGuards {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$EnvMap
  )

  $apiKey = [string]$EnvMap["VITE_FIREBASE_API_KEY"]
  $appId = [string]$EnvMap["VITE_FIREBASE_APP_ID"]

  if ($apiKey -notmatch "^AIza[0-9A-Za-z_-]{20,}$") {
    throw "VITE_FIREBASE_API_KEY does not match expected Firebase API key format"
  }

  if ($appId -notmatch "^\d+:[a-z0-9-]+:web:[0-9a-f]+$") {
    throw "VITE_FIREBASE_APP_ID does not match expected Firebase App ID format"
  }
}

function Assert-ProjectConsistencyWithFirebaserc {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$EnvMap,
    [Parameter(Mandatory = $true)]
    [string]$FirebasercPath
  )

  if (-not (Test-Path $FirebasercPath)) {
    throw "Missing required file: $FirebasercPath"
  }

  $firebaserc = Get-Content -Raw -Path $FirebasercPath | ConvertFrom-Json
  $defaultProject = [string]$firebaserc.projects.default
  if ([string]::IsNullOrWhiteSpace($defaultProject)) {
    throw "Missing default Firebase project in $FirebasercPath"
  }

  $projectId = [string]$EnvMap["VITE_FIREBASE_PROJECT_ID"]
  if ($projectId -ne $defaultProject) {
    throw "VITE_FIREBASE_PROJECT_ID ('$projectId') must match .firebaserc default project ('$defaultProject')"
  }
}

function Show-FixHint {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Message
  )

  Write-Host ""
  Write-Host "Fix hint:"

  if ($Message -match "^Missing required file:") {
    Write-Host " - Spust `npm run env:init:production` pro vytvoreni produkcnich env souboru."
    return
  }
  if ($Message -match "^Missing values in (.+): (.+)$") {
    Write-Host " - Doplň chybejici klice v souboru $($Matches[1]): $($Matches[2])."
    return
  }
  if ($Message -match "must start with https://|must be an absolute URL|must use https scheme|is not a valid URL") {
    Write-Host " - Zadej plnou HTTPS URL, napr. https://app.stavion.cz nebo https://europe-west1-<project>.cloudfunctions.net."
    return
  }
  if ($Message -match "must not end with '/'") {
    Write-Host " - Odeber koncove '/' z URL v .env.production."
    return
  }
  if ($Message -match "cloudfunctions.net host") {
    Write-Host " - Pouzij base URL cloud functions hostu, napr. https://europe-west1-<project-id>.cloudfunctions.net."
    return
  }
  if ($Message -match "AUTH_DOMAIN should be") {
    Write-Host " - Nastav AUTH_DOMAIN na tvar <project-id>.firebaseapp.com."
    return
  }
  if ($Message -match "STORAGE_BUCKET should be") {
    Write-Host " - Nastav STORAGE_BUCKET na tvar <project-id>.appspot.com nebo <project-id>.firebasestorage.app."
    return
  }
  if ($Message -match "API key format") {
    Write-Host " - Zkontroluj VITE_FIREBASE_API_KEY v Firebase Console > Project settings > General."
    return
  }
  if ($Message -match "App ID format") {
    Write-Host " - Zkontroluj VITE_FIREBASE_APP_ID v Firebase Console > Project settings > General."
    return
  }
  if ($Message -match "must match \.firebaserc default project") {
    Write-Host " - Sjednot VITE_FIREBASE_PROJECT_ID v app/.env.production s .firebaserc projektem."
    return
  }

  Write-Host " - Zkontroluj hodnoty v app/.env.production a public/.env.production."
}

Write-Host ""
Write-Host "STAVION preflight env check"
Write-Host ""

$appEnvPath = "app/.env.production"
$publicEnvPath = "public/.env.production"

try {
  $appEnv = Parse-EnvFile -Path $appEnvPath
  $publicEnv = Parse-EnvFile -Path $publicEnvPath

  Assert-Required -EnvMap $appEnv -FileLabel $appEnvPath -Keys @(
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_AUTH_DOMAIN",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_STORAGE_BUCKET",
    "VITE_FIREBASE_MESSAGING_SENDER_ID",
    "VITE_FIREBASE_APP_ID"
  )

  Assert-Required -EnvMap $publicEnv -FileLabel $publicEnvPath -Keys @(
    "VITE_APP_BASE_URL",
    "VITE_FUNCTIONS_BASE_URL"
  )

  Assert-HttpsUrl -Value $publicEnv["VITE_APP_BASE_URL"] -Label "VITE_APP_BASE_URL"
  Assert-HttpsUrl -Value $publicEnv["VITE_FUNCTIONS_BASE_URL"] -Label "VITE_FUNCTIONS_BASE_URL"
  Assert-NoTrailingSlash -Value $publicEnv["VITE_APP_BASE_URL"] -Label "VITE_APP_BASE_URL"
  Assert-NoTrailingSlash -Value $publicEnv["VITE_FUNCTIONS_BASE_URL"] -Label "VITE_FUNCTIONS_BASE_URL"
  Assert-FunctionsHost -Value $publicEnv["VITE_FUNCTIONS_BASE_URL"]
  Assert-FirebaseDomainConsistency -EnvMap $appEnv
  Assert-FirebaseFormatGuards -EnvMap $appEnv
  Assert-ProjectConsistencyWithFirebaserc -EnvMap $appEnv -FirebasercPath ".firebaserc"
} catch {
  $msg = $_.Exception.Message
  Write-Host $msg
  Show-FixHint -Message $msg
  exit 1
}

Write-Host "OK: app/.env.production"
Write-Host "OK: public/.env.production"
Write-Host ""
Write-Host "Preflight passed."
