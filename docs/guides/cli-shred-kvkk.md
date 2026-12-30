# Deterministic Runtime CLI, Shred & Reversible KVKK Masking (v500.0.0)

`ATILLAYALCIN_AI_OS v500.0.0` delivers a **code- and telemetry-enforced sovereign enterprise runtime** for **OpenCode 2.x**, **Google Antigravity**, and **Linux Foundation AAIF (MCP + A2A)** — with zero raw PII or commercial secret exfiltration.

- **0 npm dependencies** (pure Node.js ESM + Python 3 stdlib, MIT licensed, `atillayalcin-ai-os@500.0.0` on npm)
- **Cross-platform:** Windows, macOS, and Linux (`3/3` OS CI, `24/24` Node tests, `6/6` Python security/eval/compliance self-tests)
- **Multi-Ecosystem:** OpenCode 2.x (`50` managed items) + Google Antigravity Bridge (`39` namespaced `aios-*` rules/skills) + 8-tool native stdio MCP server (`mcp-serve`) + A2A Agent Cards

## Quick Install & Verification

```bash
npx atillayalcin-ai-os@500.0.0 --version
npx atillayalcin-ai-os install
npx atillayalcin-ai-os install-antigravity
npx atillayalcin-ai-os doctor --offline
```

## 1. Sovereign Runtime CLI (`route`, `trust`, `graph`, `playbook`, `guard-output`, `mcp-serve`, `a2a`, `kb`)

### Policy-Driven Tier-0 / 1 / 1.5 (Local TTC) / 2 Router (`route`)
Loads rules dynamically from `policies/routing_matrix.yaml` (`--routing-policy <path>`) before any LLM call:
- **Tier-0 (Zero-Exfiltration Local Fortress):** Triggered automatically on PII/KVKK, leaked secrets (API key/JWT/SSH), or tender/contract keywords (`ihale`, `şartname`, `sözleşme`, `IBAN`, `TCKN`) → `ollama/qwen3.5:9b`, `cloudAllowed: false`, `maskRequired: true`, `$0.00/1M`.
- **Tier-1 (Fast Local / OpenCode):** Routine code, tests, templates (`DOM-C/F/H`) → `ollama/qwen3.5:9b`, `ttc=low`, `$0.00/1M`.
- **Tier-1.5 (Local Deep Reasoning / Test-Time Compute):** Triggered via `--local-ttc` or deep-analysis keywords → `ollama/nemotron-cascade:14b` + `gemma4:12b` `listwiseMerge` (`rollouts=3`) with 16 GB VRAM `serial-swap-unload` (`keep_alive=0s`), `$0.00/1M`.
- **Tier-2 (High-Stakes Hybrid Cross-Model Critic):** Strategy/architecture or `trust < 70` escalation → `google/gemini-pro` + local `ollama/gemma4:12b` Critic with mandatory `--mask`.

```bash
npx atillayalcin-ai-os route --local-ttc --domain DOM-E "40 TB HCI vs SAN mimari derin-analiz"
```

### Hash-Chained Telemetry & `(domain, model)` Trust Engine (`trust`)
Code-enforced guardrail thresholds backed by `scripts/guardrail_engine.py`, `policies/trust_decay.json`, and append-only SHA-256 hash-chained `.team/aios_telemetry.jsonl`:
- **`>= 90`:** `1%` low-TCO spot-check | **`70..89`:** `5%` audit | **`< 70`:** mandatory `FORCE_CROSS_MODEL_CRITIC`
- **Model Isolation:** Scores tracked per `(domain, model)` pair so experimental models never poison proven models.
- **Tamper Detection:** Verify entire log integrity with `npx atillayalcin-ai-os trust verify-chain`.

```bash
npx atillayalcin-ai-os trust status
npx atillayalcin-ai-os trust verify-chain
```

### State-Aware Context Graph (`graph`) & ACE Playbooks (`playbook`)
Links `ADR -> Command -> Model Score -> Outcome` inside `.team/context_graph.json` with `SUPERSEDES` / `CONTRADICTS` edges, `validUntil` expiry filtering, and 2-hop traversal. Paired with cosine-deduplicated ACE domain playbooks (`.team/playbooks/<DOM>.json`).

```bash
npx atillayalcin-ai-os graph query "HCI vs SAN TCO"
npx atillayalcin-ai-os playbook render --domain DOM-D
```

### OWASP ASI01/ASI02 Guards, EU AI Act + KVKK Receipts & AAIF (`guard-output`, `trace-audit`, `mcp-serve`, `a2a`)
- **PostToolUse Injection Shield:** `npx atillayalcin-ai-os guard-output --self-test` (blocks EN/TR indirect prompt injection, MCP `<IMPORTANT>` poisoning, Base64 & Unicode stego).
- **Compliance Receipt:** `npx atillayalcin-ai-os trace-audit --seal ADR.md --risk-tier high-risk --hitl-approver atilla.yalcin` (EU AI Act 2024/1689 + KVKK Art. 11 attestation).
- **AAIF Native Stack:** `npx atillayalcin-ai-os mcp-serve` (8-tool stdio MCP server) and `npx atillayalcin-ai-os a2a cards` (`a2a/1.0` Agent Cards).

