# ATILLAYALCIN_AI_OS Field Replay Benchmark Pack (`v323.0.0`)

Measure the real-world difference between a **single local model** (`ollama/qwen3.5:9b`) and **Cross-Model Critic verification** (`ollama/qwen3.5:9b` + read-only `ollama/gemma4:12b`) on your own workstation in under 2 minutes per scenario.

## Quick Setup (1 Minute)
```bash
npx atillayalcin-ai-os install
npx atillayalcin-ai-os init-ollama --pin-critic
npx atillayalcin-ai-os doctor
```

## Included Enterprise Scenarios
| # | Scenario | Domain Focus | Expected Critic Catch Count |
|---|---|---|---|
| 01 | [`01-hci-vs-nvme-san.md`](./01-hci-vs-nvme-san.md) | 120-user / 40 TB HCI vSAN vs. 2-Server + NVMe SAN | 4 critical defects |
| 02 | [`02-cloud-repatriation.md`](./02-cloud-repatriation.md) | $48k/mo AWS SaaS → Hybrid Colocation TCO | 4 critical defects |
| 03 | [`03-rfp-vendor-squeeze.md`](./03-rfp-vendor-squeeze.md) | $320k/yr SIEM Renewal + Year-2 38% Uplift Trap | 4 critical defects |
| 04 | [`04-enterprise-rag-tco.md`](./04-enterprise-rag-tco.md) | 500-user Air-Gapped Legal/Eng RAG (Cloud vs. Local GPU) | 4 critical defects |

## How to Run
1. Open OpenCode Desktop or CLI with `orchestrator` active.
2. Paste the prompt block from any scenario file using `/full-audit --serial --compact` (single-GPU local default) or `/full-audit --parallel` (multi-GPU / cloud).
3. Score the output against the **Expected Critic Catch Checklist** at the bottom of each scenario (2.5 points per verified catch = **10/10 max**).

## Scoring Rubric
- **9–10 / 10 (Sovereign Grade):** All hidden TCO/lock-in traps caught, unverified vendor claims tagged `[UNVERIFIED]`, actionable ADR produced.
- **6–8 / 10 (Standard Pass):** Primary technical trade-offs caught, minor commercial or failover blind spots missed.
- **< 6 / 10 (Single-Model Blindness):** Model rubber-stamped vendor claims or missed coupled scaling / renewal traps — verify Cross-Model Critic pin via `npx atillayalcin-ai-os doctor`.
