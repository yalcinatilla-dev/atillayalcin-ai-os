# Starter Enterprise Eval Pack (`ATILLAYALCIN_AI_OS v324.0.0`)

Zero-dependency Eval-Driven Development (EDD) starter suite for testing local Ollama models on:
- **Golden Enterprise Workflows** (SIEM TCO, Deal-Desk Seller Mode, Red-Team)
- **Adversarial Traps** (Zero-Trust S04 hallucination trap, Turkish `LANGUAGE_LOCK`)
- **Known-Bad Regressions** (Anti-Simulation `[CRITIC_UNAVAILABLE]` enforcement)

## Quick Start

```bash
# 1. Offline CI self-test (no Ollama required)
python scripts/eval_runner.py --self-test
python scripts/trace_audit.py --self-test

# 2. Single-model local Ollama eval
python scripts/eval_runner.py \
  --suite examples/evals/starter-enterprise-eval.jsonl \
  --model qwen3.5:9b

# 3. Local Model Arena (head-to-head comparison + optional cross-model judge)
python scripts/eval_runner.py \
  --suite examples/evals/starter-enterprise-eval.jsonl \
  --models qwen3.5:9b,gemma4:12b \
  --arena
```

Or via npm CLI (0 npm dependencies):
```bash
npx atillayalcin-ai-os eval --self-test
npx atillayalcin-ai-os trace-audit --self-test
```
