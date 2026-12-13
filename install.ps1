param(
    [switch]$Copy,
    [switch]$Check,
    [switch]$Uninstall,
    [string]$ConfigDir = $(if ($env:OPENCODE_CONFIG_DIR) { $env:OPENCODE_CONFIG_DIR } else { Join-Path $env:USERPROFILE ".config\opencode" })
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ManifestPath = Join-Path $ConfigDir ".atillayalcin-ai-os-manifest.json"
$Mode = if ($Copy) { "copy" } else { "symlink" }

function Check-OpenCode {
    $cmd = Get-Command opencode -ErrorAction SilentlyContinue
    if (-not $cmd) {
        Write-Host "[WARN] 'opencode' not found on PATH. Install OpenCode 2.x before starting a session."
        return
    }
    $ver = (& opencode --version 2>$null) -join " "
    if ($ver -match "(^|[^0-9])1\.") {
        throw "OpenCode 1.x detected ($ver). ATILLAYALCIN_AI_OS v321.0.0 requires OpenCode 2.x."
    }
    Write-Host "[OK] OpenCode detected: $ver"
}

if ($Uninstall) {
    if (-not (Test-Path $ManifestPath)) {
        Write-Host "[INFO] No manifest found at $ManifestPath. Nothing removed."
        exit 0
    }
    $data = Get-Content $ManifestPath -Raw | ConvertFrom-Json
    foreach ($p in $data.installed) {
        if (Test-Path $p) {
            Remove-Item -LiteralPath $p -Recurse -Force
        }
    }
    Remove-Item -LiteralPath $ManifestPath -Force
    Write-Host "[OK] Uninstalled $($data.installed.Count) managed items."
    exit 0
}

if ($Check) {
    Check-OpenCode
    if (-not (Test-Path $ManifestPath)) {
        throw "Manifest not found at $ManifestPath"
    }
    $data = Get-Content $ManifestPath -Raw | ConvertFrom-Json
    $missing = @($data.installed | Where-Object { -not (Test-Path $_) })
    if ($missing.Count -gt 0) {
        throw "Missing installed paths: $($missing -join ', ')"
    }
    Write-Host "[OK] Verified $($data.installed.Count) managed items ($($data.mode))."
    exit 0
}

Check-OpenCode
New-Item -ItemType Directory -Force -Path (Join-Path $ConfigDir "agents"), (Join-Path $ConfigDir "commands"), (Join-Path $ConfigDir "skills"), (Join-Path $ConfigDir "team") | Out-Null

function Install-ItemPath {
    param([string]$Src, [string]$Dst)
    if (Test-Path $Dst) {
        Remove-Item -LiteralPath $Dst -Recurse -Force
    }
    if ($Mode -eq "symlink") {
        New-Item -ItemType SymbolicLink -Path $Dst -Target $Src | Out-Null
    } else {
        Copy-Item -LiteralPath $Src -Destination $Dst -Recurse -Force
    }
}

$Installed = @()

Get-ChildItem (Join-Path $ScriptDir "agents\*.md") | ForEach-Object {
    $dst = Join-Path $ConfigDir ("agents\" + $_.Name)
    Install-ItemPath $_.FullName $dst
    $Installed += $dst
}

Get-ChildItem (Join-Path $ScriptDir "commands\*.md") | ForEach-Object {
    $dst = Join-Path $ConfigDir ("commands\" + $_.Name)
    Install-ItemPath $_.FullName $dst
    $Installed += $dst
}

Get-ChildItem (Join-Path $ScriptDir "skills\aios-*") -Directory | ForEach-Object {
    $dst = Join-Path $ConfigDir ("skills\" + $_.Name)
    Install-ItemPath $_.FullName $dst
    $Installed += $dst
}

$teamDst = Join-Path $ConfigDir "team.yaml"
Install-ItemPath (Join-Path $ScriptDir "team.yaml") $teamDst
$Installed += $teamDst

$constDst = Join-Path $ConfigDir "team\AGENTS.md"
Install-ItemPath (Join-Path $ScriptDir "team\AGENTS.md") $constDst
$Installed += $constDst

$manifestObj = @{
    package = "ATILLAYALCIN_AI_OS"
    version = "321.0.0"
    mode = $Mode
    installed = $Installed
}
$manifestObj | ConvertTo-Json -Depth 4 | Set-Content -Path $ManifestPath -Encoding UTF8

Write-Host "[OK] ATILLAYALCIN_AI_OS v321.0.0 installed ($Mode) into $ConfigDir ($($Installed.Count) items)."
Write-Host ""
Write-Host "Recommended snippet for $ConfigDir\opencode.json (not modified automatically):"
Write-Host '  { "default_agent": "orchestrator" }'