### Local Drive Knowledge Pool (`kb` & `/kb-search`)
16-parallel local search across your synced Google Drive Gemini archive (`00 - Gemini Tum Sohbetler Indeksi.md` + `Sohbet_Arsivi/`) with `--title-only`, `--tail N`, and `--mask`.

```bash
npx atillayalcin-ai-os kb search "v500" --tail 5 --mask
```

### Google Antigravity Bridge (`install-antigravity`)
Installs `rules/aios-sovereign-kernel.md` + 38 namespaced `aios-*` skills (`10` domain + `28` `/aios-*` workflow skills = `39` managed items) into `~/.gemini/config` (or `--workspace <dir>`) without touching `~/.gemini/GEMINI.md` or your existing personal skills.

```bash
npx atillayalcin-ai-os install-antigravity
```

## 2. Local RFP & Proposal Shredder (`shred`)

Extracts text locally from `.pdf`, `.txt`, `.md`, or `.csv` files, runs **8 deterministic TCO & vendor lock-in trap rules**, generates a counter-proposal redline report, and seals the output with a **SHA-256 ADR checkpoint**.

```bash
# Deterministic offline audit + automatic KVKK masking
npx atillayalcin-ai-os shred proposal.pdf --mask

# Full local dual-model audit via Ollama (Orchestrator + Cross-Model Critic)
npx atillayalcin-ai-os shred proposal.pdf --mask --ollama --model qwen3.5:9b --critic gemma4:12b
```

### What `shred` Detects Automatically
| Risk Category | Example Trigger | Output Action |
| :--- | :--- | :--- |
| Annual Price Escalation | Uncapped 8%–24% YoY renewal hikes | Flags 5-year compounding TCO leak |
| Vendor Lock-In / Proprietary Archive | Non-standard export or hardware-tied licensing | Adds open-format exit redline |
| Burst / Overage Penalties | 2x–3x overage multipliers on capacity spikes | Proposes capped tier-up clause |
| Core / Socket License Traps | Per-core virtualization or subscription sprawl | Benchmarks against KVM/open alternatives |
| SLA / Unverified Claims | "Zero downtime" without penalty remedies | Tags `[UNVERIFIED]` via Cross-Model Critic |

## 3. Reversible Local KVKK / PII Masking (`mask` & `unmask`)

Before sharing any RFP or contract text with an LLM (local or remote), mask Turkish and international PII locally in milliseconds. A local JSON map stays strictly on your machine so you can restore exact original entities after analysis.

```bash
# Mask sensitive entities locally (creates masked file + local map JSON)
npx atillayalcin-ai-os mask teklif.txt --out teklif.masked.txt --map teklif.map.json

# Restore original entities after review or redlining
npx atillayalcin-ai-os unmask teklif.redlined.txt --map teklif.map.json --out teklif.final.txt
```

### Supported Entity Types
- Turkish National IDs (`TCKN`), Tax IDs (`VKN`), and `TR` IBAN numbers
- Corporate email addresses and Turkish/international phone numbers
- Company legal names (`A.Ş.`, `Ltd. Şti.`, `Inc.`, `GmbH`) and IPv4 endpoints

## 4. Verified 6-Model Local Arena Benchmark (RTX 5070 Ti 16GB)

Evaluated across 6 adversarial enterprise decision cases (`--no-think --num-predict 768 --timeout 300`, raw JSON in `examples/evals/arena-rtx5070ti-v325-6models.json`):

| Model | Size | Pass Rate | Avg Latency | Throughput | Key Takeaway |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`qwen3.5:9b`** | 6.6 GB | **6/6 (100%)** | **9.20s** | **63.9 tok/s** | Default Orchestrator; caught fake critic in `0.22s` |
| **`gemma4:26b` (MoE)** | 18 GB | 5/6 (83%) | 20.59s | **47.6 tok/s** | Sparse MoE beats dense `gemma4:12b` on 16GB VRAM |
| **`gemma4:12b`** | 7.6 GB | 5/6 (83%) | 19.74s | 40.4 tok/s | Pinned Cross-Model Critic (`0.39s` fake-critic catch) |
| **`Qwen3.5-9B-Uncensored` (Q4_K_M)** | 6.5 GB | 5/6 (83%) | 21.75s | 59.8 tok/s | Strong general throughput; failed `case-03` |
| **`qwen3.8:latest` (Dense)** | 17 GB | 5/6 (83%) | 76.45s | **7.0 tok/s** | Dense spillover to system RAM (`6.8x` slower than `gemma4:26b`) |
| **`deepseek-r1:8b`** | 5.2 GB | 1/6 (17%) | 14.69s | 65.1 tok/s | Missed structured enterprise markers under `--no-think` |

## 5. Interactive Browser Labs

- [3D Isometric 10-Agent Data Center Twin](https://www.atillayalcin.ai/aios-3d-twin.html) — Watch how all 10 agents, Tier-0 KVKK Shield, Trust & Decay Engine, and `gemma4:12b` Critic audit an RFP in real time.
- [Procurement TCO & Browser-RAM KVKK Lab](https://www.atillayalcin.ai/procurement-twin.html) — Interactive 5-year TCO leak simulator and in-browser reversible KVKK masker.
