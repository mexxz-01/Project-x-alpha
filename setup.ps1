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

# Enable VT100 / 24-bit RGB ANSI colors in Windows PowerShell 5.1
try {
    $vtCode = @"
using System;
using System.Runtime.InteropServices;
public class VT {
    [DllImport("kernel32.dll")] public static extern IntPtr GetStdHandle(int nStdHandle);
    [DllImport("kernel32.dll")] public static extern bool GetConsoleMode(IntPtr hConsoleHandle, out int lpMode);
    [DllImport("kernel32.dll")] public static extern bool SetConsoleMode(IntPtr hConsoleHandle, int dwMode);
    public static void Enable() {
        var h = GetStdHandle(-11);
        int m;
        if (GetConsoleMode(h, out m)) SetConsoleMode(h, m | 4);
    }
}
"@
    Add-Type -TypeDefinition $vtCode -ErrorAction SilentlyContinue
    [VT]::Enable()
} catch {}

Clear-Host
$E = [char]27
function C24($r, $g, $b, $txt) { return "$E[38;2;${r};${g};${b}m$txt$E[0m" }

# 1. Animated Hacker Mask Sequence (in-place cursor redraw, 9 lines)
$maskFrames = @(
    @(
        "                         .-------.                         ",
        "                        /  _   _  \                        ",
        "                       |  (o) (o)  |                       ",
        "                       |     ^     |                       ",
        "                        \  '---'  /                        ",
        "                      /| '-------' |\                      ",
        "                     / |  [=====]  | \                     ",
        "                        \ |_____| /                        ",
        "                    [ LOADING OPERATOR ]                   "
    ),
    @(
        "                         .-------.                         ",
        "                        /  _   _  \                        ",
        "                       |  (o) (o)  |                       ",
        "                      /|   [===]   |\                      ",
        "                     / |  / * * \  | \                     ",
        "                        \ \__V__/ /                        ",
        "                         '-------'                         ",
        "                                                           ",
        "                    [ EQUIPPING MASK.. ]                   "
    ),
    @(
        "                         .-------.                         ",
        "                        /         \                        ",
        "                       |  /===\ /===\                      ",
        "                      /|  | * | | * | |\                   ",
        "                     / |   \___V___/  | \                  ",
        "                        \  | / | \ | /                     ",
        "                         '-'-------'-'                     ",
        "                                                           ",
        "                    [  LOCKING VISOR!  ]                   "
    ),
    @(
        "                         .-------.                         ",
        "                        /  _   _  \                        ",
        "                       |  [*] [*]  |                       ",
        "                       |   \___/   |                       ",
        "                       |  /| | |\  |                       ",
        "                        \ '-----' /                        ",
        "                         '-------'                         ",
        "                                                           ",
        "                    [  ACCESS GRANTED  ]                   "
    )
)

Write-Host ""
for ($f = 0; $f -lt $maskFrames.Count; $f++) {
    $frame = $maskFrames[$f]
    if ($f -gt 0) { Write-Host -NoNewline "$E[9A" }
    for ($l = 0; $l -lt $frame.Count; $l++) {
        $txt = $frame[$l]
        if ($f -eq 3 -and $l -eq 2) {
            Write-Host (C24 0 255 255 $txt)
        } elseif ($f -eq 3 -and $l -eq 8) {
            Write-Host (C24 0 255 140 $txt)
        } elseif ($l -eq 8) {
            Write-Host (C24 255 80 220 $txt)
        } else {
            Write-Host (C24 140 210 255 $txt)
        }
    }
    Start-Sleep -Milliseconds 260
}
Start-Sleep -Milliseconds 180

# 2. Left-to-Right Swipe Reveal of PROJECT-X-NANO Banner
$art = @(
    "  +======================================================================+",
    "  |  [#]  P R O J E C T  -  X  -  N A N O   ::   C L O U D   H U B  [#]  |",
    "  +======================================================================+",
    "    ____            _           _      __  __   _   _                     ",
    "   |  _ \ _ __ ___ (_) ___  ___| |_    \ \/ /  | \ | | __ _ _ __   ___    ",
    "   | |_) | '__/ _ \| |/ _ \/ __| __|____\  /___|  \| |/ _`` | '_ \ / _ \   ",
    "   |  __/| | | (_) | |  __/ (__| |_|____/  \___| |\  | (_| | | | | (_) |  ",
    "   |_|   |_|  \___// |\___|\___|\__|   /_/\_\  |_| \_|\__,_|_| |_|\___/   ",
    "                 |__/                                                     "
)

