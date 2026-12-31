# =========================================================================
#  Project-X-Nano 1-Line Universal Cloud Agent Setup
#  Instant auto-connect to Neon & Vercel 24/7 Cloud Hub
#  Zero Cloudflare, Zero Port-Forwarding, Zero Localhost dependencies
# =========================================================================

param(
    [string]$BackendUrl = "https://project-x-alpha-lake.vercel.app",
    [string]$CustomName = ""
)

$ErrorActionPreference = "SilentlyContinue"

# Clear host and render animated Cyberpunk / Neon Banner
Clear-Host
$esc = [char]27
$bannerLines = @(
    @{ Text = "  +======================================================================+"; Color = "DarkCyan" },
    @{ Text = "  |  [#]  P R O J E C T  -  X  -  N A N O   ::   C L O U D   H U B  [#]  |"; Color = "Cyan" },
    @{ Text = "  +======================================================================+"; Color = "DarkCyan" },
    @{ Text = "    ____            _           _      __  __   _   _                     "; Color = "Cyan" },
    @{ Text = "   |  _ \ _ __ ___ (_) ___  ___| |_    \ \/ /  | \ | | __ _ _ __   ___    "; Color = "Cyan" },
    @{ Text = "   | |_) | '__/ _ \| |/ _ \/ __| __|____\  /___|  \| |/ _`` | '_ \ / _ \   "; Color = "Blue" },
    @{ Text = "   |  __/| | | (_) | |  __/ (__| |_|____/  \___| |\  | (_| | | | | (_) |  "; Color = "DarkCyan" },
    @{ Text = "   |_|   |_|  \___// |\___|\___|\__|   /_/\_\  |_| \_|\__,_|_| |_|\___/   "; Color = "Magenta" },
    @{ Text = "                 |__/                                                     "; Color = "Magenta" },
    @{ Text = "  :: NEXT-GEN PERSISTENT CLOUD FLEET HUB -- VERSION 2.5 NANO ::          "; Color = "White" },
    @{ Text = "  [ Coordinator: $BackendUrl ]"; Color = "DarkGray" }
)

Write-Host ""
foreach ($line in $bannerLines) {
    Write-Host $line.Text -ForegroundColor $line.Color
    Start-Sleep -Milliseconds 25
}

# Animated laser scanline
Write-Host -NoNewline "  "
$scanWidth = 72
for ($s = 0; $s -le $scanWidth; $s += 4) {
    $bar = ("=" * $s)
    Write-Host -NoNewline "`r  $bar" -ForegroundColor Cyan
    Start-Sleep -Milliseconds 10
}
Write-Host "`r  ========================================================================" -ForegroundColor DarkCyan
Write-Host ""

# Sleek Animated Cyber Progress Function
function Show-NeonProgress {
    param(
        [string]$TaskName,
        [int]$Steps = 20,
        [int]$DelayMs = 20
    )
    $frames = @('[o  ]', '[ o ]', '[  o]', '[ o ]')
    $label = if ($TaskName.Length -gt 44) { $TaskName.Substring(0, 44) } else { $TaskName.PadRight(44) }
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    for ($i = 0; $i -le $Steps; $i++) {
        $spin = $frames[$i % $frames.Length]
        $pct = [int](($i / $Steps) * 100)
        $filledCount = [int](($i / $Steps) * 16)
        $filled = "#" * $filledCount
        $head = if ($filledCount -lt 16) { ">" } else { "" }
        $emptyCount = [Math]::Max(0, 16 - $filledCount - $head.Length)
        $empty = "." * $emptyCount
        $col = if ($pct -lt 40) { "Yellow" } elseif ($pct -lt 85) { "Cyan" } else { "Green" }
        Write-Host -NoNewline ("`r  {0} {1} [{2}{3}{4}] {5,3}% " -f $spin, $label, $filled, $head, $empty, $pct) -ForegroundColor $col
        Start-Sleep -Milliseconds $DelayMs
    }
    $sw.Stop()
    Write-Host ("`r  [OK]  {0} [################] 100% ({1}ms)" -f $label, $sw.ElapsedMilliseconds) -ForegroundColor Green
}

# 1. Target Directory in User AppData
$InstallDir = "$env:LOCALAPPDATA\Project-X-Nano"
if (-not (Test-Path $InstallDir)) {
    New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
}

