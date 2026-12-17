---
description: "[GOVERNANCE] Distill a session into a board-ready Architecture/Executive Decision Record (ADR) with Critic Dissent Log and SHA-256 Integrity Seal."
agent: orchestrator
---

Execute `/adr-seal` under `ATILLAYALCIN_AI_OS v324.0.0` (Cryptographically Sealed Decision Record).
Respect `team/AGENTS.md` (`<SYSTEM_KERNEL>`, `LANGUAGE_LOCK`, Zero-Trust S04).

## Objective
Transform the current technical or commercial analysis into an audit-proof **Architecture / Executive Decision Record (ADR)** suitable for C-level sign-off, ISO 27001 audit trails, or Git repository governance.

## Mandatory ADR Sections
1. **Header & Metadata:** ADR ID, Date, Status (`PROPOSED` / `ACCEPTED` / `BLOCKED`), Owners, Models Used (`generator` vs. `critic`).
2. **Decision Context & Constraints:** Scope, budget/compliance boundaries, non-negotiables.
3. **Options Considered & 3–5Y TCO Delta:** Compact comparison table with only verified or explicitly `[UNVERIFIED]`-tagged figures.
4. **Mandatory Critic Dissent Log:** Explicitly record every objection, risk, or unresolved assumption raised by the cross-model `critic` (never hide dissent).
5. **Reversibility & Exit Plan:** Concrete rollback triggers and data portability guarantees.
6. **SHA-256 Integrity Seal:** Compute and embed the deterministic SHA-256 digest of the ADR file (and referenced inputs) via:
   ```bash
   python scripts/trace_audit.py --seal <path-to-adr.md>
   ```

User request:
$ARGUMENTS