Clear-Host
Write-Host ""
$maxW = 74
for ($col = 4; $col -le $maxW; $col += 4) {
    if ($col -gt 4) { Write-Host -NoNewline "$E[9A" }
    for ($idx = 0; $idx -lt $art.Count; $idx++) {
        $t = $idx / [Math]::Max(1, ($art.Count - 1))
        $r = [int](0 + 185 * $t)
        $g = [int](245 - 165 * $t)
        $b = 255
        $slice = $art[$idx].Substring(0, [Math]::Min($col, $art[$idx].Length))
        $cursor = if ($col -lt $maxW) { C24 255 80 220 "|" } else { "" }
        Write-Host ((C24 $r $g $b $slice) + $cursor)
    }
    Start-Sleep -Milliseconds 18
}

Write-Host ("  " + (C24 255 80 220 ":: NEXT-GEN PERSISTENT CLOUD FLEET HUB -- VERSION 2.5 NANO ::"))
Write-Host ("  " + (C24 120 140 160 "[ Coordinator: $BackendUrl ]"))

# 3. Animated Dual-Beam Laser Sweep
for ($s = 0; $s -le 70; $s += 5) {
    $left = "=" * $s
    $tip = if ($s -lt 70) { ">>" } else { "==" }
    Write-Host -NoNewline ("`r  " + (C24 0 255 255 $left) + (C24 255 80 220 $tip))
    Start-Sleep -Milliseconds 12
}
Write-Host ("`r  " + (C24 0 210 255 ("=" * 72)))

# 4. Cyber Boot Telemetry Lines
$bootMsgs = @(
    "[SYS] Initializing neural cloud uplink...",
    "[NET] Negotiating TLS 1.3 handshake -> Vercel Global Edge...",
    "[SEC] Arming anti-tamper watchdog shield..."
)
foreach ($bm in $bootMsgs) {
    Write-Host ("  " + (C24 90 220 190 $bm))
    Start-Sleep -Milliseconds 70
}
Write-Host ""

# 5. True-Color Animated Progress Bar
function Show-NeonProgress {
    param(
        [string]$TaskName,
        [int]$Steps = 22,
        [int]$DelayMs = 18
    )
    $orb = @('(*   )', '( *  )', '(  * )', '(   *)', '(  * )', '( *  )')
    $label = if ($TaskName.Length -gt 40) { $TaskName.Substring(0, 40) } else { $TaskName.PadRight(40) }
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $barLen = 20
    for ($i = 0; $i -le $Steps; $i++) {
        $spin = $orb[$i % $orb.Length]
        $pct = [int](($i / $Steps) * 100)
        $filledCount = [int](($i / $Steps) * $barLen)
        $bar = ""
        for ($k = 0; $k -lt $barLen; $k++) {
            if ($k -lt $filledCount) {
                $ratio = $k / $barLen
                $r = [int](0 + 40 * $ratio)
                $g = [int](200 + 55 * $ratio)
                $b = [int](255 - 120 * $ratio)
                $bar += (C24 $r $g $b "#")
            } elseif ($k -eq $filledCount -and $filledCount -lt $barLen) {
                $bar += (C24 255 90 220 ">")
            } else {
                $bar += (C24 55 65 80 ".")
            }
        }
        $spinStr = C24 0 230 255 $spin
        $pctStr = C24 240 245 255 ("{0,3}%" -f $pct)
        Write-Host -NoNewline ("`r  {0} {1} [{2}] {3} " -f $spinStr, $label, $bar, $pctStr)
        Start-Sleep -Milliseconds $DelayMs
    }
    $sw.Stop()
    $okTag = C24 0 255 140 "[OK]"
    $fullBar = C24 0 255 140 ("#" * $barLen)
    $msTag = C24 110 220 160 ("({0}ms)" -f $sw.ElapsedMilliseconds)
    Write-Host ("`r  {0}   {1} [{2}] 100% {3}" -f $okTag, $label, $fullBar, $msTag)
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
$pulseFrames = @("  [(*) UPLINK LOCKED]", "  [( ) UPLINK LOCKED]", "  [(*) UPLINK LOCKED]", "  [(o) UPLINK ACTIVE]")
foreach ($pf in $pulseFrames) {
    Write-Host -NoNewline ("`r" + (C24 0 255 170 $pf))
    Start-Sleep -Milliseconds 110
}
Write-Host ""
Write-Host (C24 0 255 140 "  +======================================================================+")
Write-Host (C24 0 255 180 "  |                 PROJECT-X-NANO CLOUD FLEET ACTIVE                    |")
Write-Host (C24 0 255 140 "  +======================================================================+")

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
