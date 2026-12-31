# ATILLAYALCIN_AI_OS v520.0.0 — Ecosystem Directory Pull Request Kit

Ready-to-submit entries for the top curated **MCP**, **OpenCode**, and **AAIF** community directories, formatted with pinned 1-click installation snippets (`atillayalcin-ai-os@520.0.0`).

---

## Target 1: `punkpeye/awesome-mcp-servers`
- **Repository:** https://github.com/punkpeye/awesome-mcp-servers
- **Target File & Section:** `README.md` → `Security` (or `Developer Tools` / `Governance`)
- **Alphabetical Entry Line:**
```markdown
- [yalcinatilla-dev/atillayalcin-ai-os](https://github.com/yalcinatilla-dev/atillayalcin-ai-os) 📇 🏠 🍎 🪟 🐧 - Zero-dependency local-first Enterprise Multi-Agent OS & 13-tool stateless MCP (`2026-07-28`) server providing OWASP Agentic ASI01–ASI05 & SHA-256 tool-descriptor rug-pull auditing, PostToolUse indirect prompt-injection defense, runtime goal-drift HITL gate, reversible PII/KVKK + secret masking, working-memory context packing, A2A v1.0 EdDSA JWS verification, and EU AI Act Compliance Receipts (`npx -y atillayalcin-ai-os@520.0.0 mcp-serve`).
```
- **PR Title:** `Add atillayalcin-ai-os (13-tool stateless MCP 2026-07-28 security, governance & PII server)`
- **PR Description:**
```markdown
### Summary
Adds [`atillayalcin-ai-os`](https://github.com/yalcinatilla-dev/atillayalcin-ai-os) (`v520.0.0`, MIT, published on npm with Sigstore Provenance) to the Security / Governance category.

### Highlights
- **Zero runtime dependencies** (Node.js >= 18 ESM + Python 3 stdlib).
- **13 stateless MCP `2026-07-28` tools** (`server/discover`, `_meta`, canonical SHA-256 descriptor hashes): `aios_route`, `aios_mask_pii`, `aios_graph_query`, `aios_playbook_render`, `aios_kb_search`, `aios_guard_output`, `aios_trust_verify_chain`, `aios_compliance_seal`, `aios_mcp_audit`, `aios_drift_check`, `aios_context_pack`, `aios_harness_eval`, `aios_a2a_verify`.
- **1-Click Client Config (Claude Desktop / Cursor / OpenCode / Antigravity):**
```json
{
  "mcpServers": {
    "aios-local": {
      "command": "npx",
      "args": ["-y", "atillayalcin-ai-os@520.0.0", "mcp-serve"]
    }
  }
}
```
- Verified cross-platform CI (`ubuntu-latest`, `macos-15-intel`, `windows-latest`, `35/35` tests + `10/10` security self-tests).
```

---

## Target 2: `appcypher/awesome-mcp-servers`
- **Repository:** https://github.com/appcypher/awesome-mcp-servers
- **Target File & Section:** `README.md` → `Security`
- **Entry Line:**
```markdown
- [atillayalcin-ai-os](https://github.com/yalcinatilla-dev/atillayalcin-ai-os) - Zero-dependency local-first 13-tool stateless MCP (`2026-07-28`) server for OWASP Agentic ASI01–05 auditing, SHA-256 tool rug-pull pinning, indirect prompt-injection blocking, runtime drift-guard HITL, PII/secret masking, and EU AI Act compliance receipts.
```

---

## Target 3: `awesome-opencode/awesome-opencode`
- **Repository:** https://github.com/awesome-opencode/awesome-opencode
- **Target File & Section:** `README.md` → `Agents` / `Multi-Agent Frameworks`
- **Entry Line:**
```markdown
- [ATILLAYALCIN_AI_OS](https://github.com/yalcinatilla-dev/atillayalcin-ai-os) - Local-first 10-agent, 31-command Enterprise Multi-Agent OS for OpenCode 2.x with 12/16/24/32 GB VRAM Ollama `num_ctx` profiles, Cross-Model Critic, OWASP ASI01–05 `/mcp-audit`, runtime `/drift-guard`, DOM-F `/harness-eval`, and a zero-dependency `127.0.0.1` Governance Control Tower (`npx atillayalcin-ai-os dashboard`).
```

---

## 1-Command PR Submission Workflow (`gh` CLI)
Run any of the blocks below to fork, apply the alphabetical entry, and open the PR cleanly:

```powershell
# Example for punkpeye/awesome-mcp-servers:
gh repo fork punkpeye/awesome-mcp-servers --clone --remote
# Edit README.md with the entry above, commit, push, then:
gh pr create --repo punkpeye/awesome-mcp-servers --title "Add atillayalcin-ai-os (13-tool stateless MCP 2026-07-28 security & governance server)" --body-file docs/launch/ecosystem-pr-kit.md
```