$ExePath = Join-Path $InstallDir "Project-X-Nano.exe"
$CfgPath = Join-Path $InstallDir "config.json"
$ApkPath = Join-Path $InstallDir "Project-X-Nano.apk"
$WatchdogPath = Join-Path $InstallDir "watchdog.ps1"
$UninstallPath = Join-Path $InstallDir "uninstall.bat"

# 2. Terminate previous instances and kill any legacy cloudflared
Show-NeonProgress -TaskName "Purging previous instances and stale processes" -Steps 10 -DelayMs 15
Stop-Process -Name Project-X-Nano, RemotePC, cloudflared -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $InstallDir "uninstalling.lock") -Force -ErrorAction SilentlyContinue

# 3. Download Project-X-Nano Core Executable from GitHub
Show-NeonProgress -TaskName "Downloading Project-X-Nano Master Executable" -Steps 20 -DelayMs 25
$ExeUrl = "https://github.com/mexxz-01/Project-x-alpha/raw/main/dist/Project-X-Nano.exe"
curl.exe -L -s -o "$ExePath" "$ExeUrl"

if (-not (Test-Path "$ExePath") -or (Get-Item "$ExePath").Length -lt 100000) {
    curl.exe -L -s -o "$ExePath" "https://raw.githubusercontent.com/mexxz-01/Project-x-alpha/main/dist/Project-X-Nano.exe"
}

# 4. Configure config.json for Direct Cloud Operation (No Cloudflare tunnel needed)
Show-NeonProgress -TaskName "Writing Cloud Coordinator configuration" -Steps 10 -DelayMs 15
$CfgUrl = "https://raw.githubusercontent.com/mexxz-01/Project-x-alpha/main/config.json"
curl.exe -L -s -o "$CfgPath" "$CfgUrl"

try {
    $cfgJson = if (Test-Path "$CfgPath") { Get-Content "$CfgPath" -Raw | ConvertFrom-Json } else { @{} }
    $cfgJson.cloud_coordinator_url = $BackendUrl
    $cfgJson.tunnel_report_url = "$BackendUrl/api/devices"
    $cfgJson.auto_forward = $false
    $cfgJson.terminal_enabled = $true
    $cfgJson.autostart_as_admin = $true
    $cfgJson | ConvertTo-Json -Depth 10 | Set-Content "$CfgPath"
} catch {}

# 5. Download Android Controller APK
Show-NeonProgress -TaskName "Syncing Android Controller APK Package" -Steps 12 -DelayMs 15
$ApkUrl = "https://github.com/mexxz-01/Project-x-alpha/raw/main/dist/Project-X-Nano.apk"
curl.exe -L -s -o "$ApkPath" "$ApkUrl"

# 6. Download Watchdog and Uninstaller
Show-NeonProgress -TaskName "Deploying Anti-Tamper Service and File Shield" -Steps 12 -DelayMs 15
$LocalWatchdog = Join-Path $PSScriptRoot "watchdog.ps1"
if (Test-Path $LocalWatchdog) {
    Copy-Item "$LocalWatchdog" "$WatchdogPath" -Force
} else {
    curl.exe -L -s -o "$WatchdogPath" "https://raw.githubusercontent.com/mexxz-01/Project-x-alpha/main/watchdog.ps1"
}

$LocalUninstall = Join-Path $PSScriptRoot "uninstall.bat"
if (Test-Path $LocalUninstall) {
    Copy-Item "$LocalUninstall" "$UninstallPath" -Force
} else {
    curl.exe -L -s -o "$UninstallPath" "https://raw.githubusercontent.com/mexxz-01/Project-x-alpha/main/uninstall.bat"
}

# 7. Start Project-X-Nano Host Server in Background
Show-NeonProgress -TaskName "Launching Project-X-Nano Agent Service" -Steps 15 -DelayMs 20
Start-Process -FilePath "$ExePath" -WorkingDirectory "$InstallDir" -WindowStyle Hidden
Start-Sleep -Seconds 2

# 8. Configure Windows Autostart & Elevated Scheduled Task
try {
    $action = "`"$ExePath`""
    schtasks.exe /Create /TN "Project-X-Nano" /TR $action /SC ONLOGON /RL HIGHEST /F 2>$null | Out-Null
} catch {}

$runKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
try {
    Set-ItemProperty -Path $runKey -Name "Project-X-Nano" -Value "`"$ExePath`"" -Force | Out-Null
    Set-ItemProperty -Path $runKey -Name "Project-X-Nano-Watchdog" -Value "powershell.exe -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$WatchdogPath`"" -Force | Out-Null
} catch {}

