---
layout: home

hero:
  name: ATILLAYALCIN_AI_OS
  text: v325.0.0 for OpenCode 2.x
  tagline: 88 Cognitive Circuits → 8 Operational Domains → 10 Live Local-First Agents • Zero-Exfiltration Shred CLI & Reversible KVKK Masker
  actions:
    - theme: brand
      text: CLI Shred & KVKK Guide
      link: /guides/cli-shred-kvkk
    - theme: alt
      text: Agents Reference
      link: /reference/agents
    - theme: alt
      text: Live 3D Decision Twin →
      link: https://www.atillayalcin.ai/aios-3d-twin.html

features:
  - title: 10 Live Local-First Agents
    details: Macro Router (@orchestrator), 8 domain specialists (DOM-A..H), and an independent Cross-Model @critic running on OpenCode 2.x + Ollama.
  - title: Zero-Exfiltration Shred CLI (v325)
    details: Audit PDF, TXT, MD, and CSV vendor proposals locally via npx atillayalcin-ai-os shred with 8 TCO/lock-in trap rules and SHA-256 ADR sealing.
  - title: Reversible Local KVKK Masker
    details: Anonymize TCKN, VKN, IBAN, phone, email, and legal entity names on-device with mask/unmask before any LLM touches your contract.
  - title: 6/6 (100%) Cross-Model Critic
    details: 6-Model RTX 5070 Ti (16GB) Arena — qwen3.5:9b hit 6/6 (100% @ 9.20s, 63.9 tok/s); gemma4:26b MoE ran at 47.6 tok/s (6.8x faster than dense 17GB); gemma4:12b pinned as Cross-Model Critic.
  - title: 0 Dependencies • MIT • 3-OS CI
    details: Pure Node.js ESM package (atillayalcin-ai-os@325.0.0) tested on Windows, macOS, and Linux with zero third-party runtime dependencies.
  - title: Interactive 3D Twin & TCO Lab
    details: Explore the live 3D isometric 10-agent data center twin and browser-RAM KVKK masking workbench at atillayalcin.ai.
---

## Quick Start (60 Seconds)

```bash
# Install into OpenCode 2.x (Windows / macOS / Linux)
npx atillayalcin-ai-os install

# Audit a vendor proposal locally with automatic KVKK masking
npx atillayalcin-ai-os shred proposal.pdf --mask

# Reversible PII masking roundtrip (0 bytes leave your machine)
npx atillayalcin-ai-os mask contract.txt --out contract.masked.txt --map contract.map.json
npx atillayalcin-ai-os unmask contract.masked.txt --map contract.map.json --out contract.restored.txt
```
