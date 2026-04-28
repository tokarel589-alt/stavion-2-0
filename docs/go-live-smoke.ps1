param(
  [string]$ProjectId,
  [string]$HealthUrl,
  [string]$FunctionsBaseUrl,
  [string]$Region = "europe-west1",
  [string]$PublicUrl = "https://stavion.cz",
  [string]$AppUrl = "https://app.stavion.cz",
  [int]$TimeoutSec = 15,
  [switch]$UtmCampaignSmoke
)

$ErrorActionPreference = "Stop"

function Resolve-ProjectId {
  param(
    [string]$ProjectIdInput
  )

  if (-not [string]::IsNullOrWhiteSpace($ProjectIdInput)) {
    return $ProjectIdInput
  }

  if (-not (Test-Path ".firebaserc")) {
    throw "Missing ProjectId and .firebaserc not found. Pass -ProjectId explicitly."
  }

  $firebaserc = Get-Content -Raw -Path ".firebaserc" | ConvertFrom-Json
  $defaultProject = [string]$firebaserc.projects.default
  if ([string]::IsNullOrWhiteSpace($defaultProject)) {
    throw "Missing ProjectId and .firebaserc has no projects.default."
  }
  return $defaultProject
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

function Normalize-BaseUrl {
  param(
    [string]$Value
  )

  if ([string]::IsNullOrWhiteSpace($Value)) {
    return ""
  }
  return $Value.Trim().TrimEnd("/")
}

function Assert-HttpOk {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Url,
    [Parameter(Mandatory = $true)]
    [string]$Label,
    [Parameter(Mandatory = $true)]
    [int]$TimeoutSec
  )

  Write-Host "[$Label] Checking: $Url"
  $lastErrorMessage = ""
  try {
    $response = Invoke-WebRequest -Method Head -Uri $Url -TimeoutSec $TimeoutSec -MaximumRedirection 5 -UseBasicParsing
  } catch {
    $statusText = ""
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
      $statusText = " (HTTP $([int]$_.Exception.Response.StatusCode))"
    }
    $lastErrorMessage = "HEAD failed$statusText"
    try {
      $response = Invoke-WebRequest -Method Get -Uri $Url -TimeoutSec $TimeoutSec -MaximumRedirection 5 -UseBasicParsing
    } catch {
      $getStatusText = ""
      if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
        $getStatusText = " (HTTP $([int]$_.Exception.Response.StatusCode))"
      }
      throw "$Label check failed for URL: $Url. $lastErrorMessage; GET failed$getStatusText."
    }
  }

  $status = [int]$response.StatusCode
  if ($status -lt 200 -or $status -ge 400) {
    throw "$Label returned unexpected HTTP status: $status"
  }
  Write-Host "[$Label] OK (HTTP $status)"
}

function Assert-PublicBundleContainsUtmWelcome {
  param(
    [Parameter(Mandatory = $true)]
    [string]$PublicUrl,
    [Parameter(Mandatory = $true)]
    [int]$TimeoutSec
  )

  # SPA: text neni v prvni HTML odpovedi — je ve vstupnim JS bundle (utmCampaignWelcome).
  # Kontrola ASCII klíče `cz_firmy_2026`: obejde problemy kodovani PowerShell souboru.
  $base = [Uri]$PublicUrl
  $pageUrl = [Uri]::new($base, "?utm_campaign=cz_firmy_2026").AbsoluteUri
  Write-Host "  Page: $pageUrl"
  $page = Invoke-WebRequest -Method Get -Uri $pageUrl -TimeoutSec $TimeoutSec -UseBasicParsing
  $html = $page.Content
  $m = [regex]::Match($html, 'src="(/assets/[^"]+\.js)"')
  if (-not $m.Success) {
    throw "UTM smoke: could not find /assets/*.js entry script in index HTML."
  }
  $relative = $m.Groups[1].Value
  $bundleUrl = [Uri]::new($base, $relative).AbsoluteUri
  Write-Host "  Bundle: $bundleUrl"
  $bundle = Invoke-WebRequest -Method Get -Uri $bundleUrl -TimeoutSec $TimeoutSec -UseBasicParsing
  if ($bundle.Content -notmatch "cz_firmy_2026") {
    throw "UTM smoke: campaign id cz_firmy_2026 not found in JS bundle."
  }
  Write-Host "  UTM map (campaign id) detected in deployed bundle."
}

