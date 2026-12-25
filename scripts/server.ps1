# Runs the TraceMark server in Docker inside WSL.
#   .\scripts\server.ps1          start (works offline once built)
#   .\scripts\server.ps1 build    rebuild after changing the code, then start
#   .\scripts\server.ps1 stop     stop, keeping all data
#   .\scripts\server.ps1 logs     follow the logs
param([ValidateSet('start', 'build', 'stop', 'logs')][string]$Action = 'start', [string]$Distro = 'kali-linux')
$repo = (Resolve-Path "$PSScriptRoot\..").Path
$mark = 'tracemark-keepalive'

if ($Action -eq 'logs') { wsl -d $Distro -u root --cd $repo -- docker compose logs -f --tail 100; exit }
if ($Action -eq 'stop') {
    wsl -d $Distro -u root --cd $repo -- docker compose stop
    wsl -d $Distro -u root -- pkill -f $mark
    exit
}

if (-not (Test-Path "$repo\.env")) { throw 'Copy .env.example to .env and set the passwords first.' }
# WSL shuts a distro down when no Windows program is using it, even with Docker running. This keeps it up.
wsl -d $Distro -u root -- pgrep -f "^$mark" | Out-Null
if ($LASTEXITCODE -ne 0) {
    Start-Process wsl -WindowStyle Hidden -ArgumentList "-d $Distro -u root -- bash -c `"exec -a $mark sleep infinity`""
}
if ($Action -eq 'build') { wsl -d $Distro -u root --cd $repo -- docker compose build }
wsl -d $Distro -u root --cd $repo -- docker compose up -d
if ($LASTEXITCODE -ne 0) { throw 'docker compose failed.' }

$port = 8080
$line = Select-String -Path "$repo\.env" -Pattern '^TRACEMARK_PORT=(\d+)'
if ($line) { $port = $line.Matches[0].Groups[1].Value }
Write-Host 'Waiting for the server to load its models...'
for ($i = 0; $i -lt 60; $i++) {
    try { if ((Invoke-RestMethod "http://localhost:$port/api/health" -TimeoutSec 3).ok) { Write-Host "Ready: http://localhost:$port"; exit } } catch {}
    Start-Sleep 2
}
throw 'The server did not become ready. Run: .\scripts\server.ps1 logs'
