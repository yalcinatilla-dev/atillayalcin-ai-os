---
description: "[MACRO] Run end-to-end IntentGate -> Inherited Wisdom -> Parallel Dom-B/E Analysis -> Cross-Model Critic -> /adr-log chain in one command."
agent: orchestrator
---

Execute `/full-audit` under `ATILLAYALCIN_AI_OS v322.0.0` (End-to-End Sovereign Audit Macro) for the user's request below.
Respect `team/AGENTS.md` (Zero-Trust S04, Priority Hierarchy, Adaptive Output Mode).

## Mandatory 5-Stage Macro Chain

1. **IntentGate (Pre-Flight Verification):**
   - Classify the user's true intent, scope, hard constraints, and decision stakes.
   - If critical parameters (budget, target architecture, compliance boundary, or decision deadline) are missing, ask at most 2 sharp clarifying questions before dispatching. Otherwise proceed immediately.

2. **Inherited Wisdom (ADR Memory Load):**
   - Inspect `.team/decisions/ADR-*.md` and `.team/runs/` (via `run_state.py status` or direct read).
   - Extract up to 3 relevant prior architectural/commercial decisions and inject them into the `INHERITED_WISDOM` block of every subagent prompt.

3. **Parallel Specialist Execution (`DOM-B` + `DOM-E`):**
   - Dispatch `dom-b-strategist` (commercial/quantitative/governance audit: `/audit`, `/tco`, or `/risk`) and `dom-e-infra-sec` (infrastructure/security/Zero-Trust audit: `/arch-review`, `/threat-model`, or `/zero-trust`) using the 6-section Structured Delegation Template.
   - Run both specialists in parallel whenever their scopes are independent.

4. **Independent Cross-Model Critic Pass:**
   - Send the synthesized draft to read-only `critic` for an Anti-Confirmation audit.
   - If the verdict is `REJECT` or `PASS_WITH_CONDITIONS`, run one remediation pass to resolve every blocking defect before presenting the final output.

5. **Human Approval Gate & `/adr-log`:**
   - Present the final decision matrix, residual risks, and Critic verdict cleanly.
   - Ask for explicit user confirmation before writing the locked decision to `.team/decisions/ADR-NNN.md` via `aios-memory-adr`.

User input: $ARGUMENTS
