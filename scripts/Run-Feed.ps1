param(
    [Parameter(Mandatory)][string]$Node,
    [ValidateSet('Server', 'Refresh')][string]$Mode = 'Server'
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$null = New-Item -ItemType Directory -Path 'data' -Force
$log = Join-Path (Get-Location) ("data\" + $Mode.ToLowerInvariant())
(Get-Date -Format o) | Out-File -LiteralPath "$log.log" -Append -Encoding utf8
$nodeArguments = @('--env-file-if-exists=.env')
if ($Mode -eq 'Server') {
    $env:FEED_TASK_PARENT_PID = $PID
    $nodeArguments += 'src/server.mjs'
}
else { $nodeArguments += @('src/refresh.mjs', '--due') }

try {
    $process = Start-Process -FilePath $Node -ArgumentList $nodeArguments -WorkingDirectory (Get-Location).Path `
        -WindowStyle Hidden -RedirectStandardOutput "$log.out.log" -RedirectStandardError "$log.err.log" -PassThru -Wait
    "Node exited with $($process.ExitCode)" | Out-File -LiteralPath "$log.log" -Append -Encoding utf8
    exit $process.ExitCode
} catch {
    $_ | Out-String | Out-File -LiteralPath "$log.log" -Append -Encoding utf8
    throw
}
