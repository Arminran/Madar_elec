# Downloads the minimal Android toolchain used by scripts/build-android.js.
# No Gradle, Android Studio, or system-wide installation is required.
# Everything is extracted into .toolchain/ inside this project.

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$toolchain = Join-Path $root '.toolchain'
$downloads = Join-Path $toolchain 'downloads'
New-Item -ItemType Directory -Force -Path $downloads | Out-Null

$items = @(
  @{ Name = 'jdk17.zip'; Url = 'https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2/OpenJDK17U-jdk_x64_windows_hotspot_17.0.21.1_2.zip' },
  @{ Name = 'build-tools-r35.zip'; Url = 'https://redirector.gvt1.com/edgedl/android/repository/build-tools_r35_windows.zip' },
  @{ Name = 'platform-35.zip'; Url = 'https://redirector.gvt1.com/edgedl/android/repository/platform-35_r02.zip' }
)

foreach ($item in $items) {
  $out = Join-Path $downloads $item.Name
  if (-not (Test-Path $out)) {
    Write-Host "Downloading $($item.Name) ..."
    & curl.exe -L --retry 3 --retry-delay 2 -sS -o $out $item.Url
    if ($LASTEXITCODE -ne 0) { throw "Download failed: $($item.Name)" }
  }
}

function Expand-Tool {
  param([string]$Zip, [string]$WorkName, [string]$Destination)
  $marker = Join-Path $Destination '.extracted'
  if (Test-Path $marker) { return }
  Write-Host "Extracting $(Split-Path -Leaf $Zip) ..."
  $tmp = Join-Path $toolchain $WorkName
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Expand-Archive -Path $Zip -DestinationPath $tmp
  $first = Get-ChildItem $tmp -Directory | Select-Object -First 1
  if (-not $first) { throw "Unexpected archive layout: $Zip" }
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Destination) | Out-Null
  if (Test-Path $Destination) { Remove-Item -Recurse -Force $Destination }
  Move-Item $first.FullName $Destination
  Remove-Item -Recurse -Force $tmp
  New-Item -ItemType File -Force -Path $marker | Out-Null
}

Expand-Tool -Zip (Join-Path $downloads 'jdk17.zip') -WorkName 'jdk-tmp' -Destination (Join-Path $toolchain 'jdk17')
Expand-Tool -Zip (Join-Path $downloads 'build-tools-r35.zip') -WorkName 'bt-tmp' -Destination (Join-Path $toolchain 'android-sdk\build-tools\35.0.0')
Expand-Tool -Zip (Join-Path $downloads 'platform-35.zip') -WorkName 'plat-tmp' -Destination (Join-Path $toolchain 'android-sdk\platforms\android-35')

Write-Host 'Android toolchain is ready. Run: npm run build:android'
