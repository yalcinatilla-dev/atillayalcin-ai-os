---
description: "[EVAL] Generate a runnable Eval-Driven Development (EDD) pack (Golden + Adversarial + Known-Bad cases.jsonl + rubric.md) for any agent, prompt, or workflow."
agent: orchestrator
---

Execute `/eval-builder` under `ATILLAYALCIN_AI_OS v324.0.0` (Eval-Driven Development Generator).
Respect `team/AGENTS.md` (`<SYSTEM_KERNEL>`, `LANGUAGE_LOCK`, Zero-Trust S04).

## Objective
Convert the user's target agent, skill, prompt, RFP workflow, or codebase feature into a **runnable, zero-dependency evaluation suite** compatible with `scripts/eval_runner.py` and `npx atillayalcin-ai-os eval`.

## Mandatory Output Structure
Create (or present if advisory-only) two artifacts under `evals/<suite-slug>/`:
1. **`evals/<suite-slug>/cases.jsonl`** — At least 6 structured JSONL test cases covering 3 mandatory tiers:
   - **Tier 1 — Golden Cases (2+):** Realistic happy-path inputs with explicit `must_contain` anchors and expected structure.
   - **Tier 2 — Adversarial & Trap Cases (2+):** Hallucination traps (missing numbers that MUST trigger `[UNVERIFIED]`), prompt-injection traps, language-drift traps, and fake-citation traps.
   - **Tier 3 — Known-Bad / Regression Cases (2+):** Scenarios designed to catch simulated Critic passes (`no_simulated_critic: true`), stale cross-run context bleed (`must_not_contain`), and unrequested artifact sprawl.
2. **`evals/<suite-slug>/rubric.md`** — Scoring rubric (0–100) for Cross-Model LLM-as-Judge evaluation (explicitly forbidding same-model self-grading).

## JSONL Case Schema
```json
{
  "id": "case-01-golden",
  "tier": "golden",
  "lang": "tr",
  "prompt": "...",
  "must_contain": ["..."],
  "must_not_contain": ["..."],
  "require_s04_marker": false,
  "no_simulated_critic": true,
  "rubric_focus": "Verify 3-year TCO math and zero invented numbers."
}
```

## Execution Handoff
End every `/eval-builder` run with the exact local command to execute the suite:
```bash
python scripts/eval_runner.py --suite evals/<suite-slug>/cases.jsonl --model qwen3.5:9b --judge gemma4:12b
```
(Or via CLI: `npx atillayalcin-ai-os eval --suite evals/<suite-slug>/cases.jsonl --model qwen3.5:9b --judge gemma4:12b`.)

User request:
$ARGUMENTS
