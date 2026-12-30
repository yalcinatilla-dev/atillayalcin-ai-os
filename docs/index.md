---
layout: home

hero:
  name: ATILLAYALCIN_AI_OS
  text: v500.0.0 Sovereign Enterprise AI OS
  tagline: Local-First 10-Agent AI OS for OpenCode 2.x, Google Antigravity & AAIF (MCP / A2A) • Hash-Chained JSONL Telemetry • EU AI Act + KVKK Art. 11 Receipts • State-Aware Context Graph • ACE Playbooks • Tier-1.5 Local TTC • OWASP ASI01/ASI02 Guards
  actions:
    - theme: brand
      text: v500 Runtime & CLI Guide
      link: /guides/cli-shred-kvkk
    - theme: alt
      text: 28 Slash Commands
      link: /reference/commands
    - theme: alt
      text: Live 3D Decision Twin →
      link: https://www.atillayalcin.ai/aios-3d-twin.html

features:
  - title: 10 Live Agents • OpenCode 2.x, Antigravity & AAIF (MCP + A2A)
    details: Macro Router (@orchestrator), 8 domain specialists (DOM-A..H, 88 cognitive modules), and read-only Cross-Model @critic. Ships with an 8-tool zero-dep stdio MCP server (mcp-serve), A2A Agent Cards (a2a/agent-cards.json), and AAIF root AGENTS.md.
  - title: State-Aware Context Graph & ACE Playbooks
    details: Tracks ADR → Command → Model → Outcome with SUPERSEDES/CONTRADICTS edges, validUntil expiry, and 2-hop traversal (aios graph), paired with cosine-deduplicated ACE domain playbooks (aios playbook).
  - title: Hash-Chained Telemetry & (Domain, Model) Trust
    details: Tamper-evident SHA-256 JSONL telemetry (aios trust verify-chain), isolated (domain, model) trust scores, 1%/5% spot-checks, <70 mandatory Cross-Model Critic, and 30-day inactivity decay.
  - title: Policy-Driven Tier-0/1/1.5/2 & Local TTC Router
    details: Single-source policies/routing_matrix.yaml router pinning PII/secrets/tenders to Tier-0 ($0 local), adding Tier-1.5 Local Test-Time Compute (listwiseMerge + 16GB VRAM serial-swap), and masked Tier-2 escalation.
  - title: OWASP ASI01/ASI02 Guards & Mod-10 KVKK/Secret Masker
    details: PreToolUse Shadow MCP allowlist & egress block, PostToolUse indirect prompt injection shield (guard-output), mod-10 TCKN checksum validation (0 SKU false positives), and API key/JWT/SSH secret redaction.
  - title: EU AI Act + KVKK Art. 11 Receipts & 4-Track Evals
    details: Cryptographic compliance receipts (trace-audit --seal / --verify-receipt) with HITL attestation, plus 4-track 2026 behavioral evals (state_supersession, injection_resistance, context_rot, collaboration_tco). 0 npm dependencies, MIT licensed.
---

## Quick Start (60 Seconds)

```bash
# Install into OpenCode 2.x and Google Antigravity (Windows / macOS / Linux)
npx atillayalcin-ai-os@500.0.0 install
npx atillayalcin-ai-os@500.0.0 install-antigravity

# Test Policy-Driven Local TTC routing, Hash-Chained Trust, OWASP Guard & MCP Server
npx atillayalcin-ai-os route --local-ttc --domain DOM-E "mimari derin-analiz"
npx atillayalcin-ai-os trust verify-chain
npx atillayalcin-ai-os guard-output --self-test
npx atillayalcin-ai-os a2a cards

# Audit a vendor proposal locally with Mod-10 KVKK & Secret masking
npx atillayalcin-ai-os shred proposal.pdf --mask
```
