---
description: "[MACRO] Run end-to-end IntentGate -> Inherited Wisdom -> Adaptive Dom-B/E Analysis (--serial local / --parallel cloud) -> Cross-Model Critic -> /adr-log chain in one command."
agent: orchestrator
---

Execute `/full-audit` under `ATILLAYALCIN_AI_OS v324.0.1` (End-to-End Sovereign Audit Macro) for the user's request below.
Respect `team/AGENTS.md` (`<SYSTEM_KERNEL>`, Zero-Trust S04, Priority Hierarchy, Adaptive Output Mode).
**HARD LANGUAGE LOCK:** Produce 100% of orchestration notes, subagent reports, Critic verdict, and final recommendations in the exact language of the user's input (Turkish input -> 100% clean Turkish output).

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
   - Extract up to 3 prior decisions **strictly matching the current topic/domain** and inject them into `INHERITED_WISDOM`. Discard unrelated prior `.team/runs/` or ADRs to prevent cross-topic bleed; write `None` if no prior decision matches.

3. **Adaptive Specialist Execution (`DOM-B` + `DOM-E`):**
   - Dispatch `dom-b-strategist` (commercial/quantitative/governance audit: `/audit`, `/tco`, or `/risk`) and `dom-e-infra-sec` (infrastructure/security/Zero-Trust audit: `/arch-review`, `/threat-model`, or `/zero-trust`) using the 6-section Structured Delegation Template. Always include a concise `description` argument on every `subagent` tool call.
   - **Local Single-GPU Default (`--serial`):** Execute `dom-b-strategist` first, then pass its core numbers/assumptions into `dom-e-infra-sec` sequentially to guarantee zero VRAM timeout.
   - **Multi-GPU / Cloud (`--parallel`):** Run both specialists concurrently when `--parallel` is requested or when running on non-local cloud endpoints.

4. **Independent Cross-Model Critic Pass:**
   - Send the synthesized draft to read-only `critic` via the `subagent` tool (NEVER via `skill`) for an Anti-Confirmation audit.
   - **Zero-Simulation & No-Bloat Lock:** NEVER simulate a Critic pass, fabricate Trust Scores/approvals, or create `.zip`/scratch files during an advisory audit. If `subagent("critic")` cannot be invoked, STOP and report `[CRITIC_UNAVAILABLE]`.
   - If the verdict is `REJECT` or `PASS_WITH_CONDITIONS`, run one remediation pass (max 2 loops in swarm mode) to resolve every blocking defect before presenting the final output.

5. **Human Approval Gate & `/adr-log`:**
   - Present the final decision matrix, residual risks, and Critic verdict cleanly.
   - Ask for explicit user confirmation before writing the locked decision to `.team/decisions/ADR-NNN.md` via `aios-memory-adr`.

User input: $ARGUMENTS
