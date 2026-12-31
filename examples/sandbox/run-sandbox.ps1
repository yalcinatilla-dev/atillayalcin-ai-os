<#
.SYNOPSIS
  ATILLAYALCIN_AI_OS v501.0.0 — Zero-Trust Docker Sandbox Launcher (Windows PowerShell)
.DESCRIPTION
  Runs autonomous agent tool/code commands inside a hardened, non-root Docker container:
    - Default: --network none (strict air-gap; zero outbound exfiltration)
    - Optional: -AllowOllama adds host.docker.internal gateway ONLY for local Ollama inference
    - Enforces --read-only rootfs, --cap-drop=ALL, no-new-privileges, memory/CPU/PID caps
#>
param(
  [string]$Workspace = (Get-Location).Path,
  [string]$Image = "aios-sandbox:v501",
  [switch]$Build,
  [switch]$AllowOllama,
  [string]$Memory = "4g",
  [string]$Cpus = "4",
  [int]$PidsLimit = 256,
  [string[]]$Command = @()
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$AbsWorkspace = (Resolve-Path $Workspace).Path

if ($Build -or -not (docker images -q $Image)) {
  Write-Host "[SANDBOX] Building hardened image $Image ..."
  docker build -f (Join-Path $ScriptDir "Dockerfile.sandbox") -t $Image $ScriptDir
}

$dockerArgs = @(
  "run", "--rm", "-it",
  "--user", "10001:10001",
  "--read-only",
  "--cap-drop=ALL",
  "--security-opt=no-new-privileges:true",
  "--pids-limit", "$PidsLimit",
  "--memory", $Memory,
  "--cpus", $Cpus,
  "--tmpfs", "/tmp:rw,noexec,nosuid,size=512m",
  "-v", "${AbsWorkspace}:/workspace:rw",
  "-w", "/workspace"
)

if ($AllowOllama) {
  $dockerArgs += @("--network", "bridge", "--add-host=host.docker.internal:host-gateway", "-e", "OLLAMA_HOST=http://host.docker.internal:11434")
  Write-Host "[SANDBOX] Mode: LOCAL-OLLAMA-BRIDGE (workspace=$AbsWorkspace)"
} else {
  $dockerArgs += @("--network", "none")
  Write-Host "[SANDBOX] Mode: AIR-GAPPED (--network none, workspace=$AbsWorkspace)"
}

$dockerArgs += $Image
if ($Command.Count -gt 0) {
  $dockerArgs += $Command
}

& docker @dockerArgs
