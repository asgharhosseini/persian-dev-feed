param(
    [Parameter(Mandatory)][ValidateSet('Prepare', 'Install', 'Remove', 'Open')][string]$Mode,
    [Parameter(Mandatory)][string]$AppRoot,
    [ValidatePattern('^[A-Za-z0-9-]+$')][string]$TaskPrefix = 'PersianDevFeed',
    [ValidateRange(1,65535)][int]$Port = 4178,
    [switch]$SkipUpdater
)

$ErrorActionPreference = 'Stop'
$app = [IO.Path]::GetFullPath($AppRoot)
$node = Join-Path $app 'runtime\node.exe'
$envFile = Join-Path $app '.env'
$serverTask = "$TaskPrefix-Server"
$refreshTask = "$TaskPrefix-Refresh"
$updateTask = "$TaskPrefix-Update"
$taskNames = @($serverTask, $refreshTask)
$tasks = @(Get-ScheduledTask -TaskName $taskNames -ErrorAction SilentlyContinue)
if ($Mode -eq 'Install') {
    $logDirectory = Join-Path $app 'data'
    $null = New-Item -ItemType Directory -Force -Path $logDirectory
    $null = Start-Transcript -LiteralPath (Join-Path $logDirectory 'setup.log') -Append
}

function Get-FeedPort {
    if (Test-Path -LiteralPath $envFile -PathType Leaf) {
        $configured = & $node "--env-file=$envFile" -p 'process.env.FEED_PORT||String()' 2>$null
        if ($LASTEXITCODE -eq 0 -and $configured -match '^\d{1,5}$' -and [int]$configured -ge 1 -and [int]$configured -le 65535) { return [int]$configured }
    }
    return $Port
}

function Test-FeedHealth([int]$LocalPort) {
    try {
        $result = Invoke-WebRequest "http://127.0.0.1:$LocalPort/health" -UseBasicParsing -TimeoutSec 1
        return $result.Content.Trim() -eq 'PersianDevFeed'
    } catch { return $false }
}

