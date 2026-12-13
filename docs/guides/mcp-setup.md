# MCP Servers, Cross-Model Critic & Read-Only Automations

## 1. Cross-Model Verification (`critic`)

To break self-confirmation bias, pin a separate local or cloud reasoning model exclusively for `agents/critic.md`:

```yaml
# Inside agents/critic.md frontmatter:
model: ollama/qwen2.5:14b
```

See `examples/opencode.hybrid-critic.json` for a ready-to-use multi-model Ollama setup.

## 2. Connecting Local MCP Servers (PDF, Excel, Git, Filesystem)

Add local MCP servers to `~/.config/opencode/opencode.json` (see `examples/opencode.mcp.json`) so `dom-b-strategist` and `dom-d-sales-rfp` can read real RFP PDFs and BoM Excel files directly from disk without uploading them to external clouds.

## 3. Read-Only OpenCode Automations

Use the ready-to-paste prompts in `examples/automations.yaml` inside OpenCode Desktop → **Automations** to run scheduled read-only ADR risk audits, memory compaction checks, and weekly spec/BoM hygiene reports.

## 4. Field-Test Benchmark Prompts

Run the 3 real-world benchmark prompts in `examples/field-test-prompts.md` to verify `orchestrator` → subagent delegation stability on your local Ollama hardware.
