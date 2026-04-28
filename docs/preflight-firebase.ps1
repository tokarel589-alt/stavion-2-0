param()

$ErrorActionPreference = "Stop"

function Read-JsonFile {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path
  )
  if (-not (Test-Path $Path)) {
    throw "Missing required file: $Path"
  }
  return Get-Content -Raw -Path $Path | ConvertFrom-Json
}

Write-Host ""
Write-Host "STAVION preflight firebase check"
Write-Host ""

try {
  $firebaserc = Read-JsonFile -Path ".firebaserc"
  $firebaseJson = Read-JsonFile -Path "firebase.json"

  if (-not $firebaserc.projects -or -not $firebaserc.projects.default) {
    throw "Missing default Firebase project in .firebaserc"
  }

  $defaultProject = [string]$firebaserc.projects.default
  if ([string]::IsNullOrWhiteSpace($defaultProject)) {
    throw "Default Firebase project id is empty in .firebaserc"
  }

  if (-not $firebaserc.targets -or -not $firebaserc.targets.$defaultProject) {
    throw "Missing targets section for project '$defaultProject' in .firebaserc"
  }

  $hostingTargets = $firebaserc.targets.$defaultProject.hosting
  if (-not $hostingTargets) {
    throw "Missing hosting targets for project '$defaultProject' in .firebaserc"
  }

  if (-not $hostingTargets.app -or -not $hostingTargets.public) {
    throw "Missing required hosting targets 'app' and/or 'public' in .firebaserc"
  }

  if (-not $firebaseJson.hosting) {
    throw "Missing hosting configuration in firebase.json"
  }

  $hostingEntries = @($firebaseJson.hosting)
  $targetsInFirebaseJson = @($hostingEntries | ForEach-Object { [string]$_.target })

  if (-not ($targetsInFirebaseJson -contains "app")) {
    throw "firebase.json hosting is missing target 'app'"
  }
  if (-not ($targetsInFirebaseJson -contains "public")) {
    throw "firebase.json hosting is missing target 'public'"
  }

  Write-Host "OK: .firebaserc default project = $defaultProject"
  Write-Host "OK: .firebaserc hosting targets include app/public"
  Write-Host "OK: firebase.json hosting targets include app/public"
  Write-Host ""
  Write-Host "Preflight passed."
} catch {
  Write-Host $_.Exception.Message
  Write-Host ""
  Write-Host "Fix hint:"
  Write-Host " - Zkontroluj .firebaserc (default project + hosting targets app/public)."
  Write-Host " - Zkontroluj firebase.json (hosting targety app/public)."
  exit 1
}
