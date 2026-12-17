param(
    [ValidatePattern('^([01]\d|2[0-3]):[0-5]\d$')][string]$Time = '08:00',
    [ValidatePattern('^[A-Za-z0-9-]+$')][string]$TaskPrefix = 'PersianDevFeed',
    [string]$NodePath,
    [switch]$RegisterOnly
)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$node = if ($NodePath) { (Resolve-Path -LiteralPath $NodePath).Path }
else { Get-Command node.exe -CommandType Application | Select-Object -First 1 -ExpandProperty Source }
$runner = Join-Path $PSScriptRoot 'Run-Feed.ps1'
$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$logon = New-ScheduledTaskTrigger -AtLogOn -User $user
$clock = [DateTime]::ParseExact($Time, 'HH:mm', [Globalization.CultureInfo]::InvariantCulture)
$daily = New-ScheduledTaskTrigger -Daily -At $clock
# A future daily occurrence can be caught up on sign-in by the refresh command's due check.
$shared = @{ StartWhenAvailable = $true; AllowStartIfOnBatteries = $true; DontStopIfGoingOnBatteries = $true; MultipleInstances = 'IgnoreNew' }
$refreshSettings = New-ScheduledTaskSettingsSet @shared -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 35)
$serverSettings = New-ScheduledTaskSettingsSet @shared -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

function New-FeedAction([string]$Mode) {
    $arguments = '-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "{0}" -Node "{1}" -Mode {2}' -f $runner, $node, $Mode
    New-ScheduledTaskAction -Execute $powershell -Argument $arguments -WorkingDirectory $project
}

$null = Register-ScheduledTask -TaskName "$TaskPrefix-Refresh" -Description 'Collects public programming news and GitHub trends.' `
    -Action (New-FeedAction 'Refresh') -Principal $principal -Trigger @($daily, $logon) -Settings $refreshSettings -Force
$null = Register-ScheduledTask -TaskName "$TaskPrefix-Server" -Description 'Serves the local Persian programming news reader.' `
    -Action (New-FeedAction 'Server') -Principal $principal -Trigger $logon -Settings $serverSettings -Force
if (!$RegisterOnly) {
    Start-ScheduledTask -TaskName "$TaskPrefix-Server"
    Start-ScheduledTask -TaskName "$TaskPrefix-Refresh"
}
Get-ScheduledTask -TaskName "$TaskPrefix-Server","$TaskPrefix-Refresh" | Select-Object TaskName, State