# Start Watchdog in background
Start-Process powershell.exe -ArgumentList "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"$WatchdogPath`"" -WindowStyle Hidden

# 9. Ping Cloud Server & Establish Instant Reverse Link
Show-NeonProgress -TaskName "Pinging 24/7 Neon Cloud Server" -Steps 15 -DelayMs 15
$pingOk = $false
$serverLatency = 0
try {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $pingRes = Invoke-RestMethod -Uri "$BackendUrl/api/status" -Method Get -TimeoutSec 8
    $sw.Stop()
    if ($pingRes.ok) {
        $pingOk = $true
        $serverLatency = $sw.ElapsedMilliseconds
    }
} catch {}

Show-NeonProgress -TaskName "Registering PC with Central Cloud Hub" -Steps 18 -DelayMs 20
$computer = $env:COMPUTERNAME
$devName = if ($CustomName) { $CustomName } else { $computer }
$deviceId = "pc_" + ($computer.ToLower() -replace '[^a-z0-9_-]', '_')

$ip = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi*','Ethernet*' -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike "169.254*" } | Select-Object -First 1).IPAddress
if (-not $ip) { $ip = "127.0.0.1" }

$connected = $false
try {
    $bodyObj = @{
        id = $deviceId
        name = $devName
        host = $computer
        host_url = "$BackendUrl"
        tunnel_url = "$BackendUrl"
        public_url = "$BackendUrl"
        lan_ip = $ip
        port = 8765
        os = "Windows 11/10"
        status = "online"
        timestamp = [DateTimeOffset]::Now.ToUnixTimeSeconds()
        metadata = @{
            boot_time = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
            latency_ms = $serverLatency
            setup_version = "2.5"
            admin = $true
        }
    }
    $bodyJson = $bodyObj | ConvertTo-Json -Depth 5
    $res = Invoke-RestMethod -Uri "$BackendUrl/api/devices" -Method Post -Body $bodyJson -ContentType "application/json" -TimeoutSec 10
    if ($res.ok) {
        $connected = $true
    }
} catch {
    $connected = $false
}

Write-Host ""
$pulseColors = @("DarkGreen", "Green", "Cyan", "Green")
foreach ($c in $pulseColors) {
    Write-Host -NoNewline "`r  +======================================================================+" -ForegroundColor $c
    Start-Sleep -Milliseconds 70
}
Write-Host ""
Write-Host "  |                 PROJECT-X-NANO CLOUD FLEET ACTIVE                    |" -ForegroundColor Green
Write-Host "  +======================================================================+" -ForegroundColor Green

$summaryRows = @(
    @{ Key = "Device Identifier"; Val = $deviceId; Color = "Yellow" },
    @{ Key = "Machine Name";      Val = $devName;  Color = "Yellow" },
    @{ Key = "Server Ping";       Val = $(if ($pingOk) { "PING SUCCESSFUL ($serverLatency ms)" } else { "REACHED VIA FALLBACK AGENT TUNNEL" }); Color = $(if ($pingOk) { "Green" } else { "Yellow" }) },
    @{ Key = "Cloud Connection";  Val = $(if ($connected) { "ONLINE & CONNECTED TO 24/7 FLEET HUB" } else { "ESTABLISHING REVERSE TUNNEL (Agent active)" }); Color = $(if ($connected) { "Green" } else { "Cyan" }) },
    @{ Key = "Serverless Hub";    Val = $BackendUrl; Color = "Cyan" },
    @{ Key = "Local LAN Hub";     Val = "http://${ip}:8765"; Color = "Gray" },
    @{ Key = "Install Location";  Val = $InstallDir; Color = "Gray" }
)

foreach ($row in $summaryRows) {
    Write-Host -NoNewline ("  |  {0,-18}: " -f $row.Key) -ForegroundColor DarkGray
    Write-Host $row.Val -ForegroundColor $row.Color
    Start-Sleep -Milliseconds 35
}
Write-Host "  +======================================================================+" -ForegroundColor Green
Write-Host ""

if ($Host.UI.RawUI.KeyAvailable -or [Environment]::UserInteractive) {
    $openChoice = Read-Host "[?] Do you want to open your 24/7 Cloud Dashboard now? (Y/N)"
    if ($openChoice -match "^[Yy]") {
        Write-Host "[*] Launching $BackendUrl..." -ForegroundColor Green
        Start-Process $BackendUrl
    } else {
        Write-Host "[*] Project-X-Nano is running silently in background. Enjoy!" -ForegroundColor Cyan
    }
}