function Wait-FeedHealth([int]$LocalPort) {
    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    do {
        if (Test-FeedHealth $LocalPort) { return }
        Start-Sleep -Milliseconds 300
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "The local news reader did not respond on port $LocalPort. See data\server.err.log."
}

function Stop-FeedTasks($TasksToStop) {
    foreach ($task in $TasksToStop) {
        if ($task.State -eq 'Running') { Stop-ScheduledTask -InputObject $task }
    }
}

function Register-FeedUpdater {
    if ($SkipUpdater) { return }
    $current = Get-ScheduledTask -TaskName $updateTask -ErrorAction SilentlyContinue
    if ($current) {
        if ($current.Actions[0].WorkingDirectory -ne $app) { throw "An unrelated task already uses the name $updateTask." }
        return
    }
    $powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $runner = Join-Path $app 'scripts\Update-Desktop.ps1'
    $arguments = '-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "{0}" -AppRoot "{1}"' -f $runner, $app
    $action = New-ScheduledTaskAction -Execute $powershell -Argument $arguments -WorkingDirectory $app
    $user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
    $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
    $triggers = @((New-ScheduledTaskTrigger -AtLogOn -User $user), (New-ScheduledTaskTrigger -Daily -At ([DateTime]::Today.AddHours(9))))
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 2)
    $null = Register-ScheduledTask -TaskName $updateTask -Description 'Checks for signed updates to Nabz.' `
        -Action $action -Principal $principal -Trigger $triggers -Settings $settings
}

function Stop-PackagedProcesses {
    # Executable paths distinguish this installation from source checkouts and other Node apps.
    $deadline = [DateTime]::UtcNow.AddSeconds(4)
    do {
        $running = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object ExecutablePath -eq $node)
        if (!$running.Count) { return }
        Start-Sleep -Milliseconds 250
    } while ([DateTime]::UtcNow -lt $deadline)
    foreach ($process in $running) { Stop-Process -Id $process.ProcessId -ErrorAction SilentlyContinue }
}

function Get-CodexBinary {
    $commands = @(Get-Command codex.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
    $npmCodex = Join-Path $env:APPDATA 'npm\node_modules\@openai\codex'
    if (Test-Path -LiteralPath $npmCodex -PathType Container) {
        $commands = @((Get-ChildItem -LiteralPath $npmCodex -Recurse -Filter 'codex.exe' -File | Select-Object -ExpandProperty FullName)) + $commands
    }
    return $commands | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
}

function Initialize-Settings([string]$PreviousRoot) {
    if (Test-Path -LiteralPath $envFile -PathType Leaf) { return }
    $values = @("FEED_PORT=$Port")
    $previousEnv = if ($PreviousRoot) { Join-Path $PreviousRoot '.env' }
    if ($previousEnv -and (Test-Path -LiteralPath $previousEnv -PathType Leaf)) {
        $values += @(Get-Content -LiteralPath $previousEnv -Encoding UTF8 | Where-Object {
            $_ -match '^\s*FEED_(ARTICLE_ENGINE|CODEX_EXE|CODEX_MODEL|TRANSLATE)\s*='
        })
    }
    if (!($values -match '^\s*FEED_ARTICLE_ENGINE\s*=')) {
        $codex = Get-CodexBinary
        if ($codex) {
            $values += @('FEED_ARTICLE_ENGINE=codex', ('FEED_CODEX_EXE="' + $codex.Replace('\','/') + '"'))
        }
    }
    [IO.File]::WriteAllLines($envFile, [string[]]$values, (New-Object System.Text.UTF8Encoding($false)))
}

$appTasks = @($tasks | Where-Object { $_.Actions[0].WorkingDirectory -eq $app })
switch ($Mode) {
    'Prepare' {
        Stop-FeedTasks $appTasks
        Stop-PackagedProcesses
    }
    'Install' {
        $previousTask = $tasks | Where-Object TaskName -eq $serverTask | Select-Object -First 1
        $previousRoot = if ($previousTask) { $previousTask.Actions[0].WorkingDirectory }
        foreach ($task in $tasks) {
            $taskRoot = $task.Actions[0].WorkingDirectory
            if (!$taskRoot -or ($taskRoot -ne $app -and !(Test-Path -LiteralPath (Join-Path $taskRoot 'src\db.mjs')))) {
                throw "An unrelated task already uses the name $($task.TaskName)."
            }
        }
        $original = @($tasks | ForEach-Object {
            @{ Name = $_.TaskName; Xml = (Export-ScheduledTask -TaskName $_.TaskName); Running = $_.State -eq 'Running' }
        })
        Initialize-Settings $previousRoot
        if ($previousRoot -and $previousRoot -ne $app) {
            & $node (Join-Path $app 'scripts\copy-archive.mjs') (Join-Path $previousRoot 'data\feed.sqlite') (Join-Path $app 'data\feed.sqlite')
            if ($LASTEXITCODE -ne 0) { throw 'The previously collected archive could not be copied.' }
            $oldSources = Join-Path $previousRoot 'sources.local.json'
            $newSources = Join-Path $app 'sources.local.json'
            if ((Test-Path -LiteralPath $oldSources) -and !(Test-Path -LiteralPath $newSources)) { Copy-Item -LiteralPath $oldSources -Destination $newSources }
        }
        $time = '08:00'
        $priorRefresh = $tasks | Where-Object TaskName -eq $refreshTask | Select-Object -First 1
        if ($priorRefresh) {
            $daily = $priorRefresh.Triggers | Where-Object { $_.CimClass.CimClassName -eq 'MSFT_TaskDailyTrigger' } | Select-Object -First 1
            if ($daily -and $daily.StartBoundary) { $time = ([DateTime]::Parse($daily.StartBoundary)).ToString('HH:mm') }
        }
        $localPort = Get-FeedPort
        try {
            Stop-FeedTasks $tasks
            if ($previousRoot -and $previousRoot -ne $app) {
                $deadline = [DateTime]::UtcNow.AddSeconds(7)
                while ((Test-FeedHealth $localPort) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 250 }
                if (Test-FeedHealth $localPort) { throw 'The previous instance is still serving requests. Close it and retry setup.' }
            }
            & (Join-Path $app 'scripts\Install-ScheduledTasks.ps1') -Time $time -TaskPrefix $TaskPrefix -NodePath $node -RegisterOnly | Out-Null
            Start-ScheduledTask -TaskName $serverTask
            Wait-FeedHealth $localPort
            Start-ScheduledTask -TaskName $refreshTask
            Register-FeedUpdater
        } catch {
            $problem = $_
            foreach ($name in $taskNames) {
                $task = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
                if ($task -and $task.Actions[0].WorkingDirectory -eq $app) {
                    Stop-FeedTasks @($task)
                    Unregister-ScheduledTask -TaskName $name -Confirm:$false
                }
            }
            Stop-PackagedProcesses
            foreach ($backup in $original) {
                $null = Register-ScheduledTask -TaskName $backup.Name -Xml $backup.Xml -Force
                if ($backup.Running) { Start-ScheduledTask -TaskName $backup.Name }
            }
            throw $problem
        }
    }
    'Remove' {
        $updater = Get-ScheduledTask -TaskName $updateTask -ErrorAction SilentlyContinue
        if ($updater -and $updater.Actions[0].WorkingDirectory -eq $app) {
            Stop-FeedTasks @($updater)
            Unregister-ScheduledTask -TaskName $updateTask -Confirm:$false
        }
        Stop-FeedTasks $appTasks
        Stop-PackagedProcesses
        foreach ($task in $appTasks) { Unregister-ScheduledTask -TaskName $task.TaskName -Confirm:$false }
    }
    'Open' {
        $localPort = Get-FeedPort
        try {
            if (!(Test-FeedHealth $localPort)) {
                Start-ScheduledTask -TaskName $serverTask
                Wait-FeedHealth $localPort
            }
            Start-Process "http://127.0.0.1:$localPort/"
        } catch {
            Add-Type -AssemblyName System.Windows.Forms
            $null = [Windows.Forms.MessageBox]::Show($_.Exception.Message, 'Nabz')
            throw
        }
    }
}