function Run-SmokeStep {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Name,
    [Parameter(Mandatory = $true)]
    [scriptblock]$Action
  )

  try {
    & $Action
    return @{
      Name = $Name
      Ok = $true
      Error = ""
    }
  } catch {
    return @{
      Name = $Name
      Ok = $false
      Error = $_.Exception.Message
    }
  }
}

Write-Host ""
Write-Host "STAVION smoke check"
$resolvedProjectId = Resolve-ProjectId -ProjectIdInput $ProjectId
Write-Host "Project: $resolvedProjectId"
$totalSteps = $(if ($UtmCampaignSmoke) { 6 } else { 5 })
Write-Host ""

$resolvedFunctionsBaseUrl = Normalize-BaseUrl -Value $FunctionsBaseUrl
if ([string]::IsNullOrWhiteSpace($resolvedFunctionsBaseUrl)) {
  $publicEnv = Parse-EnvFile -Path "public/.env.production"
  if ($publicEnv.ContainsKey("VITE_FUNCTIONS_BASE_URL")) {
    $resolvedFunctionsBaseUrl = Normalize-BaseUrl -Value ([string]$publicEnv["VITE_FUNCTIONS_BASE_URL"])
  }
}

$healthUrl = if ($HealthUrl) {
  $HealthUrl
} elseif (-not [string]::IsNullOrWhiteSpace($resolvedFunctionsBaseUrl)) {
  "$resolvedFunctionsBaseUrl/healthz"
} else {
  "https://$Region-$resolvedProjectId.cloudfunctions.net/healthz"
}
Write-Host "[1/$totalSteps] Health endpoint: $healthUrl"
$results = @()
$health = $null
$results += Run-SmokeStep -Name "healthz" -Action {
  $health = Invoke-RestMethod -Method Get -Uri $healthUrl -TimeoutSec $TimeoutSec
  if (-not $health.ok) {
    throw "Health endpoint did not return ok=true."
  }
}
if ($results[-1].Ok) {
  Write-Host "[2/$totalSteps] Health OK, service: $($health.service), region: $($health.region)"
} else {
  Write-Host "[2/$totalSteps] Health FAIL (details in summary)"
}

Write-Host "[3/$totalSteps] Public web availability"
$results += Run-SmokeStep -Name "public-web" -Action {
  Assert-HttpOk -Url $PublicUrl -Label "PUBLIC" -TimeoutSec $TimeoutSec
}

Write-Host "[4/$totalSteps] App web availability"
$results += Run-SmokeStep -Name "app-web" -Action {
  Assert-HttpOk -Url $AppUrl -Label "APP" -TimeoutSec $TimeoutSec
}
if ($UtmCampaignSmoke) {
  Write-Host "[5/$totalSteps] Optional: Meta UTM map present in public JS bundle"
  $results += Run-SmokeStep -Name "utm-campaign-map" -Action {
    Assert-PublicBundleContainsUtmWelcome -PublicUrl $PublicUrl -TimeoutSec $TimeoutSec
  }
}
$remindersLabel = "[$totalSteps/$totalSteps]"
Write-Host "$remindersLabel Reminder checks:"
Write-Host " - odeslat test lead z produkcniho formulare"
Write-Host " - overit e-mail notifikaci"
Write-Host " - overit upload/download dokumentu v app"
Write-Host ""

Write-Host "Smoke summary:"
foreach ($entry in $results) {
  if ($entry.Ok) {
    Write-Host " - [OK] $($entry.Name)"
  } else {
    Write-Host " - [FAIL] $($entry.Name): $($entry.Error)"
  }
}

$failed = @($results | Where-Object { -not $_.Ok })
if ($failed.Count -gt 0) {
  Write-Host ""
  Write-Host "Smoke check failed."
  if (($failed | Where-Object { $_.Name -eq "healthz" }).Count -gt 0) {
    Write-Host "Hint: zkontroluj region/project-id nebo nasazeni endpointu healthz."
  }
  if (($failed | Where-Object { $_.Name -eq "public-web" }).Count -gt 0) {
    Write-Host "Hint (public-web): zkontroluj DNS A/AAAA/CNAME pro stavion.cz, Firebase Hosting target `public` a TLS certifikat."
  }
  if (($failed | Where-Object { $_.Name -eq "app-web" }).Count -gt 0) {
    Write-Host "Hint (app-web): zkontroluj DNS/CNAME pro app.stavion.cz, Firebase Hosting target app a mapovani domeny v Hosting console."
  }
  exit 1
}

Write-Host "Smoke check passed."
