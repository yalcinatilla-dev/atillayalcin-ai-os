---
description: "[FORENSICS] Audit an agent transcript or .team/runs/ artifact for simulated Critic calls, PII leaks, S04 hallucinations, language drift, and context bleed."
agent: orchestrator
---

Execute `/trace-audit` under `ATILLAYALCIN_AI_OS v324.0.0` (Forensic Session Autopsy & Trust Scoring).
Respect `team/AGENTS.md` (`<SYSTEM_KERNEL>`, `LANGUAGE_LOCK`, Zero-Trust S04).

## Objective
Run deterministic forensic checks on a target transcript, Markdown output, or `.team/runs/` file using `scripts/trace_audit.py` (zero external dependencies) and produce an objective **Trust Score (0–100)** plus a **SHA-256 Trust Receipt**.

## Execution Command
```bash
python scripts/trace_audit.py --file <target_file> [--lang tr|en] [--forbidden-topics "hci,san"]
```
(Or via CLI: `npx atillayalcin-ai-os trace-audit --file <target_file>`.)

## 5 Forensic Failure Classes Checked
1. **`SIMULATED_CRITIC` (Critical, -35 pts):** Catches self-graded or faked Critic approvals.
2. **`PII_EXPOSURE` (Critical, -30 pts):** Catches emails, IBANs, national IDs, and API keys/tokens.
3. **`UNVERIFIED_HARD_CLAIMS` (-15 pts):** Catches hard monetary/percentage claims lacking evidence anchors or `[UNVERIFIED]` tags.
4. **`LANGUAGE_DRIFT` (-10 pts):** Catches unintended language switching against the enforced `--lang` lock.
5. **`CONTEXT_BLEED` (-15 pts):** Catches cross-run contamination from unrelated prior sessions.

Report exact findings, exit code, Trust Score, and concrete fix recommendations.

User request:
$ARGUMENTS
