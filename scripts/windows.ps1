param([ValidateSet('start','stop','db','ai','backend','frontend')][string]$Action = 'start')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
$local = Join-Path $root '.local'
New-Item -ItemType Directory -Force $local | Out-Null
if (Test-Path '.env') {
    foreach ($line in Get-Content '.env') {
        if ($line -match '^([A-Z_]+)=(.*)$') { [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process') }
    }
}
function New-Secret {
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return ($bytes | ForEach-Object { $_.ToString('x2') }) -join ''
}
function Start-Database {
    # Windows PowerShell 5.1 turns a native command's stderr into a terminating error under 'Stop'.
    # Failures here are detected through $LASTEXITCODE instead.
    $ErrorActionPreference = 'Continue'
    if (!(Test-Path '.env')) {
        $db = New-Secret
        $admin = New-Secret
        # LF only: start-backend.sh and start-db.sh source this file from bash.
        [IO.File]::WriteAllText((Join-Path $root '.env'), "DB_PASSWORD=$db`nMYSQL_ROOT_PASSWORD=$admin`n")
        $env:DB_PASSWORD = $db
        $env:MYSQL_ROOT_PASSWORD = $admin
    }
    & docker info --format '{{.ServerVersion}}' *> $null
    if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop first.' }
    & docker container inspect relink-mysql *> $null
    if ($LASTEXITCODE -eq 0) {
        & docker start relink-mysql *> $null
        if ($LASTEXITCODE -ne 0) { throw 'relink-mysql could not start. Check: docker logs relink-mysql' }
    }
    else {
        $port = if ($env:DB_PORT) { $env:DB_PORT } else { '3306' }
        if (Get-NetTCPConnection -LocalPort ([int]$port) -State Listen -ErrorAction SilentlyContinue) {
            throw "Port $port is already in use (often a local MySQL). Add DB_PORT=<free port> to .env, for example DB_PORT=3307."
        }
        $env:MYSQL_PASSWORD = $env:DB_PASSWORD
        & docker run -d --name relink-mysql --restart unless-stopped --env-file .env -e MYSQL_PASSWORD -e MYSQL_DATABASE=relink -e MYSQL_USER=relink -p "127.0.0.1:${port}:3306" -v relink-mysql:/var/lib/mysql mysql:8.4
        if ($LASTEXITCODE -ne 0) { throw 'MySQL container creation failed.' }
    }
    for ($i = 0; $i -lt 120; $i++) {
        # Over TCP: the image's temporary init server answers on the socket only, then restarts.
        # No double quotes inside: Windows PowerShell 5.1 strips them from native command arguments.
        & docker exec relink-mysql sh -c 'MYSQL_PWD=$MYSQL_ROOT_PASSWORD mysql -h127.0.0.1 -uroot -Nse ''SELECT 1''' *> $null
        if ($LASTEXITCODE -eq 0) {
            $binding = (& docker port relink-mysql 3306/tcp | Select-Object -First 1)
            if ($binding -notmatch ':(\d+)$') { throw 'Cannot determine MySQL port.' }
            $env:DB_URL = "jdbc:mysql://127.0.0.1:$($Matches[1])/relink?connectionTimeZone=UTC"
            Write-Host 'MySQL ready.'; return
        }
        Start-Sleep 2
    }
    throw 'MySQL is not ready. Check: docker logs relink-mysql'
}
function Start-ServiceProcess($name, $exe, $arguments, $workingDirectory) {
    $pidFile = Join-Path $local "$name.pid"
    if (Test-Path $pidFile) {
        $existing = Get-Process -Id ([int](Get-Content $pidFile)) -ErrorAction SilentlyContinue
        if ($existing) { Write-Host "$name already running."; return }
    }
    $process = Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $workingDirectory -WindowStyle Hidden -RedirectStandardOutput (Join-Path $local "$name.log") -RedirectStandardError (Join-Path $local "$name.err.log") -PassThru
    $process.Id | Set-Content $pidFile
}
switch ($Action) {
    'db' { Start-Database }
    'ai' { & "$root/.venv/Scripts/python.exe" -m uvicorn app:app --app-dir "$root/ai" --host 127.0.0.1 --port 8001 }
    'backend' { Start-Database; & java -jar backend/target/relink-0.1.0.jar }
    'frontend' { Set-Location frontend; & npm.cmd run dev -- --port 5173 --strictPort }
    'start' {
        # Services start hidden, so report missing setup here instead of failing silently in a log.
        foreach ($need in @(
            @('.venv/Scripts/python.exe', 'python -m venv .venv, then .venv\Scripts\pip install -r ai\requirements.txt'),
            @('backend/target/relink-0.1.0.jar', 'mvn -f backend/pom.xml package'),
            @('frontend/node_modules/vite/bin/vite.js', 'cd frontend, then npm ci')
        )) {
            if (!(Test-Path $need[0])) { throw "Missing $($need[0]). Run: $($need[1])" }
        }
        Start-Database
        Start-ServiceProcess 'ai' "$root/.venv/Scripts/python.exe" '-m uvicorn app:app --app-dir ai --host 127.0.0.1 --port 8001' $root
        Start-ServiceProcess 'backend' (Get-Command java.exe).Source '-jar backend/target/relink-0.1.0.jar' $root
        Start-ServiceProcess 'frontend' (Get-Command node.exe).Source 'node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort' "$root/frontend"
        Write-Host 'RELINK: http://127.0.0.1:5173'
        Write-Host 'AI may take time to load. Logs: .local'
    }
    'stop' {
        foreach ($name in 'ai','backend','frontend') {
            $pidFile = Join-Path $local "$name.pid"
            if (Test-Path $pidFile) {
                Stop-Process -Id ([int](Get-Content $pidFile)) -ErrorAction SilentlyContinue
                Remove-Item -LiteralPath $pidFile
            }
        }
        & docker stop relink-mysql
    }
}
