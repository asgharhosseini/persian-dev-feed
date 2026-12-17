param(
    [string]$CompilerPath,
    [switch]$WithTestInstaller
)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$build = Join-Path $project '.build'
$output = Join-Path $project 'dist'
$null = New-Item -ItemType Directory -Force -Path $build,$output
if (!$CompilerPath) {
    $paths = @((Join-Path $build 'tools\InnoSetup\ISCC.exe'))
    if (${env:ProgramFiles(x86)}) { $paths += Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe' }
    if ($env:ProgramFiles) { $paths += Join-Path $env:ProgramFiles 'Inno Setup 7\ISCC.exe' }
    $CompilerPath = $paths | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
}
if (!$CompilerPath) { throw 'Install Inno Setup or pass its ISCC.exe path with -CompilerPath.' }
$node = Get-Command node.exe -CommandType Application | Select-Object -First 1 -ExpandProperty Source
$runtime = & $node -p 'process.platform+String.fromCharCode(32)+process.arch+String.fromCharCode(32)+process.versions.node'
if ($runtime -notmatch '^win32 x64 (24\.\d+\.\d+)$') { throw 'Build on Windows with the x64 Node.js 24 runtime.' }
$nodeVersion = $Matches[1]
$appVersion = (Get-Content -Raw (Join-Path $project 'package.json') | ConvertFrom-Json).version
$payload = Join-Path $build ('payload-' + [Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $payload
$runtimeDir = Join-Path $payload 'runtime'
$null = New-Item -ItemType Directory -Path $runtimeDir
foreach ($directory in @('src','public')) {
    Copy-Item -LiteralPath (Join-Path $project $directory) -Destination (Join-Path $payload $directory) -Recurse
}
foreach ($file in @('README.md','sources.json','package.json','package-lock.json','scripts\Manage-Desktop.ps1',
        'scripts\Run-Feed.ps1','scripts\Install-ScheduledTasks.ps1','scripts\copy-archive.mjs','scripts\Update-Desktop.ps1',
        'scripts\update-manifest.mjs','installer\UpdatePublicKey.pem')) {
    $target = Join-Path $payload $file
    $null = New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target)
    Copy-Item -LiteralPath (Join-Path $project $file) -Destination $target
}
Copy-Item -LiteralPath $node -Destination (Join-Path $runtimeDir 'node.exe')
$license = Join-Path $build "node-$nodeVersion-LICENSE.txt"
if (!(Test-Path -LiteralPath $license -PathType Leaf)) {
    Invoke-WebRequest "https://raw.githubusercontent.com/nodejs/node/v$nodeVersion/LICENSE" -UseBasicParsing -OutFile $license
}
Copy-Item -LiteralPath $license -Destination (Join-Path $runtimeDir 'LICENSE.txt')
Push-Location -LiteralPath $payload
try {
    npm.cmd ci --omit=dev --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    & (Join-Path $runtimeDir 'node.exe') --input-type=module -e "import 'cheerio'; import 'node:sqlite'; import '@huggingface/transformers';"
    if ($LASTEXITCODE -ne 0) { throw 'The packaged Node runtime could not load app dependencies.' }
} finally { Pop-Location }

$env:NABZ_BUILD_PAYLOAD = $payload
$env:NABZ_BUILD_OUTPUT = $output
$env:NABZ_BUILD_VERSION = $appVersion
$script = Join-Path $project 'installer\Nabz.iss'
& $CompilerPath '/Q' $script
if ($LASTEXITCODE -ne 0) { throw 'The release installer failed to compile.' }
if ($WithTestInstaller) {
    $env:NABZ_BUILD_OUTPUT = $build
    & $CompilerPath '/Q' '/DTestBuild=1' $script
    if ($LASTEXITCODE -ne 0) { throw 'The isolated test installer failed to compile.' }
}
Get-Item -LiteralPath (Join-Path $output "Nabz-Setup-$appVersion-x64.exe")
