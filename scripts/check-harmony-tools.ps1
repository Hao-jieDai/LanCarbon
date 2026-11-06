$ErrorActionPreference = 'Stop'
$candidates = @('C:\Program Files\Huawei\DevEco Studio', 'C:\Program Files\Huawei\DevEco Studio Next', "$env:LOCALAPPDATA\Huawei\DevEco Studio")
if ($args.Count -gt 0) { $candidates = @($args[0]) + $candidates }
$found = $false
foreach ($candidate in $candidates) {
  if (!(Test-Path -LiteralPath $candidate)) { continue }
  Write-Output "DevEco directory: $candidate"
  $files = Get-ChildItem -LiteralPath $candidate -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -in @('hdc.exe', 'hvigorw.bat', 'ohpm.bat', 'java.exe') }
  $files | ForEach-Object { Write-Output $_.FullName }
  $hdc = $files | Where-Object Name -EQ 'hdc.exe' | Select-Object -First 1
  if ($hdc) { & $hdc.FullName list targets; $found = $true }
}
if (!$found) { Write-Output 'No HarmonyOS hdc found. Install DevEco Studio from https://developer.huawei.com/consumer/cn/deveco-studio/ and pass the installation directory to this script.'; exit 1 }
