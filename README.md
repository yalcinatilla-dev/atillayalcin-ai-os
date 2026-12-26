# ATILLAYALCIN_AI_OS v400.0.0 — Autonomous & Verifiable Deterministic Runtime

![OpenCode](https://img.shields.io/badge/OpenCode-2.x%20Native-blue)
![Antigravity](https://img.shields.io/badge/Antigravity-39%20Managed%20Items-0ea5e9)
![Agents](https://img.shields.io/badge/Agents-10%20Live%20Specialists-brightgreen)
![Slash Commands](https://img.shields.io/badge/Slash%20Commands-28%20Core-blueviolet)
![Dependencies](https://img.shields.io/badge/Runtime%20Deps-0-success)
![License](https://img.shields.io/badge/License-MIT-blue)

> **88 Cognitive Circuits (S1–S88) → 8 Operational Domains (DOM-A…DOM-H) → 10 Live Agents + Code-Enforced Deterministic Runtime (OpenCode 2.x & Google Antigravity).**

**ATILLAYALCIN_AI_OS v400.0.0** turns **OpenCode 2.x** and **Google Antigravity** into a disciplined, local-first multi-agent engineering, procurement, strategy, and governance system. Instead of relying on prompt-only rules that LLMs can drift away from, v400.0.0 enforces trust scores, privacy tiers, and decision memory in executable Node.js ESM and Python stdlib code — with **zero runtime npm dependencies**.

---

## Architecture

```text
                        ┌────────────────────────────────────┐
                        │      orchestrator (Default)        │
                        │ 2-Stage Hierarchical Router (S99)  │
                        └─────────────────┬──────────────────┘
                                          │
          ┌───────────────────────────────┼───────────────────────────────┐
          ▼                               ▼                               ▼
┌───────────────────┐          ┌─────────────────────┐         ┌──────────────────────┐
│ 8 Domain Agents   │          │   critic (Read-Only) │         │   Memory & State     │
│ DOM-A..DOM-H      │◀────────▶│ Anti-Confirmation    │         │ /adr-log +           │
│ (88 Circuits)     │          │ Red-Team & Audit     │         │ /memory-compact +    │
│                   │          │ (edit: deny)         │         │ SHA-256 Checkpoints  │
└───────────────────┘          └─────────────────────┘         └──────────────────────┘
```

### The 10 Live Agents

| Agent | Role | Domain Coverage | Key Commands |
| :--- | :--- | :--- | :--- |
| `orchestrator` | Sovereign 2-stage router & delegator | S99/S100 | `/adr-log`, `/memory-compact` |
| `critic` | Read-only Anti-Confirmation & red-team auditor | Zero-Trust Gate | `/devil`, `/red-team`, `/audit` |
| `dom-a-analyst` | Deep research, first-principles & logic verification | `DOM-A` | `/devil`, `/tradeoff` |
| `dom-b-strategist` | Enterprise BoM, TCO/ROI & lock-in disruption | `DOM-B` | `/bom`, `/tco`, `/audit` |
| `dom-c-ops` | Operations, PRD, risk & delivery governance | `DOM-C` | `/prd`, `/risk`, `/adr-log` |
| `dom-d-sales-rfp` | Enterprise RFQ/RFP shredding, MEDDPICC & BATNA | `DOM-D` | `/rfp-shred`, `/meddpicc`, `/batna-matrix` |
| `dom-e-infra-sec` | Infrastructure architecture, threat modeling & Zero-Trust | `DOM-E` | `/arch-review`, `/threat-model`, `/zero-trust` |
| `dom-f-ai-eng` | Prompt evaluation, RAG auditing & agent engineering | `DOM-F` | `/prompt-eval`, `/rag-audit` |
| `dom-g-exec-fin` | C-Level board narratives, GTM & executive decks | `DOM-G` | `/board-deck`, `/exec-deck`, `/gtm-play` |
| `dom-h-clarity` | Executive clarity, synthesis & anti-jargon distillation | `DOM-H` | `/memory-compact` |

---
## Quick Install

```bash
# Install for OpenCode 2.x
npx atillayalcin-ai-os install

# Install for Google Antigravity
npx atillayalcin-ai-os install-antigravity
npx atillayalcin-ai-os check-antigravity

# Test deterministic runtime
npx atillayalcin-ai-os trust status
npx atillayalcin-ai-os route --domain DOM-D --text "KVKK ihale analizi"
npx atillayalcin-ai-os graph status
npx atillayalcin-ai-os kb status

---
## Quick Start

### Option 1 — Node.js CLI (Recommended — Windows, macOS & Linux)

```bash
git clone https://github.com/yalcinatilla-dev/atillayalcin-ai-os.git
cd atillayalcin-ai-os
node bin/cli.mjs install
```

*On Windows, the CLI automatically installs in `--copy` mode so OpenCode Desktop 2.x loads all 10 agents cleanly without symlink permission issues.*

### Option 2 — PowerShell (Windows 11)

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Copy
```

### Option 3 — Bash (macOS / Linux)

```bash
chmod +x install.sh && ./install.sh
```

### Configure `opencode.json` (Local Ollama Example)

Copy `examples/opencode.ollama.json` to `~/.config/opencode/opencode.json` (or `%USERPROFILE%\.config\opencode\opencode.json` on Windows) and ensure `"default_agent": "orchestrator"` is set:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "default_agent": "orchestrator",
  "provider": {
    "ollama": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "Ollama Local",
      "options": {
        "baseURL": "http://127.0.0.1:11434/v1",
        "apiKey": "ollama"
      },
      "models": {
        "atillayalcin-os": { "name": "atillayalcin-os" }
      }
    }
  },
  "model": "ollama/atillayalcin-os"
}
```

Restart OpenCode Desktop/CLI and verify with:

```bash
node bin/cli.mjs doctor
```

---

### Zero-Exfiltration CLI Shredder & KVKK Masking (v325.0.0)

```bash
# Shred a tender/contract locally with reversible KVKK masking (0 cloud bytes)
npx atillayalcin-ai-os shred teklif.pdf --mask

# Optional: run local Ollama + Cross-Model Critic on masked text only
npx atillayalcin-ai-os shred teklif.pdf --mask --ollama --model qwen3.5:9b --critic gemma4:12b

# Standalone reversible KVKK mask / unmask
npx atillayalcin-ai-os mask sozlesme.txt --custom "Proje Atlas"
npx atillayalcin-ai-os unmask ai-cevabi.txt --map sozlesme.txt.kvkk-map.json
```

## Core Slash Commands (22 Included)

- **Strategy & Procurement:** `/bom`, `/tco`, `/rfp-shred`, `/meddpicc`, `/batna-matrix`, `/tradeoff`
- **Architecture & Security:** `/arch-review`, `/threat-model`, `/zero-trust`, `/audit`, `/red-team`
- **AI Engineering & Product:** `/prompt-eval`, `/rag-audit`, `/prd`, `/risk`, `/devil`
- **Executive & Memory:** `/board-deck`, `/exec-deck`, `/gtm-play`, `/adr-log`, `/memory-compact`

Append `--full`, `--compact`, or `--raw` to any command to control output density.

---

## Verification & CI

Every commit is validated by GitHub Actions (`.github/workflows/ci.yml`):

```bash
python3 scripts/verify_package.py
node --check bin/cli.mjs
```

---

## Author & Links

- **Website:** [atillayalcin.ai](https://www.atillayalcin.ai)
- **GitHub:** [@yalcinatilla-dev](https://github.com/yalcinatilla-dev)
- **Product Hunt:** [@yalcinatilla_dev](https://www.producthunt.com/@yalcinatilla_dev)
- **License:** [MIT](LICENSE)

## What's New in v400.0.0 (4 Deterministic Runtime Pillars)

1. **Dynamic Context Graph (`aios graph`):** Links `ADR -> Command -> Model Score -> Outcome` and local Knowledge Pool chats in `.team/context_graph.json` (Ollama `nomic-embed-text` + zero-dep Turkish-aware cosine fallback).
2. **Deterministic Trust & Decay Engine (`aios trust`):** Enforces `>=90` (1% spot-check), `70–89` (5% audit), `<70` (mandatory Cross-Model Critic), and automatic 30-day `-2` calendar decay in `.team/aios_telemetry.json`.
3. **Dynamic Model & TCO Router (`aios route`):** Automatic **Tier-0** (Zero-Exfiltration local Ollama on PII/KVKK/tender inputs), **Tier-1** (fast local `$0/1M`), and **Tier-2** (Gemini Pro + local `gemma4:12b` Critic with mandatory `--mask`).
4. **Google Antigravity Native Bridge & Local Knowledge Pool (`aios install-antigravity`, `aios kb`):** Installs 39 namespaced `aios-*` items into `~/.gemini/config` and runs 16-parallel local search across your Markdown chat archive with `--mask`.

