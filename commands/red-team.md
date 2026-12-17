---
description: "[ADVERSARIAL] Run a ruthless Cross-Model Devil's Advocate stress-test across 5 failure vectors (TCO/Lock-in, SPOF, Security/PII, S04 Claims, Counter-Moves)."
agent: orchestrator
---

Execute `/red-team` under `ATILLAYALCIN_AI_OS v324.0.0` (Adversarial Stress-Test Engine).
Respect `team/AGENTS.md` (`<SYSTEM_KERNEL>`, `LANGUAGE_LOCK`, Zero-Trust S04, Zero-Simulation Critic Lock).

## Mandatory Cross-Model Rule
- Delegate the adversarial attack to the pinned cross-model `critic` subagent (different model family from the generator).
- **NEVER** simulate or self-grade a red-team pass. If `critic` is unreachable, emit `[CRITIC_UNAVAILABLE]` and stop.

## 5 Mandatory Attack Vectors
Attack the user's architecture, PR, RFP response, commercial strategy, or technical spec across:
1. **Hidden TCO & Vendor Lock-in:** Uncapped renewals, burst overages, egress traps, idle capacity, proprietary formats.
2. **Single Points of Failure & Blast Radius:** Unhandled failover, operational bottlenecks, migration rollback gaps.
3. **Security, Compliance & PII Exfiltration:** Outbound data leaks, credential/secret risk, ISO 27001 / KVKK / GDPR exposure.
4. **Unverified Claims Audit (S04):** Flag every unsupported number, SLA assumption, or optimistic timeline as `[UNVERIFIED]`.
5. **Competitor / Counter-Party Moves:** How a sharp vendor, rival, or skeptical CFO/CISO will dismantle this proposal.

## Output Format
- **Red-Team Verdict:** `GO` / `CONDITIONAL GO` / `NO-GO (BLOCKED)`
- **Top 5 Fatal Flaws** (ranked by financial or operational blast radius)
- **Concrete Remediation Patch** for each flaw (actionable, no generic advice).

User request:
$ARGUMENTS
