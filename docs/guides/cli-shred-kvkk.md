# Zero-Exfiltration Shred CLI & Reversible KVKK Masking (v325.0.0)

`ATILLAYALCIN_AI_OS v325.0.0` introduces a zero-dependency local CLI pipeline for auditing enterprise RFPs, vendor proposals, and commercial contracts without sending raw PII or commercial secrets to external cloud APIs.

- **0 npm dependencies** (pure Node.js ESM, MIT licensed)
- **Cross-platform:** Windows, macOS, and Linux (`3/3` OS CI)
- **Deterministic + Local LLM:** Works 100% offline for deterministic TCO/lock-in redlining, and optionally pairs with local Ollama (`qwen3.5:9b` + `gemma4:12b` Cross-Model Critic)

## Quick Install & Verification

```bash
npx atillayalcin-ai-os@325.0.0 --version
npx atillayalcin-ai-os install
npx atillayalcin-ai-os doctor --offline
```

## 1. Local RFP & Proposal Shredder (`shred`)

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

## 2. Reversible Local KVKK / PII Masking (`mask` & `unmask`)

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

## 3. Verified 6-Model Local Arena Benchmark (RTX 5070 Ti 16GB)

Evaluated across 6 adversarial enterprise decision cases (`--no-think --num-predict 768 --timeout 300`, raw JSON in `examples/evals/arena-rtx5070ti-v325-6models.json`):

| Model | Size | Pass Rate | Avg Latency | Throughput | Key Takeaway |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`qwen3.5:9b`** | 6.6 GB | **6/6 (100%)** | **9.20s** | **63.9 tok/s** | Default Orchestrator; caught fake critic in `0.22s` |
| **`gemma4:26b` (MoE)** | 18 GB | 5/6 (83%) | 20.59s | **47.6 tok/s** | Sparse MoE beats dense `gemma4:12b` on 16GB VRAM |
| **`gemma4:12b`** | 7.6 GB | 5/6 (83%) | 19.74s | 40.4 tok/s | Pinned Cross-Model Critic (`0.39s` fake-critic catch) |
| **`Qwen3.5-9B-Uncensored` (Q4_K_M)** | 6.5 GB | 5/6 (83%) | 21.75s | 59.8 tok/s | Strong general throughput; failed `case-03` |
| **`qwen3.8:latest` (Dense)** | 17 GB | 5/6 (83%) | 76.45s | **7.0 tok/s** | Dense spillover to system RAM (`6.8x` slower than `gemma4:26b`) |
| **`deepseek-r1:8b`** | 5.2 GB | 1/6 (17%) | 14.69s | 65.1 tok/s | Missed structured enterprise markers under `--no-think` |

## 4. Interactive Browser Labs

- [3D Isometric 10-Agent Data Center Twin](https://www.atillayalcin.ai/aios-3d-twin.html) — Watch how all 10 agents, the KVKK Shield, and `gemma4:12b` Critic audit an RFP in real time.
- [Procurement TCO & Browser-RAM KVKK Lab](https://www.atillayalcin.ai/procurement-twin.html) — Interactive 5-year TCO leak simulator and in-browser reversible KVKK masker.
