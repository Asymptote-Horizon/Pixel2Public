$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$target = Join-Path $env:TEMP ("Pixel2Public-" + [guid]::NewGuid())
git clone https://github.com/Asymptote-Horizon/Pixel2Public.git $target
if ($LASTEXITCODE) { throw 'GitHub clone failed. Check access and network.' }
$files = git ls-files
if ($LASTEXITCODE) { throw 'Run in the local release repository.' }
foreach ($file in $files) {
 if ($file -match '(^|/)\.env($|\.(?!example$))|\.sqlite|\.db$') { throw 'Private file in release list' }
 $out = Join-Path $target $file
 New-Item -ItemType Directory -Force -Path (Split-Path $out) | Out-Null
 Copy-Item -LiteralPath $file -Destination $out
}
Set-Location $target
if (Test-Path -LiteralPath index.html) {
 if (Test-Path -LiteralPath legacy-index.html) { throw 'Legacy page already exists. Review clone.' }
 git mv index.html legacy-index.html
 if ($LASTEXITCODE) { throw 'Could not preserve the previous page' }
}
git add --all
if ($LASTEXITCODE) { throw 'Stage failed' }
git commit -m "Launch Pixel2Public Studio with accounts, community and forecasts"
if ($LASTEXITCODE) { throw 'No changes or commit failed' }
git push origin HEAD
if ($LASTEXITCODE) { throw 'Push failed. Local release is intact.' }
