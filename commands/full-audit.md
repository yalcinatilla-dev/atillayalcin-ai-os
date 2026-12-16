---
description: "[MACRO] Run end-to-end IntentGate -> Inherited Wisdom -> Adaptive Dom-B/E Analysis (--serial local / --parallel cloud) -> Cross-Model Critic -> /adr-log chain in one command."
agent: orchestrator
---

Execute `/full-audit` under `ATILLAYALCIN_AI_OS v323.0.0` (End-to-End Sovereign Audit Macro) for the user's request below.
Respect `team/AGENTS.md` (`<SYSTEM_KERNEL>`, Zero-Trust S04, Priority Hierarchy, Adaptive Output Mode).

## Execution Flags
- `--serial` *(Default on local single-GPU Ollama)*: Run `dom-b-strategist` first, wait for completion, then dispatch `dom-e-infra-sec` with key quantitative findings so VRAM/KV-cache never queues or times out.
- `--parallel` *(Cloud APIs / multi-GPU hosts)*: Dispatch `dom-b-strategist` and `dom-e-infra-sec` concurrently.
- `--compact` / `--full` / `--raw`: Control output verbosity per `team/AGENTS.md`.

## Mandatory 5-Stage Macro Chain

1. **IntentGate (Pre-Flight Verification):**
   - Classify the user's true intent, scope, hard constraints, and decision stakes.
   - If critical parameters (budget, target architecture, compliance boundary, or decision deadline) are missing, ask at most 2 sharp clarifying questions before dispatching. Otherwise proceed immediately.

2. **Inherited Wisdom (ADR Memory Load):**
   - Inspect `.team/decisions/ADR-*.md` and `.team/runs/` (via `run_state.py status` or direct read).
   - Extract up to 3 relevant prior architectural/commercial decisions and inject them into the `INHERITED_WISDOM` block of every subagent prompt.

3. **Adaptive Specialist Execution (`DOM-B` + `DOM-E`):**
   - Dispatch `dom-b-strategist` (commercial/quantitative/governance audit: `/audit`, `/tco`, or `/risk`) and `dom-e-infra-sec` (infrastructure/security/Zero-Trust audit: `/arch-review`, `/threat-model`, or `/zero-trust`) using the 6-section Structured Delegation Template. Always include a concise `description` argument on every `subagent` tool call.
   - **Local Single-GPU Default (`--serial`):** Execute `dom-b-strategist` first, then pass its core numbers/assumptions into `dom-e-infra-sec` sequentially to guarantee zero VRAM timeout.
   - **Multi-GPU / Cloud (`--parallel`):** Run both specialists concurrently when `--parallel` is requested or when running on non-local cloud endpoints.

4. **Independent Cross-Model Critic Pass:**
   - Send the synthesized draft to read-only `critic` for an Anti-Confirmation audit.
   - If the verdict is `REJECT` or `PASS_WITH_CONDITIONS`, run one remediation pass (max 2 loops in swarm mode) to resolve every blocking defect before presenting the final output.

5. **Human Approval Gate & `/adr-log`:**
   - Present the final decision matrix, residual risks, and Critic verdict cleanly.
   - Ask for explicit user confirmation before writing the locked decision to `.team/decisions/ADR-NNN.md` via `aios-memory-adr`.

User input: $ARGUMENTS
