param(
  [switch]$Compact,
  [switch]$SkipSecrets
)

$ErrorActionPreference = "Continue"

$skipSecretsGuard = $SkipSecrets -or ($env:STAVION_SKIP_SECRETS_PREFLIGHT -eq "1")

function Run-Check {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Name,
    [Parameter(Mandatory = $true)]
    [string]$Command
  )

  $output = & powershell -ExecutionPolicy Bypass -Command $Command 2>&1
  $exitCode = $LASTEXITCODE
  if ($exitCode -eq 0) {
    return @{ Name = $Name; Ok = $true; Error = "" }
  }

  $text = ($output | ForEach-Object { $_.ToString() }) -join "`n"
  $missingValuesMatch = [regex]::Match($text, "Missing values in ([^\r\n:]+): ([^\r\n]+)")
  if ($missingValuesMatch.Success) {
    $file = $missingValuesMatch.Groups[1].Value
    $keysRaw = $missingValuesMatch.Groups[2].Value
    $keys = @($keysRaw.Split(",") | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    return @{
      Name = $Name
      Ok = $false
      Error = "Missing values in ${file}: $($keys -join ', ')"
      MissingKeyCount = $keys.Count
      MissingKeys = $keys
    }
  }

  $missingFileMatch = [regex]::Match($text, "Missing required file: ([^\r\n]+)")
  if ($missingFileMatch.Success) {
    return @{ Name = $Name; Ok = $false; Error = "Missing required file: $($missingFileMatch.Groups[1].Value)" }
  }

  $missingSecretsMatch = [regex]::Match($text, "Missing secrets: ([^\r\n]+)")
  if ($missingSecretsMatch.Success) {
    $keysRaw = $missingSecretsMatch.Groups[1].Value
    $keys = @($keysRaw.Split(",") | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    return @{
      Name = $Name
      Ok = $false
      Error = "Missing cloud secrets: $($keys -join ', ')"
      MissingSecrets = $keys
    }
  }

  return @{ Name = $Name; Ok = $false; Error = "Command exited with code $exitCode"; MissingKeyCount = 0; MissingKeys = @() }
}

function Get-NextCommands {
  param(
    [Parameter(Mandatory = $true)]
    [object[]]$Checks,
    [switch]$Compact
  )

  $commands = @()
  $hasMissingFile = $false
  $hasMissingValue = $false
  $hasEnvFailure = $false
  $hasFirebaseFailure = $false
  $hasSecretsFailure = $false

  foreach ($check in $Checks) {
    if ($check.Ok) {
      continue
    }
    if ($check.Name -eq "preflight:env") {
      $hasEnvFailure = $true
    }
    if ($check.Name -eq "preflight:firebase") {
      $hasFirebaseFailure = $true
    }
    if ($check.Name -eq "preflight:secrets") {
      $hasSecretsFailure = $true
    }
    if ($check.Error -match "^Missing required file:") {
      $hasMissingFile = $true
    }
    if ($check.Error -match "^Missing values in ") {
      $hasMissingValue = $true
    }
  }

  if ($hasMissingFile) {
    $commands += "npm run env:init:production"
  }
  if ($hasMissingValue) {
    $commands += "edit app/.env.production a public/.env.production"
  }
  if ($hasFirebaseFailure) {
    $commands += "zkontroluj .firebaserc a firebase.json (targets app/public)"
  }
  if ($hasSecretsFailure) {
    $commands += "npm run preflight:secrets"
  }

  if ($hasEnvFailure) {
    $commands += "npm run preflight:env"
  }
  if ($hasFirebaseFailure) {
    $commands += "npm run preflight:firebase"
  }
  $commands += "npm run preflight:doctor"
  $commands += "npm run preflight:all"
  $commands += "npm run release:run"

  $uniqueCommands = ($commands | Select-Object -Unique)
  if ($Compact) {
    return @($uniqueCommands | Select-Object -First 3)
  }
  return $uniqueCommands
}

function Get-CopyPasteNextCommand {
  param(
    [Parameter(Mandatory = $true)]
    [object[]]$Checks,
    [Parameter(Mandatory = $true)]
    [string[]]$Commands
  )

  $envFailed = ($Checks | Where-Object { $_.Name -eq "preflight:env" -and -not $_.Ok }).Count -gt 0
  $firebaseFailed = ($Checks | Where-Object { $_.Name -eq "preflight:firebase" -and -not $_.Ok }).Count -gt 0
  $secretsFailed = ($Checks | Where-Object { $_.Name -eq "preflight:secrets" -and -not $_.Ok }).Count -gt 0

  if ($envFailed) {
    return "npm run preflight:env"
  }
  if ($firebaseFailed) {
    return "npm run preflight:firebase"
  }
  if ($secretsFailed) {
    $secCheck = $Checks | Where-Object { $_.Name -eq "preflight:secrets" } | Select-Object -First 1
    if ($secCheck -and $secCheck.ContainsKey("MissingSecrets")) {
      $ms = @($secCheck.MissingSecrets)
      if ($ms.Count -eq 1 -and $ms[0] -eq "STRIPE_API_KEY") {
        return "npm run secrets:set:stripe-api-key"
      }
    }
    return "npm run preflight:secrets"
  }

  foreach ($cmd in $Commands) {
    if ($cmd -match "^(npm|powershell)\s") {
      return $cmd
    }
  }

  return "npm run preflight:doctor"
}

function Format-ProgressBar {
  param(
    [Parameter(Mandatory = $true)]
    [int]$Percent
  )

  $clamped = [math]::Max(0, [math]::Min(100, $Percent))
  $totalSlots = 10
  $filled = [int][math]::Round(($clamped / 100) * $totalSlots)
  $empty = $totalSlots - $filled
  return "[" + ("#" * $filled) + ("-" * $empty) + "]"
}

function Get-ReasonCodes {
  param(
    [Parameter(Mandatory = $true)]
    [object[]]$Checks
  )

  $codes = @()

  foreach ($check in $Checks) {
    if ($check.Ok) {
      continue
    }

    if ($check.Name -eq "preflight:env") {
      if ($check.Error -match "^Missing required file:") {
        $codes += "ENV_FILE_MISSING"
      } elseif ($check.Error -match "^Missing values in ") {
        $codes += "ENV_MISSING_KEYS"
      } else {
        $codes += "ENV_VALIDATION_FAILED"
      }
      continue
    }

    if ($check.Name -eq "preflight:firebase") {
      if ($check.Error -match "hosting targets 'app' and/or 'public'|hosting is missing target 'app'|hosting is missing target 'public'|Missing targets section") {
        $codes += "FIREBASE_TARGETS_MISSING"
      } elseif ($check.Error -match "Missing default Firebase project|Default Firebase project id is empty") {
        $codes += "FIREBASE_PROJECT_NOT_SET"
      } else {
        $codes += "FIREBASE_VALIDATION_FAILED"
      }
      continue
    }

    if ($check.Name -eq "preflight:secrets") {
      if ($check.Error -match "^Missing cloud secrets:") {
        $codes += "SECRETS_MISSING"
      } else {
        $codes += "SECRETS_CHECK_FAILED"
      }
      continue
    }
  }

  if ($codes.Count -eq 0) {
    return @("READY")
  }

  return @($codes | Select-Object -Unique)
}

function Get-ReasonDetails {
  param(
    [Parameter(Mandatory = $true)]
    [object[]]$Checks
  )

  $details = @()

  foreach ($check in $Checks) {
    if ($check.Ok) {
      continue
    }

    if ($check.Name -eq "preflight:env") {
      if ($check.Error -match "^Missing required file:") {
        $details += "chybi env soubor(y)"
      } elseif ($check.ContainsKey("MissingKeyCount") -and [int]$check.MissingKeyCount -gt 0) {
        $details += "chybi $([int]$check.MissingKeyCount) env klicu"
      } else {
        $details += "nevalidni env konfigurace"
      }
      continue
    }

    if ($check.Name -eq "preflight:firebase") {
      if ($check.Error -match "hosting targets 'app' and/or 'public'|hosting is missing target 'app'|hosting is missing target 'public'|Missing targets section") {
        $details += "chybi firebase hosting targety app/public"
      } elseif ($check.Error -match "Missing default Firebase project|Default Firebase project id is empty") {
        $details += "neni nastaven default firebase project"
      } else {
        $details += "nevalidni firebase konfigurace"
      }
      continue
    }

    if ($check.Name -eq "preflight:secrets") {
      if ($check.ContainsKey("MissingSecrets") -and @($check.MissingSecrets).Count -gt 0) {
        $n = @($check.MissingSecrets).Count
        $details += "chybi $n cloud secret(s)"
      } else {
        $details += "cloud secrets kontrola selhala"
      }
      continue
    }
  }

  if ($details.Count -eq 0) {
    return "vsechny preflight kontroly prosly"
  }

  return ($details | Select-Object -Unique) -join "; "
}

function Get-FailureOwner {
  param(
    [Parameter(Mandatory = $true)]
    [object[]]$Checks
  )

  $envFailed = ($Checks | Where-Object { $_.Name -eq "preflight:env" -and -not $_.Ok }).Count -gt 0
  $firebaseFailed = ($Checks | Where-Object { $_.Name -eq "preflight:firebase" -and -not $_.Ok }).Count -gt 0
  $secretsFailed = ($Checks | Where-Object { $_.Name -eq "preflight:secrets" -and -not $_.Ok }).Count -gt 0

  if ($envFailed) {
    return "env"
  }
  if ($firebaseFailed) {
    return "firebase"
  }
  if ($secretsFailed) {
    return "secrets"
  }
  return "none"
}

Write-Host ""
Write-Host "STAVION preflight doctor"
Write-Host ""

if ($skipSecretsGuard) {
  Write-Host "Secrets guard: SKIPPED (-SkipSecrets nebo STAVION_SKIP_SECRETS_PREFLIGHT=1). Pred deployem spust: npm run preflight:secrets"
  Write-Host ""
}

$checkEnv = Run-Check -Name "preflight:env" -Command "& '.\docs\preflight-env.ps1'"
$checkFirebase = Run-Check -Name "preflight:firebase" -Command "& '.\docs\preflight-firebase.ps1'"
if ($skipSecretsGuard) {
  $checks = @($checkEnv, $checkFirebase)
} else {
  $checkSecrets = Run-Check -Name "preflight:secrets" -Command "& '.\docs\preflight-secrets.ps1'"
  $checks = @($checkEnv, $checkFirebase, $checkSecrets)
}

$failed = 0
foreach ($check in $checks) {
  if ($Compact) {
    if (-not $check.Ok) {
      $failed++
    }
    continue
  }
  if ($check.Ok) {
    Write-Host "[OK]   $($check.Name)"
  } else {
    $failed++
    Write-Host "[FAIL] $($check.Name)"
    Write-Host "       $($check.Error)"
  }
}

Write-Host ""
if ($failed -eq 0) {
  if ($Compact) {
    Write-Host "Go/No-Go: GO"
    Write-Host "Owner: none"
    if ($skipSecretsGuard) {
      Write-Host "Reason code: READY_LOCAL"
      Write-Host "Reason details: env+firebase ok; cloud secrets nebyly kontrolovany"
    } else {
      Write-Host "Reason code: READY"
      Write-Host "Reason details: vsechny preflight kontroly prosly"
    }
    Write-Host "Doctor summary: READY (all checks passed)."
    if ($skipSecretsGuard) {
      Write-Host "Next: npm run preflight:secrets (pak release:status bez skip)"
      Write-Host "Copy/paste next: npm run preflight:secrets"
      Write-Host "After fix run: npm run release:status"
    } else {
      Write-Host "Next command: npm run release:run:compact"
      Write-Host "Copy/paste next: npm run release:run:compact"
      Write-Host "After fix run: npm run release:run:compact"
    }
  } else {
    Write-Host "Doctor summary: all checks passed."
    if ($skipSecretsGuard) {
      Write-Host "Note: pre deploy over take npm run preflight:secrets (guard byl preskocen)."
    }
  }
  exit 0
}

if ($Compact) {
  Write-Host "Go/No-Go: NO-GO"
  $failureOwner = Get-FailureOwner -Checks $checks
  $reasonCodes = Get-ReasonCodes -Checks $checks
  $reasonDetails = Get-ReasonDetails -Checks $checks
  Write-Host "Owner: $failureOwner"
  Write-Host "Reason code: $($reasonCodes -join ', ')"
  Write-Host "Reason details: $reasonDetails"
  $missingKeysTotal = 0
  $missingKeysAll = @()
  $missingSecretsTotal = 0
  $missingSecretsAll = @()
  $failedGuardNames = @()
  $totalChecks = $checks.Count
  $passedChecks = 0
  foreach ($check in $checks) {
    if (-not $check.Ok) {
      $failedGuardNames += $check.Name
    } else {
      $passedChecks++
    }
    if ($check.ContainsKey("MissingKeyCount")) {
      $missingKeysTotal += [int]$check.MissingKeyCount
    }
    if ($check.ContainsKey("MissingKeys")) {
      $missingKeysAll += @($check.MissingKeys)
    }
    if ($check.ContainsKey("MissingSecrets")) {
      $ms = @($check.MissingSecrets)
      $missingSecretsTotal += $ms.Count
      $missingSecretsAll += $ms
    }
  }
  $readyPercent = if ($totalChecks -gt 0) { [math]::Round(($passedChecks / $totalChecks) * 100) } else { 0 }
  $progressBar = Format-ProgressBar -Percent $readyPercent
  Write-Host "Ready progress: $progressBar $passedChecks/$totalChecks checks passed ($readyPercent`%)"
  if ($failedGuardNames.Count -gt 0) {
    Write-Host "Failed guards: $($failedGuardNames -join ', ')"
  }
  $envStatus = if (($checks | Where-Object { $_.Name -eq "preflight:env" -and $_.Ok }).Count -gt 0) { "HOTOVO" } else { "CHYBI" }
  $firebaseStatus = if (($checks | Where-Object { $_.Name -eq "preflight:firebase" -and $_.Ok }).Count -gt 0) { "HOTOVO" } else { "CHYBI" }
  $secretsStatus = if ($skipSecretsGuard) {
    "SKIP"
  } elseif (($checks | Where-Object { $_.Name -eq "preflight:secrets" -and $_.Ok }).Count -gt 0) {
    "HOTOVO"
  } else {
    "CHYBI"
  }
  Write-Host "Checklist: env=$envStatus, firebase=$firebaseStatus, secrets=$secretsStatus"
  if ($missingKeysTotal -gt 0) {
    $uniqueMissingKeys = @($missingKeysAll | Select-Object -Unique)
    Write-Host "Missing env keys: $missingKeysTotal"
    Write-Host "Missing env key list: $($uniqueMissingKeys -join ', ')"
    Write-Host "ETA to READY: vyplnit $missingKeysTotal env klicu"
  }
  if ($missingSecretsTotal -gt 0) {
    $uniqueMissingSecrets = @($missingSecretsAll | Select-Object -Unique)
    Write-Host "Missing cloud secrets: $missingSecretsTotal"
    Write-Host "Missing cloud secret list: $($uniqueMissingSecrets -join ', ')"
    Write-Host "ETA to READY: nastavit $missingSecretsTotal secret(s) ve Firebase (CLI)"
  }
}

if ($Compact) {
  Write-Host "Doctor summary: NOT READY ($failed check(s) failed)."
} else {
  Write-Host "Doctor summary: $failed check(s) failed."
}
Write-Host ""
$nextCommands = Get-NextCommands -Checks $checks -Compact:$Compact

if ($Compact -and $nextCommands.Count -gt 0) {
  $copyPasteNext = Get-CopyPasteNextCommand -Checks $checks -Commands $nextCommands
  Write-Host "Copy/paste next: $copyPasteNext"
  if ($failed -gt 0) {
    Write-Host "After fix run: npm run release:status"
  }
}
Write-Host "Next commands:"

$step = 1
foreach ($cmd in $nextCommands) {
  Write-Host " $step) $cmd"
  $step++
}
exit 1
