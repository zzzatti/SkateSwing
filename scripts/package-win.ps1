param([Parameter(Mandatory=$true)][string]$NodeArchive)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$output = Join-Path $root 'out'
$package = Join-Path $output 'windows'
$runtimeZip = Join-Path $output 'node-runtime.zip'
$runtimeRoot = Join-Path $output 'node-runtime'
$archive = Join-Path $output 'SkateSwing-Windows.zip'

if (!(Test-Path (Join-Path $output 'build\index.html'))) {
  throw 'Build out/build before packaging.'
}
if (Test-Path $package) { Remove-Item -Recurse -Force $package }
if (Test-Path $runtimeRoot) { Remove-Item -Recurse -Force $runtimeRoot }
Copy-Item -LiteralPath $NodeArchive -Destination $runtimeZip -Force
Expand-Archive -LiteralPath $runtimeZip -DestinationPath $runtimeRoot -Force
$distribution = Get-ChildItem $runtimeRoot -Directory | Select-Object -First 1
if (!$distribution -or !(Test-Path (Join-Path $distribution.FullName 'node.exe'))) {
  throw 'The downloaded Node archive has no Windows x64 runtime.'
}

New-Item -ItemType Directory -Force -Path (Join-Path $package 'runtime'),(Join-Path $package 'scripts'),
  (Join-Path $package 'out\build'),(Join-Path $package 'node_modules\three\build') | Out-Null
Copy-Item -LiteralPath (Join-Path $distribution.FullName 'node.exe') -Destination (Join-Path $package 'runtime\node.exe')
Copy-Item -LiteralPath (Join-Path $distribution.FullName 'LICENSE') -Destination (Join-Path $package 'runtime\node-LICENSE.txt')
Copy-Item -LiteralPath (Join-Path $root 'LICENSE') -Destination $package
Copy-Item -LiteralPath (Join-Path $root 'node_modules\three\package.json') -Destination (Join-Path $package 'node_modules\three')
Copy-Item -LiteralPath (Join-Path $root 'node_modules\three\LICENSE') -Destination (Join-Path $package 'node_modules\three')
foreach ($file in 'three.module.js','three.core.js') {
  Copy-Item -LiteralPath (Join-Path $root "node_modules\three\build\$file") -Destination (Join-Path $package 'node_modules\three\build')
}
Copy-Item -LiteralPath (Join-Path $root 'src') -Destination $package -Recurse
Copy-Item -LiteralPath (Join-Path $root 'worker') -Destination $package -Recurse
Copy-Item -LiteralPath (Join-Path $root 'scripts\serve.mjs') -Destination (Join-Path $package 'scripts')
Copy-Item -LiteralPath (Join-Path $root 'scripts\launch-win.mjs') -Destination (Join-Path $package 'scripts')
Get-ChildItem -LiteralPath (Join-Path $output 'build') -Force | ForEach-Object {
  Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $package 'out\build') -Recurse -Force
}
if (!(Test-Path (Join-Path $package 'out\build\index.html'))) {
  throw 'The packaged production index is missing.'
}

[IO.File]::WriteAllText((Join-Path $package 'package.json'), '{"type":"module"}', [Text.Encoding]::ASCII)
[IO.File]::WriteAllText((Join-Path $package 'PLAY.bat'), "@echo off`r`ncd /d `"%~dp0`"`r`n`"%~dp0runtime\node.exe`" `"%~dp0scripts\launch-win.mjs`"`r`n", [Text.Encoding]::ASCII)
[IO.File]::WriteAllText((Join-Path $package 'README.txt'), "SKATESWING - WINDOWS`r`n`r`n1. Extract this ZIP to a folder.`r`n2. Double-click PLAY.bat. The game opens in your default browser.`r`n3. Keep the console window open while playing; close it to stop the local server.`r`n`r`nNo Node.js install, project setup or internet connection is required. Microsoft Edge is included with Windows 11.`r`n", [Text.UTF8Encoding]::new($false))
if (Test-Path $archive) { Remove-Item -Force $archive }
Compress-Archive -Path (Join-Path $package '*') -DestinationPath $archive -CompressionLevel Optimal
Write-Output "Created $archive"
