param(
  [string]$DevEcoPath = 'D:\Softwares\DevEco Studio',
  [string]$BuildRoot = 'D:\Codex_Test\LanCarbon-Harmony-validation',
  [switch]$PrepareOnly
)
$ErrorActionPreference = 'Stop'
$source = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../harmony'))
$destination = [IO.Path]::GetFullPath($BuildRoot)
if ($destination -match '[^\x00-\x7F]' -or $destination -eq $source) { throw 'Hvigor requires a separate ASCII-only build path.' }
$marker = Join-Path $destination '.lancarbon-validation-source'
if (Test-Path -LiteralPath $destination) {
  if (!(Test-Path -LiteralPath $marker)) { throw 'Existing destination is not an owned LanCarbon build copy.' }
  if ([IO.Path]::GetFullPath((Get-Content -LiteralPath $marker -Raw).Trim()) -ne $source) { throw 'Build copy belongs to another source directory.' }
} else {
  New-Item -ItemType Directory -Path $destination | Out-Null
  Set-Content -LiteralPath $marker -Value $source -Encoding utf8
}
if (!(Test-Path -LiteralPath (Join-Path $source 'entry/src/main/resources/rawfile/web/tablet.html'))) { throw 'Run npm run prepare:harmony first.' }
# This owned build copy must not accumulate obsolete hashed bundles between HAP builds.
$generatedWeb = [IO.Path]::GetFullPath((Join-Path $destination 'entry/src/main/resources/rawfile/web'))
if (!$generatedWeb.StartsWith($destination.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Generated path escapes the owned build copy.' }
if (Test-Path -LiteralPath $generatedWeb) {
  $checkedDirectory = Get-Item -LiteralPath $generatedWeb -Force
  while ($checkedDirectory.FullName -ne $destination) {
    if ($checkedDirectory.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing to clear generated resources through a linked directory.' }
    $checkedDirectory = $checkedDirectory.Parent
  }
  Remove-Item -LiteralPath $generatedWeb -Recurse -Force
}
foreach ($file in Get-ChildItem -LiteralPath $source -Recurse -File -Force) {
  $relative = $file.FullName.Substring($source.Length + 1)
  if ($relative -match '(^|[\\/])(\.idea|\.hvigor|build|oh_modules|node_modules)([\\/]|$)' -or $relative -eq 'local.properties' -or $relative -match '\.(p12|p7b|cer|csr|pem)$') { continue }
  $target = Join-Path $destination $relative
  # DevEco owns local signingConfigs; never overwrite or print the signed build profile.
  if ($relative -eq 'build-profile.json5' -and (Test-Path -LiteralPath $target)) { continue }
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
  Copy-Item -LiteralPath $file.FullName -Destination $target -Force
}
Write-Output "DevEco project: $destination"
if ($PrepareOnly) { exit 0 }
$node = Join-Path $DevEcoPath 'tools/node/node.exe'
$hvigor = Join-Path $DevEcoPath 'tools/hvigor/bin/hvigorw.js'
if (!(Test-Path -LiteralPath $node) -or !(Test-Path -LiteralPath $hvigor)) { throw 'DevEco toolchain was not found.' }
$env:JAVA_HOME = Join-Path $DevEcoPath 'jbr'
$env:DEVECO_SDK_HOME = Join-Path $DevEcoPath 'sdk'
$env:PATH = (Join-Path $DevEcoPath 'tools/node') + ';' + $env:PATH
Push-Location -LiteralPath $destination
try {
  & $node $hvigor --mode module -p product=default -p module=entry@default assembleHap --no-daemon
  $buildExit = $LASTEXITCODE
} finally { Pop-Location }
exit $buildExit
