param(
  [string]$ProjectId
)

$ErrorActionPreference = "Stop"

function Invoke-FirebaseJson {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Args
  )

  $output = & cmd /c "firebase $Args 2>nul"
  if ($LASTEXITCODE -ne 0) {
    throw "firebase command failed: firebase $Args"
  }
  return ($output -join "`n")
}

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

function Resolve-ProjectId {
  param(
    [string]$ProvidedProjectId
  )

  if (-not [string]::IsNullOrWhiteSpace($ProvidedProjectId)) {
    return $ProvidedProjectId
  }

  if (-not (Test-Path ".firebaserc")) {
    throw "Missing required file: .firebaserc"
  }

  $firebaserc = Get-Content -Raw -Path ".firebaserc" | ConvertFrom-Json
  $defaultProject = [string]$firebaserc.projects.default
  if ([string]::IsNullOrWhiteSpace($defaultProject)) {
    throw "Missing default Firebase project in .firebaserc"
  }
  return $defaultProject
}

function Get-WebAppId {
  param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectId
  )

  $appsJson = Invoke-FirebaseJson -Args "apps:list WEB --project $ProjectId --json"

  $appsResponse = $appsJson | ConvertFrom-Json
  $results = @($appsResponse.result)
  if ($results.Count -eq 0) {
    throw "No WEB Firebase app found in project '$ProjectId'. Create a web app first."
  }

  return [string]$results[0].appId
}

function Get-WebSdkConfig {
  param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectId,
    [Parameter(Mandatory = $true)]
    [string]$AppId
  )

  $configJson = Invoke-FirebaseJson -Args "apps:sdkconfig WEB $AppId --project $ProjectId --json"

  $configResponse = $configJson | ConvertFrom-Json
  if (-not $configResponse.result -or -not $configResponse.result.sdkConfig) {
    throw "Firebase SDK config payload is empty."
  }
  return $configResponse.result.sdkConfig
}

function Set-IfEmpty {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$Map,
    [Parameter(Mandatory = $true)]
    [string]$Key,
    [string]$Value
  )

  $current = if ($Map.ContainsKey($Key)) { [string]$Map[$Key] } else { "" }
  if ([string]::IsNullOrWhiteSpace($Value)) {
    return "skipped(empty source)"
  }
  if ([string]::IsNullOrWhiteSpace($current)) {
    $Map[$Key] = $Value
    return "filled"
  }
  return "kept"
}

$resolvedProjectId = Resolve-ProjectId -ProvidedProjectId $ProjectId
$appEnvPath = "app/.env.production"
if (-not (Test-Path $appEnvPath)) {
  throw "Missing required file: $appEnvPath (run npm run env:init:production first)"
}

$webAppId = Get-WebAppId -ProjectId $resolvedProjectId
$sdkConfig = Get-WebSdkConfig -ProjectId $resolvedProjectId -AppId $webAppId
$appEnv = Parse-EnvFile -Path $appEnvPath

$changes = @()
$changes += "VITE_FIREBASE_API_KEY=" + (Set-IfEmpty -Map $appEnv -Key "VITE_FIREBASE_API_KEY" -Value ([string]$sdkConfig.apiKey))
$changes += "VITE_FIREBASE_MESSAGING_SENDER_ID=" + (Set-IfEmpty -Map $appEnv -Key "VITE_FIREBASE_MESSAGING_SENDER_ID" -Value ([string]$sdkConfig.messagingSenderId))
$changes += "VITE_FIREBASE_APP_ID=" + (Set-IfEmpty -Map $appEnv -Key "VITE_FIREBASE_APP_ID" -Value ([string]$sdkConfig.appId))

Write-EnvFile -Path $appEnvPath -Order @(
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID"
) -Map $appEnv

Write-Host ""
Write-Host "STAVION env pull Firebase web config"
Write-Host "Project: $resolvedProjectId"
Write-Host "Web app id: $webAppId"
Write-Host ""
Write-Host "Updated keys:"
foreach ($change in $changes) {
  Write-Host " - $change"
}
Write-Host ""
Write-Host "Next: run npm run preflight:env"
