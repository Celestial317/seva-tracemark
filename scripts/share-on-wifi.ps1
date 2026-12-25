#Requires -RunAsAdministrator
# Lets phones on the same Wi-Fi reach the server in WSL. Run again after each Windows or WSL restart,
# because WSL gets a new address.   Undo:  .\scripts\share-on-wifi.ps1 -Remove
param([switch]$Remove, [int]$Port = 8080, [string]$Distro = 'kali-linux')
$ErrorActionPreference = 'Stop'
$rule = "TraceMark $Port"
netsh interface portproxy delete v4tov4 listenport=$Port listenaddress=0.0.0.0 | Out-Null
Get-NetFirewallRule -DisplayName $rule -ErrorAction SilentlyContinue | Remove-NetFirewallRule
if ($Remove) { Write-Host 'Phones can no longer reach the server.'; exit }

$wslIp = ((wsl -d $Distro -- ip -4 -o addr show eth0) -join ' ' | Select-String '\d+\.\d+\.\d+\.\d+').Matches[0].Value
netsh interface portproxy add v4tov4 listenport=$Port listenaddress=0.0.0.0 connectport=$Port connectaddress=$wslIp | Out-Null
New-NetFirewallRule -DisplayName $rule -Direction Inbound -Action Allow -Protocol TCP -LocalPort $Port -RemoteAddress LocalSubnet | Out-Null
$wifi = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress
Write-Host "Enter this as the server address in the apps: ${wifi}:$Port"
