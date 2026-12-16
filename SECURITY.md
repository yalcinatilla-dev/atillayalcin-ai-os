# Security Policy

## Local-First & Zero-Exfiltration Design

**ATILLAYALCIN_AI_OS v323.0.0** is designed to run with local LLMs (such as **Ollama**) via OpenCode 2.x so sensitive enterprise specifications, BoMs, contracts, and architectural logs never leave your workstation or private network.

- The `critic` agent operates in **read-only mode** (`edit: deny`, `shell: ask`) to enforce independent Anti-Confirmation review without modifying files.
- High-impact state transitions require explicit **SHA-256 checkpoint approval gates** via `skills/aios-memory-adr/run_state.py`.
- The installer (`bin/cli.mjs`, `install.ps1`, `install.sh`) **never overwrites** your `opencode.json` credentials or provider keys (`init-ollama` creates an automatic `.bak` backup before merging Thinking limits).

## Zero-Trust `PreToolUse` PII Guardrail Hook

Before any outbound tool call (web search, HTTP fetch, external MCP servers, email/chat bridges), you can enforce automatic PII blocking using `scripts/pii_pretool_hook.py` (backed by zero-dependency `scripts/pii_guardrail.py`):

- **Detects & Blocks (Exit Code 2):** TR IBAN, Credit Cards, checksum-verified Turkish National ID (TCKN), Email addresses, Phone numbers, and custom client/project terms via `AIOS_PII_TERMS`.
- **Local-First Bypass:** Read-only local file tools continue working smoothly on air-gapped data unless `--all-tools` is enabled.
- **Ready-to-Use Config:** Copy [`examples/opencode.pii-hook.json`](examples/opencode.pii-hook.json) into your hook configuration.
- **Self-Test:**
```bash
python3 scripts/pii_guardrail.py --self-test
python3 scripts/pii_pretool_hook.py --self-test
```

## Reporting a Vulnerability

If you discover a security issue in any script, agent permission rule, or workflow, please report it privately to **contact@atillayalcin.ai** instead of opening a public issue.
