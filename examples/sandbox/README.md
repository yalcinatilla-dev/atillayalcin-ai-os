# ATILLAYALCIN_AI_OS Zero-Trust Docker Sandbox (`v501.0.0`)

Mitigates **OWASP Agentic ASI05 (Unexpected Code Execution)** and MCP shell-injection CVEs by isolating autonomous tool execution away from the host OS.

## Security Controls Enforced by Default
- `--network none` (zero outbound network / exfiltration path by default)
- `--read-only` container root filesystem + `noexec,nosuid` `/tmp`
- `--cap-drop=ALL` + `--security-opt=no-new-privileges:true`
- Non-root UID `10001:10001` (`aios`) with single explicit `/workspace` mount
- Resource caps: `--memory 4g`, `--cpus 4`, `--pids-limit 256`

## Quick Start

### Windows (PowerShell + Docker Desktop)
```powershell
# Strict air-gapped tool execution (--network none)
.\examples\sandbox\run-sandbox.ps1 -Build -Workspace .

# Optional: allow local Ollama inference via host.docker.internal:11434
.\examples\sandbox\run-sandbox.ps1 -AllowOllama -Workspace .
```

### Linux / macOS
```bash
chmod +x ./examples/sandbox/run-sandbox.sh
./examples/sandbox/run-sandbox.sh --build --workspace .
```
