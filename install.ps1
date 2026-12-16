param(
    [switch]$Copy,
    [switch]$Check,
    [switch]$Uninstall,
    [string]$Ref = "main",
    [string]$ConfigDir = $(if ($env:OPENCODE_CONFIG_DIR) { $env:OPENCODE_CONFIG_DIR } else { Join-Path $env:USERPROFILE ".config\opencode" })
)

$ErrorActionPreference = "Stop"
$Version = "322.0.0"
$RepoUrl = "https://github.com/yalcinatilla-dev/atillayalcin-ai-os"
$ScriptPath = $MyInvocation.MyCommand.Path
$ScriptDir = if ($ScriptPath) { Split-Path -Parent $ScriptPath } else { "" }
$IsRemoteBootstrap = (-not $ScriptDir) -or (-not (Test-Path (Join-Path $ScriptDir "agents")))
$ManifestPath = Join-Path $ConfigDir ".atillayalcin-ai-os-manifest.json"
$Mode = if ($Copy -or $IsRemoteBootstrap) { "copy" } else { "symlink" }

function Check-OpenCode {
    $cmd = Get-Command opencode -ErrorAction SilentlyContinue
    if (-not $cmd) {
        Write-Host "[WARN] 'opencode' CLI not found on PATH (normal if using OpenCode Desktop GUI)."
        return
    }
    $ver = (& opencode --version 2>$null) -join " "
    if ($ver -match "(^|[^0-9])1\.") {
        throw "OpenCode 1.x detected ($ver). ATILLAYALCIN_AI_OS v$Version requires OpenCode 2.x."
    }
    Write-Host "[OK] OpenCode detected: $ver"
}

if ($Uninstall) {
    if (-not (Test-Path $ManifestPath)) {
        Write-Host "[INFO] No manifest found at $ManifestPath. Nothing removed."
        exit 0
    }
    $data = Get-Content $ManifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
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
    $data = Get-Content $ManifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $missing = @($data.installed | Where-Object { -not (Test-Path $_) })
    if ($missing.Count -gt 0) {
        throw "Missing installed paths: $($missing -join ', ')"
    }
    Write-Host "[OK] Verified $($data.installed.Count) managed items ($($data.mode))."
    exit 0
}

$TempRoot = $null
try {
    if ($IsRemoteBootstrap) {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $TempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("aios-install-" + [Guid]::NewGuid().ToString("N"))
        New-Item -ItemType Directory -Force -Path $TempRoot | Out-Null
        $ZipPath = Join-Path $TempRoot "aios.zip"
        $ZipUrl = "$RepoUrl/archive/refs/heads/$Ref.zip"
        Write-Host "[INFO] Standalone mode (no Node.js required): downloading ATILLAYALCIN_AI_OS ($Ref)..."
        Invoke-WebRequest -Uri $ZipUrl -OutFile $ZipPath -UseBasicParsing
        Expand-Archive -Path $ZipPath -DestinationPath $TempRoot -Force
        $Extracted = Get-ChildItem -Path $TempRoot -Directory | Select-Object -First 1
        if (-not $Extracted) { throw "Failed to extract archive from $ZipUrl" }
        $ScriptDir = $Extracted.FullName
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
        version = $Version
        mode = $Mode
        installed = $Installed
    }
    $manifestObj | ConvertTo-Json -Depth 4 | Set-Content -Path $ManifestPath -Encoding UTF8

    Write-Host "[OK] ATILLAYALCIN_AI_OS v$Version installed ($Mode) into $ConfigDir ($($Installed.Count) items)."
    Write-Host ""
    Write-Host "Recommended snippet for $ConfigDir\opencode.json (not modified automatically):"
    Write-Host '  { "default_agent": "orchestrator" }'
} finally {
    if ($TempRoot -and (Test-Path $TempRoot)) {
        Remove-Item -LiteralPath $TempRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
