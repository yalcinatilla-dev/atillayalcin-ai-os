# Security Policy

## Local-First & Zero-Exfiltration Design

**ATILLAYALCIN_AI_OS v321.0.0** is designed to run with local LLMs (such as **Ollama**) via OpenCode 2.x so sensitive enterprise specifications, BoMs, contracts, and architectural logs never leave your workstation or private network.

- The `critic` agent operates in **read-only mode** (`edit: deny`, `shell: ask`) to enforce independent Anti-Confirmation review without modifying files.
- High-impact state transitions require explicit **SHA-256 checkpoint approval gates** via `skills/aios-memory-adr/run_state.py`.
- The installer (`bin/cli.mjs`, `install.ps1`, `install.sh`) **never overwrites** your `opencode.json` credentials or provider keys.

## Reporting a Vulnerability

If you discover a security issue in any script, agent permission rule, or workflow, please report it privately to **contact@atillayalcin.ai** instead of opening a public issue.
