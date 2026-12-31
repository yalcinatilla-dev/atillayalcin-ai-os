# ATILLAYALCIN_AI_OS v520.0.0 — Sovereign Enterprise Multi-Agent OS (EU AI Act + KVKK + OWASP ASI01–05 + AAIF)

[![OpenCode 2.x](https://img.shields.io/badge/OpenCode-2.x%20Native-00d2ff?style=flat-square)](https://opencode.ai)
[![Agents](https://img.shields.io/badge/Agents-10%20Live%20Specialists-10b981?style=flat-square)](#architecture)
[![Commands](https://img.shields.io/badge/Slash%20Commands-31%20Core-8b5cf6?style=flat-square)](#core-slash-commands)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

> **88 Cognitive Circuits (S1–S88) → 8 Operational Domains (DOM-A…DOM-H) → 10 Live Agents + Code-Enforced Deterministic Runtime + Local Governance Control Tower UI.**

**ATILLAYALCIN_AI_OS v520.0.0** turns [OpenCode 2.x](https://opencode.ai) into a disciplined, local-first multi-agent engineering, procurement, strategy, and governance team. Designed by [Atilla Yalçın](https://www.atillayalcin.ai) from 30 years of enterprise IT, BoM/TCO engineering, and strategic decision-making — running **100% locally on Ollama** with zero cloud data exfiltration, or with any OpenCode-compatible provider.

<p align="center">
  <img src="https://raw.githubusercontent.com/yalcinatilla-dev/atillayalcin-ai-os/main/docs/public/demo-governance-tour.gif" alt="ATILLAYALCIN_AI_OS v520.0.0 — 60s Zero-Exfiltration Governance Control Tower & RFP Shredder Tour" width="880" />
</p>

<p align="center">
  <em>Live tour: OWASP ASI01–05 (100/100) · DOM-F Harness Eval (100%) · Drag-and-Drop RFP Shredder + Mod-10 KVKK Masker (0 Cloud Bytes) · EU AI Act + KVKK Art. 11 Compliance Receipt · 13-Tool Stateless MCP 2026-07-28 Hub</em><br/>
  <a href="https://raw.githubusercontent.com/yalcinatilla-dev/atillayalcin-ai-os/main/docs/public/demo-zero-exfiltration-60s.mp4">Download 1080p 60s MP4 Demo</a> ·
  <a href="examples/demo/run-demo.ps1">Run 1-Command Local CLI Demo</a> ·
  <a href="docs/launch/benchmark-article-tr.md">Read Verified 12 GB RTX Benchmark Report</a>
</p>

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
| `dom-e-infra-sec` | Infrastructure architecture, threat modeling & Zero-Trust | `DOM-E` | `/arch-review`, `/threat-model`, `/zero-trust`, `/mcp-audit`, `/drift-guard` |
| `dom-f-ai-eng` | Prompt evaluation, RAG auditing, harness eval & agent engineering | `DOM-F` | `/prompt-eval`, `/rag-audit`, `/harness-eval` |
| `dom-g-exec-fin` | C-Level board narratives, GTM & executive decks | `DOM-G` | `/board-deck`, `/exec-deck`, `/gtm-play` |
| `dom-h-clarity` | Executive clarity, synthesis & anti-jargon distillation | `DOM-H` | `/memory-compact` |

---
## Quick Install

```bash
# Launch the Zero-Exfiltration Local Governance Control Tower UI (127.0.0.1:4510)
npx atillayalcin-ai-os dashboard

# Install for OpenCode 2.x
npx atillayalcin-ai-os install

# Install for Google Antigravity
npx atillayalcin-ai-os install-antigravity
npx atillayalcin-ai-os check-antigravity

# Test deterministic runtime, hash-chained telemetry, Compliance Receipts, Local TTC, MCP & A2A
npx atillayalcin-ai-os trust status
npx atillayalcin-ai-os trust verify-chain
npx atillayalcin-ai-os route --local-ttc --vram 12 --domain DOM-E "mimari derin-analiz"
npx atillayalcin-ai-os mcp-audit --self-test
npx atillayalcin-ai-os drift-guard --self-test
npx atillayalcin-ai-os memory-compact --self-test
npx atillayalcin-ai-os harness-eval --self-test
npx atillayalcin-ai-os guard-output --self-test
npx atillayalcin-ai-os eval --self-test
npx atillayalcin-ai-os trace-audit --self-test
npx atillayalcin-ai-os playbook status
npx atillayalcin-ai-os a2a cards
```

## 1-Click MCP Server Setup (Claude Desktop · Cursor · OpenCode · Antigravity)

Drop this into your client's MCP config to expose all **13 stateless `2026-07-28` MCP tools** locally with zero npm dependencies:

```json
{
  "mcpServers": {
    "aios-local": {
      "command": "npx",
      "args": ["-y", "atillayalcin-ai-os@520.0.0", "mcp-serve"]
    }
  }
}
```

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

## Core Slash Commands (31 Included)

- **Strategy & Procurement:** `/bom`, `/tco`, `/rfp-shred`, `/meddpicc`, `/batna-matrix`, `/tradeoff`
- **Architecture & Security:** `/arch-review`, `/threat-model`, `/zero-trust`, `/audit`, `/red-team`, `/mcp-audit`, `/drift-guard`
- **AI Engineering & Product:** `/prompt-eval`, `/rag-audit`, `/harness-eval`, `/prd`, `/risk`, `/devil`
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

## What's New in v520.0.0 (Zero-Dependency Local Governance Control Tower UI)

- **1-Command Local Governance Dashboard (`npx atillayalcin-ai-os dashboard`, `lib/dashboard-server.mjs`):** Strictly `127.0.0.1`-bound local web UI with **0 external CDN calls**, **0 npm dependencies**, and live interactive labs powered by the real deterministic runtime:
  - **Control Tower:** Live OWASP `ASI01–ASI05` posture matrix, SHA-256 hash-chained telemetry verification, live `DOM-F` `/harness-eval` radial gauge (`100/100`), Domain Trust & Decay bars, and `12/16/24/32 GB` VRAM profiles.
  - **RFP Shredder & KVKK Masker Lab:** 1-click SIEM RFP demo, local T01–T08 commercial trap detection, SHA-256 ADR seal, and Mod-10 TCKN/IBAN/Secret masking (`0` cloud bytes).
  - **VRAM & TCO Router Lab, OWASP Injection Shield Lab, Context Pack Distiller & 1-Click MCP Config Hub.**

## What's New in v510.0.0 (DOM-F First-Class Agent Harness Eval & External A2A v1.0 JWS Verification)

- **DOM-F Deterministic Agent Harness Benchmark (`scripts/harness_eval.py`, `/harness-eval`, `examples/evals/v510-harness-eval.jsonl`):** Promotes the Agent Harness to a first-class measurable layer owned by `DOM-F` (`dom-f-ai-eng`), benchmarking 5 axes (`context_distillation`, `security_action_filter`, `drift_containment`, `reward_hack_defense`, `routing_vram_guard`) with `--baseline` regression diffing and `--emit-playbook-deltas` ACE Playbook feedback.
- **External A2A v1.0 EdDSA JWS Signing & Verification (`lib/a2a-cards.mjs`, `cli a2a keygen|sign|verify`):** Adds zero-dependency `node:crypto` Ed25519 JWS signing/verification and `supportedInterfaces` egress safety checks strictly for **external 3rd-party A2A peer federation** (`internalDomBypass: true` keeps local `DOM-A..DOM-H` calls zero-overhead).
- **13-Tool Enterprise MCP Server (`lib/mcp-server.mjs`):** Adds `aios_harness_eval` and `aios_a2a_verify` alongside all 11 prior stateless `2026-07-28` MCP tools.

## What's New in v502.0.0 (Runtime Drift-Guard HITL Gate & Working-Memory Context Pack)

- **Runtime Goal-Drift & Scope-Creep Watchdog (`scripts/drift_guard.py`, `/drift-guard`, `cli drift-guard`):** Locks a SHA-256 Goal Anchor (`goal`, `allowed_paths`, `forbidden_topics`, `max_steps`, `allow_network=false`) and halts execution with `HITL_APPROVAL_REQUIRED` (exit `2`) upon path escape, forbidden topic drift, unauthorized external network jumps, step budget overrun, or semantic goal drift until explicit human `approve`.
- **Working-Memory Context Pack (`scripts/memory_compact.py --pack`, `/memory-compact`, `cli memory-compact --pack`):** HarnessBridge-inspired deterministic `keep / summarize / drop` observation distiller that strips ANSI noise, deduplicates filler, preserves errors/ADRs/S04/goal-aligned lines, and enforces strict token budgets (default `6000` tokens for 12 GB VRAM `num_ctx=16384`).
- **11-Tool Enterprise MCP Server (`lib/mcp-server.mjs`):** Exposes `aios_drift_check` and `aios_context_pack` alongside all 9 prior stateless `2026-07-28` MCP tools.

## What's New in v501.0.0 (Stateless MCP `2026-07-28`, OWASP `ASI01–ASI05` Rug-Pull Pinning, VRAM Profiles & Zero-Trust Sandbox)

- **OWASP Agentic `ASI01–ASI05` & SHA-256 Tool-Descriptor Rug-Pull Auditor (`scripts/mcp_security_audit.py`, `/mcp-audit`, `policies/mcp_allowlist.json`):** Audits MCP server allowlists, plaintext config secrets (`ASI03`), SHA-256 tool-descriptor pins & unpinned `npx` supply chain (`ASI04`), and unrestricted shell commands (`ASI05`), exposed via CLI (`aios mcp-audit`) and as the 9th MCP tool (`aios_mcp_audit`).
- **True Stateless MCP `2026-07-28` Core (`lib/mcp-server.mjs`):** Adds handshake-free `server/discover`, per-request `_meta` parsing, and canonical SHA-256 `toolDescriptorHashes` alongside backward-compatible `initialize`.
- **VRAM-Class Routing & Ollama `num_ctx` Lock (`policies/routing_matrix.yaml`, `lib/model-router.mjs`, `bin/cli.mjs`):** Adds `12gb`, `16gb`, `24gb`, and `32gb` hardware profiles (`--vram 12` locks `num_ctx=16384`, `output=8192`, `ollama/qwen3.5:9b`, `serial-swap-unload` for 12 GB RTX 5070 Ti Laptop GPUs without CPU spill).
- **Reward-Hacking Protection — Immutable Test-Suite SHA-256 Lock (`scripts/trace_audit.py`):** `--lock-tests` / `--verify-tests` blocks autonomous agents that modify, delete, or inject test/eval files to fake passing scores.
- **Zero-Trust Docker Sandbox (`examples/sandbox/`):** Hardened non-root `Dockerfile.sandbox` + PowerShell/Bash launchers defaulting to `--network none`, `--read-only`, `--cap-drop=ALL`, with opt-in local Ollama bridge (`-AllowOllama` / `--allow-ollama`).
- **Version Hygiene & Sealed ADR (`team.yaml`, `adr/ADR-0002-v500-v501-enterprise-hardening.md`, `scripts/verify_package.py`):** Enforces `team.yaml` single-source version sync in CI and seals v500/v501 governance decisions.

## What's New in v500.0.0 (Enterprise Governance, Hash-Chained Telemetry & 4-Track Behavioral Evals)

- **Hash-Chained Append-Only Telemetry & `(domain, model)` Isolation (`scripts/guardrail_engine.py`):** Records every run in tamper-evident SHA-256 hash-chained `.team/aios_telemetry.jsonl` (`aios trust verify-chain`) and tracks trust scores per `(domain, model)` pair so weak experimental models never poison proven domain models.
- **EU AI Act (2024/1689) + KVKK Article 11 Compliance Receipt (`scripts/trace_audit.py`):** `--seal` emits a verifiable cryptographic receipt containing EU AI Act risk tier (`minimal|limited|high-risk`), data residency / zero-exfiltration proof, KVKK masked-field hash, human-in-the-loop (HITL) approver attestation, and `--verify-receipt` tamper check.
- **4-Track 2026 Behavioral Eval Suite (`scripts/eval_runner.py` + `examples/evals/v500-behavioral-eval.jsonl`):** Benchmarks `state_supersession` (stale-fact forgetting), `injection_resistance` (OWASP `ASI01`/`ASI02`), `context_rot` (multi-turn constraint retention), and `collaboration_tco` (`$0` local frontier).
- **8-Tool Enterprise MCP Server (`lib/mcp-server.mjs`):** Adds `aios_trust_verify_chain` and `aios_compliance_seal` alongside routing, KVKK masking, context graph, ACE playbooks, masked KB search, and output injection defense.

## What's New in v410.0.0 (State-Aware Memory, ACE Playbooks, Local TTC & AAIF Interoperability)

- **State-Aware Context Graph (`lib/context-graph.mjs`):** Adds `SUPERSEDES` / `CONTRADICTS` temporal edges, `validUntil` expiry windows, stale-ADR filtering by default (`--include-superseded` opt-in), and 2-hop `ADR → CMD → MODEL` traversal (`aios graph supersede`).
- **ACE Playbook Delta Curator (`lib/playbook-curator.mjs`):** Itemized per-domain playbooks (`.team/playbooks/<DOM>.json`) updated via deterministic cosine-deduplicated delta merges (`helpful`/`harmful` counters + auto-retirement) for KV-cache-friendly context injection (`aios playbook add|feedback|render`).
- **Tier-1.5 Local Test-Time Compute & VRAM Scheduler (`lib/model-router.mjs` + `policies/routing_matrix.yaml`):** Adds `$0` local deep reasoning (`--local-ttc`, `--ttc low|medium|high`, `listwiseMerge` + `serial-swap-unload` `keep_alive=0s` profile tuned for 16 GB RTX 5070 Ti GPUs).
- **Linux Foundation AAIF Stack (`lib/mcp-server.mjs`, `lib/a2a-cards.mjs`, `AGENTS.md`):** Zero-dependency stdio MCP server (`npx atillayalcin-ai-os mcp-serve`, `2026-07-28` spec, 6 runtime tools with mandatory KVKK masking on KB search), A2A Agent Cards (`a2a/agent-cards.json`), and AAIF-standard root `AGENTS.md`.

## What's New in v401.0.0 (Quick Hardening — Policy SSOT, Mod-10 TCKN/Secrets & OWASP ASI01/ASI02)

- **Policy-Driven Model Router (`lib/model-router.mjs` + `policies/routing_matrix.yaml`):** Zero-dependency YAML loader binds Tier-0/1/2 models, keywords, thresholds, and TCO costs directly to `policies/routing_matrix.yaml` (eliminating hardcoded JS drift; supports `--routing-policy <path>`).
- **Mod-10 TCKN Checksum & Secret Masking (`lib/kvkk-masker.mjs` + `scripts/pii_guardrail.py`):** Validates Turkish TCKN mod-10 checksums (0 false positives on 11-digit SKUs) and redacts API keys, JWTs, Bearer tokens, and PEM private keys — automatically locking secrets to Tier-0.
- **OWASP Agentic `ASI01` / `ASI02` Guards (`scripts/posttool_injection_guard.py` + `policies/mcp_allowlist.json`):** Adds `PostToolUse` indirect prompt injection & MCP `<IMPORTANT>` poisoning defense (EN/TR, hidden HTML comments, Base64, invisible Unicode stego) plus `PreToolUse` Shadow MCP server allowlisting and egress domain blocks.
- **Single-Source Version Sync:** `bin/cli.mjs` and `lib/antigravity-bridge.mjs` dynamically read `package.json` version, enforced by `scripts/verify_package.py`.

## What's New in v400.0.0 (Autonomous & Verifiable Deterministic Runtime)

- **Dynamic Context Graph (`aios graph`):** Links `ADR -> Command -> Model Score -> Outcome` and local Knowledge Pool chats in `.team/context_graph.json` (Ollama `nomic-embed-text` + zero-dep Turkish-aware cosine fallback).
- **Deterministic Trust & Decay Engine (`aios trust`):** Enforces `>=90` (1% spot-check), `70-89` (5% audit), `<70` (mandatory Cross-Model Critic), and automatic 30-day `-2` calendar decay in `.team/aios_telemetry.json`.
- **Dynamic Model & TCO Router (`aios route`):** Automatic Tier-0 (Zero-Exfiltration local Ollama on PII/KVKK/tender inputs), Tier-1 (fast local `$0/1M`), and Tier-2 (Gemini Pro + local `gemma4:12b` Critic with mandatory `--mask`).
- **Google Antigravity Native Bridge & Local Knowledge Pool (`aios install-antigravity`, `aios kb`):** Installs 39 managed `aios-*` items into `~/.gemini/config` and runs 16-parallel local Markdown archive search with `--mask`.

## What's New in v325.0.0

