---
description: "[ARENA] Run head-to-head local Ollama model benchmarks against an eval suite or prompt and output a Truth-vs-Speed Scorecard."
agent: orchestrator
---

Execute `/model-arena` under `ATILLAYALCIN_AI_OS v324.0.0` (Local Cross-Model Head-to-Head Arena).
Respect `team/AGENTS.md` (`<SYSTEM_KERNEL>`, `LANGUAGE_LOCK`, Zero-Trust S04).

## Objective
Eliminate guesswork when choosing local models in OpenCode. Benchmark 2 to 4 local Ollama models on the **exact same prompt or JSONL eval suite** and compare accuracy, S04 compliance, language lock, anti-simulation discipline, and speed.

## Workflow
1. Identify the target suite (default: `examples/evals/starter-enterprise-eval.jsonl`, or a custom `--suite` / inline prompt from `$ARGUMENTS`) and candidate models (e.g., `qwen3.5:9b,gemma4:12b`).
2. Run `scripts/eval_runner.py --arena` locally via bash (never fabricate latency, tokens/sec, or pass rates—mark any unrun metric `[UNVERIFIED]`):
   ```bash
   python scripts/eval_runner.py --suite examples/evals/starter-enterprise-eval.jsonl --models qwen3.5:9b,gemma4:12b --arena
   ```
3. Present a crisp **Truth-vs-Speed Arena Matrix** comparing:
   - Deterministic Pass Rate (%)
   - S04 Zero-Hallucination Compliance
   - Language-Lock Adherence
   - Anti-Simulation Integrity
   - Avg Latency (s) & Tokens/sec
4. Conclude with a hardware-aware routing recommendation (which model to pin as `orchestrator` vs. cross-model `critic`).

User request:
$ARGUMENTS
