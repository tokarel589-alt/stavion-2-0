param(
  [string]$ProjectId,
  [string]$PublicDomain = "stavion.cz",
  [string]$AppDomain = "app.stavion.cz",
  [int]$TimeoutSec = 10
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

function Get-HostingTargetSites {
  param(
    [Parameter(Mandatory = $true)]
    [string]$ResolvedProjectId
  )

  if (-not (Test-Path ".firebaserc")) {
    return @{ app = @(); public = @() }
  }

  try {
    $firebaserc = Get-Content -Raw -Path ".firebaserc" | ConvertFrom-Json
  } catch {
    return @{ app = @(); public = @() }
  }

  $targetsRoot = $firebaserc.targets
  if (-not $targetsRoot) {
    return @{ app = @(); public = @() }
  }

  $projectTargets = $targetsRoot.$ResolvedProjectId
  if (-not $projectTargets -or -not $projectTargets.hosting) {
    return @{ app = @(); public = @() }
  }

  $hosting = $projectTargets.hosting
  $appSites = @()
  $publicSites = @()

  if ($hosting.app) {
    $appSites = @($hosting.app | ForEach-Object { $_.ToString() })
  }
  if ($hosting.public) {
    $publicSites = @($hosting.public | ForEach-Object { $_.ToString() })
  }

  return @{ app = $appSites; public = $publicSites }
}

function Get-DnsRecords {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Domain
  )

  $records = @()
  foreach ($t in @("CNAME", "A", "AAAA")) {
    try {
      $resolved = Resolve-DnsName -Name $Domain -Type $t -ErrorAction Stop
      foreach ($entry in $resolved) {
        if ($t -eq "CNAME" -and $entry.NameHost) {
          $records += "$t -> $($entry.NameHost)"
        } elseif ($t -eq "A" -and $entry.IPAddress) {
          $records += "$t -> $($entry.IPAddress)"
        } elseif ($t -eq "AAAA" -and $entry.IPAddress) {
          $records += "$t -> $($entry.IPAddress)"
        }
      }
    } catch {
      # ignore missing record type
    }
  }
  return @($records | Select-Object -Unique)
}

function Test-HttpStatus {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Domain,
    [Parameter(Mandatory = $true)]
    [int]$TimeoutSec
  )

  $url = "https://$Domain"
  try {
    $response = Invoke-WebRequest -Method Head -Uri $url -TimeoutSec $TimeoutSec -MaximumRedirection 5 -UseBasicParsing
    return @{ Ok = $true; Status = [int]$response.StatusCode; Error = "" }
  } catch {
    $statusText = ""
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
      $statusText = "HTTP $([int]$_.Exception.Response.StatusCode)"
    }
    try {
      $response = Invoke-WebRequest -Method Get -Uri $url -TimeoutSec $TimeoutSec -MaximumRedirection 5 -UseBasicParsing
      return @{ Ok = $true; Status = [int]$response.StatusCode; Error = "" }
    } catch {
      $getStatusText = ""
      if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
        $getStatusText = "HTTP $([int]$_.Exception.Response.StatusCode)"
      }
      $combined = @($statusText, $getStatusText) | Where-Object { $_ } | Select-Object -Unique
      $error = if ($combined.Count -gt 0) { ($combined -join ", ") } else { "request failed" }
      return @{ Ok = $false; Status = 0; Error = $error }
    }
  }
}

Write-Host ""
Write-Host "STAVION hosting domain check"
$resolvedProjectId = Resolve-ProjectId -ProjectIdInput $ProjectId
Write-Host "Project: $resolvedProjectId"
Write-Host ""

$targetSites = Get-HostingTargetSites -ResolvedProjectId $resolvedProjectId

Write-Host "Configured hosting target site IDs (.firebaserc):"
Write-Host " - target app:    $(@($targetSites.app) -join ', ')"
Write-Host " - target public: $(@($targetSites.public) -join ', ')"
Write-Host ""

$domains = @(
  @{ Name = "public"; Domain = $PublicDomain; Target = "public" },
  @{ Name = "app"; Domain = $AppDomain; Target = "app" }
)

$failed = @()
foreach ($d in $domains) {
  Write-Host "[$($d.Name)] $($d.Domain)"
  $dnsRecords = Get-DnsRecords -Domain $d.Domain
  if ($dnsRecords.Count -eq 0) {
    Write-Host " - DNS: FAIL (no A/AAAA/CNAME records found)"
    $failed += "$($d.Name)-dns"
  } else {
    Write-Host " - DNS:"
    foreach ($line in $dnsRecords) {
      Write-Host "   - $line"
    }
  }

  $http = Test-HttpStatus -Domain $d.Domain -TimeoutSec $TimeoutSec
  if ($http.Ok) {
    Write-Host " - HTTPS: OK (HTTP $($http.Status))"
  } else {
    Write-Host " - HTTPS: FAIL ($($http.Error))"
    $failed += "$($d.Name)-https"
  }
  Write-Host ""
}

if ($failed.Count -gt 0) {
  Write-Host "Domain check failed: $($failed -join ', ')"
  Write-Host "Hints:"
  if (($failed | Where-Object { $_ -eq "public-dns" -or $_ -eq "public-https" }).Count -gt 0) {
    Write-Host " - public: zkontroluj DNS pro stavion.cz + mapovani domeny na target public ve Firebase Hosting."
  }
  if (($failed | Where-Object { $_ -eq "app-dns" -or $_ -eq "app-https" }).Count -gt 0) {
    Write-Host " - app: zkontroluj DNS pro app.stavion.cz + mapovani domeny na target app ve Firebase Hosting."
  }
  exit 1
}

Write-Host "Domain check passed."
