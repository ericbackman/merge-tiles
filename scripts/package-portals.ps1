# Builds all four portal targets and zips each into portal-builds/ with
# index.html at the zip root (what every portal's uploader expects).
# Usage: npm run build:portals
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$game = 'merge-tiles'
$portals = @('poki', 'crazygames', 'gamedistribution', 'itch')

Push-Location $repo
try {
  foreach ($p in $portals) {
    npx vite build --mode $p
    if ($LASTEXITCODE -ne 0) { throw "vite build --mode $p failed" }
  }
  New-Item -ItemType Directory -Force -Path (Join-Path $repo 'portal-builds') | Out-Null
  foreach ($p in $portals) {
    $zip = Join-Path $repo "portal-builds\$game-$p.zip"
    if (Test-Path $zip) { Remove-Item $zip -Force }
    Compress-Archive -Path (Join-Path $repo "dist-portal\$p\*") -DestinationPath $zip
    $mb = [math]::Round((Get-Item $zip).Length / 1MB, 2)
    Write-Host "packed portal-builds/$game-$p.zip ($mb MB)"
  }
}
finally { Pop-Location }
