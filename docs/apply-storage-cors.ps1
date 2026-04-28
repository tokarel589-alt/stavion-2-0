# Relativní cesta CorsJson od kořene repa; Bucket výchozí = <project>.appspot.com z .firebaserc.
param(
  [string]$CorsJson = "docs/cors-storage-example.json",
  [string]$Bucket = "",
  [switch]$DryRun,
  [switch]$VerifyOnly
)

$ErrorActionPreference = "Stop"

function Resolve-CorsJsonPath {
  param([string]$Path)
  if ([System.IO.Path]::IsPathRooted($Path)) {
    return $Path
  }
  return Join-Path (Get-Location) $Path
}

function Require-Gsutil {
  $cmd = Get-Command gsutil -ErrorAction SilentlyContinue
  if (-not $cmd) {
    Write-Host ""
    Write-Host "Chybí gsutil (Google Cloud SDK)."
    Write-Host "  Instalace: https://cloud.google.com/sdk/docs/install"
    Write-Host "  Po instalaci prihlaseni: gcloud auth login"
    Write-Host ""
    exit 1
  }
}

$corsPath = Resolve-CorsJsonPath -Path $CorsJson
if (-not $VerifyOnly -and -not (Test-Path $corsPath)) {
  Write-Host "Soubor CORS neexistuje: $corsPath"
  exit 1
}

if (-not (Test-Path ".firebaserc")) {
  Write-Host "Spoustej z korene repozitare (chybi .firebaserc)."
  exit 1
}

$firebaserc = Get-Content -Raw -Path ".firebaserc" | ConvertFrom-Json
if (-not $firebaserc.projects -or -not $firebaserc.projects.default) {
  Write-Host "V .firebaserc chybi projects.default."
  exit 1
}

$projectId = [string]$firebaserc.projects.default
if ([string]::IsNullOrWhiteSpace($Bucket)) {
  $Bucket = "${projectId}.appspot.com"
}

$gsUri = if ($Bucket.StartsWith("gs://")) { $Bucket } else { "gs://$Bucket" }

Write-Host ""
Write-Host "STAVION Storage CORS"
Write-Host "  Projekt (.firebaserc default): $projectId"
Write-Host "  Bucket:                      $gsUri"
if (-not $VerifyOnly) {
  Write-Host "  CORS JSON:                     $corsPath"
}
Write-Host ""

if ([string]::IsNullOrWhiteSpace($projectId)) {
  Write-Host "Project id je prazdny."
  exit 1
}

if ($DryRun) {
  if ($VerifyOnly) {
    Write-Host "[DryRun] gsutil cors get $gsUri"
  } else {
    Write-Host "[DryRun] gsutil cors set `"$corsPath`" $gsUri"
  }
  Write-Host ""
  exit 0
}

Require-Gsutil

if ($VerifyOnly) {
  & gsutil cors get $gsUri
  Write-Host ""
  exit $LASTEXITCODE
}

Write-Host "Tip: pokud bucket pouziva priponu .firebasestorage.app, zadej -Bucket `"${projectId}.firebasestorage.app`""
Write-Host ""

& gsutil cors set $corsPath $gsUri
$exitCode = $LASTEXITCODE
if ($exitCode -ne 0) {
  exit $exitCode
}

Write-Host ""
Write-Host "Hotovo. Overeni:"
Write-Host "  gsutil cors get $gsUri"
Write-Host ""
