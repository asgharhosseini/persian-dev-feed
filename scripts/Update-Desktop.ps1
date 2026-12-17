param([Parameter(Mandatory)][string]$AppRoot)

$ErrorActionPreference = 'Stop'
$app = [IO.Path]::GetFullPath($AppRoot)
$privateRepo = 'asgharhosseini/persian-dev-feed'
$versionPattern = '^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$'
$data = Join-Path $app 'data'
$log = Join-Path $data 'update.log'
$node = Join-Path $app 'runtime\node.exe'
$verify = Join-Path $app 'scripts\update-manifest.mjs'
$manifestName = 'Nabz-Update-Manifest.json'
$env:GH_PROMPT_DISABLED = '1'
$null = New-Item -ItemType Directory -Force -Path $data

function Write-UpdateLog([string]$Message) {
    "$(Get-Date -Format o) $Message" | Add-Content -LiteralPath $log -Encoding utf8
}

function Receive-UpdateFile([string]$File, [switch]$Overwrite) {
    if ($useGitHubCli) {
        $downloadArguments = @('release','download',$tag,'-R',$privateRepo,'--dir',$cache,'--pattern',$File)
        if ($Overwrite) { $downloadArguments += '--clobber' }
        & $gh @downloadArguments
    } else {
        & $node $verify download (Join-Path $cache $File) $version
    }
    if ($LASTEXITCODE -ne 0) { throw "Could not download update asset $File." }
}

try {
    $versionFile = Join-Path $app 'package.json'
    $installed = (Get-Content -LiteralPath $versionFile -Raw | ConvertFrom-Json).version
    if ($installed -notmatch $versionPattern) { throw 'Installed app has an invalid version.' }
    $latestJson = & $node $verify latest 2>$null
    $useGitHubCli = $LASTEXITCODE -ne 0
    if ($useGitHubCli) {
        $gh = Get-Command gh.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
        if (!$gh) { throw 'Unable to reach the public update channel. Private releases also require GitHub CLI sign-in.' }
        $latestJson = & $gh release view -R $privateRepo --json tagName,isDraft,isPrerelease,assets 2>$null
        if ($LASTEXITCODE -ne 0) { throw 'Cannot read the update channel. Check internet access and GitHub CLI sign-in for private releases.' }
    }
    $latest = $latestJson | ConvertFrom-Json
    if ($latest.isDraft -or $latest.isPrerelease -or $latest.tagName -notmatch '^v') { exit 0 }
    $version = $latest.tagName.Substring(1)
    if ($version -notmatch $versionPattern -or [version]$version -le [version]$installed) {
        Write-UpdateLog "Nabz $installed is up to date."
        exit 0
    }

    $tag = $latest.tagName
    $installerName = "Nabz-Setup-$version-x64.exe"
    $names = @($latest.assets | Select-Object -ExpandProperty name)
    if ($manifestName -notin $names -or $installerName -notin $names) { throw 'The latest release has no signed Windows installer.' }
    $cache = Join-Path $data "updates\$version"
    $null = New-Item -ItemType Directory -Force -Path $cache
    Receive-UpdateFile $manifestName -Overwrite
    $manifestPath = Join-Path $cache $manifestName
    & $node $verify verify $manifestPath $version
    if ($LASTEXITCODE -ne 0) { throw 'The release signature did not verify.' }

    $installer = Join-Path $cache $installerName
    if (Test-Path -LiteralPath $installer -PathType Leaf) {
        & $node $verify verify $manifestPath $version $installer 2>$null
        if ($LASTEXITCODE -ne 0) { Remove-Item -LiteralPath $installer }
    }
    if (!(Test-Path -LiteralPath $installer -PathType Leaf)) {
        Write-UpdateLog "Downloading Nabz $version."
        Receive-UpdateFile $installerName
    }
    & $node $verify verify $manifestPath $version $installer
    if ($LASTEXITCODE -ne 0) { throw 'The downloaded installer did not match the signed release.' }

    $busy = & $node $verify busy (Join-Path $data 'feed.sqlite')
    if ($LASTEXITCODE -ne 0 -or $busy -ne 'idle') {
        Write-UpdateLog "Nabz $version is verified. Installation is deferred while articles are being collected."
        exit 0
    }
    $installLog = Join-Path $data 'update-install.log'
    $setupArguments = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',('/DIR="'+$app+'"'),('/LOG="'+$installLog+'"'))
    Write-UpdateLog "Installing Nabz $version."
    $setup = Start-Process -FilePath $installer -ArgumentList $setupArguments -WindowStyle Hidden -Wait -PassThru
    if ($setup.ExitCode -ne 0 -or (Get-Content -LiteralPath $versionFile -Raw | ConvertFrom-Json).version -ne $version) {
        throw "Nabz update exited with code $($setup.ExitCode)."
    }
    Remove-Item -LiteralPath $installer,$manifestPath
    Write-UpdateLog "Installed Nabz $version."
} catch {
    Write-UpdateLog $_.Exception.Message
    Write-Error $_.Exception.Message -ErrorAction Continue
    exit 1
}
