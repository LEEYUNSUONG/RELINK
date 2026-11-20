param([ValidateSet('start','stop','ai')][string]$Action = 'start')
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$local = Join-Path $PSScriptRoot '.local'
New-Item -ItemType Directory -Force $local | Out-Null
if ($Action -eq 'stop') {
    foreach ($name in 'web','ai') {
        $record = Join-Path $local "$name.process.json"
        if (Test-Path $record) {
            $saved = Get-Content $record -Raw | ConvertFrom-Json
            $existing = Get-Process -Id $saved.Id -ErrorAction SilentlyContinue
            if ($existing -and $existing.StartTime.ToUniversalTime() -eq ([DateTime]$saved.StartTime).ToUniversalTime()) { & taskkill.exe /PID $saved.Id /T /F | Out-Null }
            Remove-Item -LiteralPath $record
        }
    }
    Write-Host 'RELINK test AI stopped. MySQL data is preserved.'
    exit
}
$settingsPath = Join-Path $local 'runtime.json'
if (!(Test-Path $settingsPath)) {
    $secure = Read-Host 'MySQL relink_app password' -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
    @{DBPassword=$password; DBUser='relink_app'; DBUrl='jdbc:mysql://127.0.0.1:3306/relink?serverTimezone=Asia/Seoul'; ServerPort=8081; AiPort=8002} | ConvertTo-Json | Set-Content $settingsPath -Encoding UTF8
}
$settings = Get-Content $settingsPath -Raw | ConvertFrom-Json
$env:RELINK_DB_PASSWORD = $settings.DBPassword
$env:DB_USER = $settings.DBUser
$env:DB_URL = $settings.DBUrl
$env:SERVER_PORT = [string]$settings.ServerPort
$env:AI_ENABLED = 'true'
$env:AI_URL = "http://127.0.0.1:$($settings.AiPort)"
$env:HF_HUB_DISABLE_SYMLINKS_WARNING = '1'
function Start-OwnedProcess($name, $exe, $arguments) {
    $record = Join-Path $local "$name.process.json"
    if (Test-Path $record) {
        $saved = Get-Content $record -Raw | ConvertFrom-Json
        $existing = Get-Process -Id $saved.Id -ErrorAction SilentlyContinue
        if ($existing -and $existing.StartTime.ToUniversalTime() -eq ([DateTime]$saved.StartTime).ToUniversalTime()) { Write-Host "$name already running."; return }
    }
    $process = Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $local "$name.log") -RedirectStandardError (Join-Path $local "$name.err.log") -PassThru
    @{Id=$process.Id;StartTime=$process.StartTime.ToUniversalTime().ToString('o')} | ConvertTo-Json | Set-Content $record
}
$python = Join-Path $PSScriptRoot '.venv/Scripts/python.exe'
if (!(Test-Path $python)) { throw 'Run python -m venv .venv and install ai/requirements.txt first.' }
if ($Action -eq 'ai') { & $python -m uvicorn app:app --app-dir ai --host 127.0.0.1 --port $settings.AiPort; exit $LASTEXITCODE }
if (!(Test-Path 'release/relink.jar')) { throw 'Build the backend and copy its jar to release/relink.jar first.' }
Start-OwnedProcess 'ai' $python "-m uvicorn app:app --app-dir ai --host 127.0.0.1 --port $($settings.AiPort)"
Start-OwnedProcess 'web' (Get-Command java.exe).Source '-jar release/relink.jar --app.examples=true'
Write-Host "Website: http://127.0.0.1:$($settings.ServerPort)"
Write-Host "AI health: $env:AI_URL/health"
Write-Host 'Allow time for model loading. Logs are in .local.'
