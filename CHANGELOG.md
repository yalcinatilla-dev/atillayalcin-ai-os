# Changelog

All notable changes to **ATILLAYALCIN_AI_OS** are documented in this file.

## [325.0.0] - 2026-12-18

### Added
- **Zero-Exfiltration Tender & Contract Shredder (`npx atillayalcin-ai-os shred <file>`)**: Extracts text locally from PDF, TXT, MD, and CSV files with 0 npm dependencies, detects 8 enterprise TCO/lock-in traps, seals outputs with a SHA-256 ADR hash, and optionally runs local Ollama + Cross-Model Critic (`--ollama --critic gemma4:12b`).
- **Reversible Local KVKK / PII Masking (`mask` & `unmask` + `shred --mask`)**: Masks IBAN, TCKN, VKN/Mersis, emails, phones, cards, Turkish corporate entities, and custom terms into consistent local tokens (`[IBAN_1]`, `[KURUM_1]`) with a strictly local JSON mapping table.
- Added cross-platform unit tests for `mask`, `unmask`, and `shred --mask`.

## [324.0.1] - 2026-12-17

### Fixed & Improved
- **npm & Docs Metadata Sync:** Updated `package.json` homepage to `https://www.atillayalcin.ai/#aios-engine`, updated README badge (`21 Core -> 27 Core`), and synced VitePress docs (`https://yalcinatilla-dev.github.io/atillayalcin-ai-os/`) to `v324.0.1`.
- **Eval Runner & Verified Arena Tarball Inclusion:** Packaged live progress output, `--no-think`, `--num-predict`, `--timeout 300`, explicit `[CRITIC_UNAVAILABLE]` handling in `scripts/eval_runner.py`, and the verified 4-model RTX 5070 Ti Arena report (`examples/evals/arena-rtx5070ti-v324.json`) into the npm release.

## [324.0.0] - 2026-12-17

### Added — Adversarial Eval & Verification Suite
- **6 Flagship Slash Commands (`22 -> 27` total):** Added `/eval-builder`, `/model-arena`, `/red-team`, `/trace-audit`, `/deal-desk` (`--mode buyer|seller`), and `/adr-seal`.
- **Zero-Dependency Local Eval & Model Arena Engine (`scripts/eval_runner.py`):** Runs Golden, Adversarial, and Known-Bad JSONL suites against local Ollama models with deterministic S04, Language-Lock, and Anti-Simulation assertions plus optional Cross-Model LLM-as-Judge scoring (`judge != candidate` enforced).
- **Forensic Session Auditor & SHA-256 ADR Sealer (`scripts/trace_audit.py`):** Detects simulated Critic passes, PII/secret leaks, unverified hard claims, language drift, and cross-run context bleed; outputs Trust Score (0–100) and SHA-256 Trust Receipts.
- **Starter Enterprise Eval Pack (`examples/evals/starter-enterprise-eval.jsonl`):** 6 ready-to-run enterprise TCO, S04, anti-simulation, and red-team test cases.
- **CLI Subcommands (`bin/cli.mjs`):** Added `npx atillayalcin-ai-os eval` and `npx atillayalcin-ai-os trace-audit` with 0 npm dependencies.

## [323.0.1] - 2026-12-16

### Fixed
- **Hard Language Lock (`LANGUAGE_LOCK`):** Locked `<SYSTEM_KERNEL>`, `commands/full-audit.md`, and `agents/orchestrator.md` delegation prompts to respond 100% in the user's input language (eliminating English drift on Turkish enterprise prompts).
- **Zero-Simulation Critic Lock (`[CRITIC_UNAVAILABLE]`):** Explicitly enforced exact `subagent` IDs (`dom-b-strategist`, `dom-e-infra-sec`, `critic`) and forbade simulating/self-grading Critic passes or fabricating Trust Scores/approvals when `critic` is unreachable.
- **Advisory Zero-File Lock & Topic-Scoped `INHERITED_WISDOM`:** Blocked unrequested `.zip`/scratch file creation on advisory RFP/TCO/negotiation audits and required strict topic filtering on `.team/runs/` and ADRs to eliminate cross-topic context bleed.

## [323.0.0] - 2026-12-16

### Added
- **Adaptive Serial/Parallel Dispatch (`--serial` / `--parallel`):** Local single-GPU Ollama runs now default to sequential `DOM-B -> DOM-E` dispatch in `commands/full-audit.md` and `agents/orchestrator.md` to eliminate VRAM queue timeouts, while multi-GPU and cloud hosts support `--parallel`.
- **One-Command Ollama Optimizer (`npx atillayalcin-ai-os init-ollama`):** Safely configures `limit: { context: 32768, output: 16384 }` for Thinking models in `opencode.json` (with automatic `.bak` backup, BOM stripping, and full MCP preservation) plus optional `--pin-critic` cross-model pinning and `doctor` Thinking Cap checks.
- **Automatic `PreToolUse` PII Guardrail Hook (`scripts/pii_pretool_hook.py` & `examples/opencode.pii-hook.json`):** Zero-dependency outbound hook blocking TR IBAN, credit cards, checksum-verified TCKN, emails, phones, and custom `AIOS_PII_TERMS` before external web/MCP tool calls.
- **Field Replay Benchmark Pack (`examples/benchmarks/`):** 4 anonymized enterprise IT scenarios (HCI vs. NVMe SAN, Cloud Repatriation, SIEM RFP Vendor Squeeze, Air-Gapped Enterprise RAG TCO) with a 10-point Cross-Model Critic scoring rubric.
- **`<SYSTEM_KERNEL>` & Opt-in Adversarial Swarm Profile:** Hardware-agnostic CO-STAR + ReAct + S04 `[UNVERIFIED]` lock in `team/AGENTS.md` and opt-in `examples/opencode.adversarial-swarm.json` (`HauhauCS` sequential MoE + `Nemotron3-Nano-4B-GenRM` + optional `nvidia-nim` provider).

## [322.0.0] - 2026-12-16

### Added
- **`/full-audit` Macro Command (`commands/full-audit.md`)**: Single-command end-to-end chain executing `IntentGate -> Inherited Wisdom (.team/decisions/ADR-*.md) -> Parallel DOM-B/E Analysis -> Cross-Model Critic -> /adr-log`.
- **IntentGate & 6-Section Delegation Template (`agents/orchestrator.md`)**: Pre-flight intent verification and structured `TASK / EXPECTED_OUTCOME / INHERITED_WISDOM / CONSTRAINTS / MUST_DO / MUST_NOT_DO` contract for local 9B?12B accuracy.
- **Critic Fallback Chain (`agents/critic.md`)**: Sequential local fallback model guidance (`gemma4:12b -> qwen2.5:14b -> llama3.3:8b`) with explicit `[FALLBACK: SAME-FAMILY WARNING]` safeguard.
- **Zero-Trust PII Guardrail (`scripts/pii_guardrail.py`)**: Zero-dependency scanner/redactor for TR IBAN, credit cards, checksum-verified TCKN, emails, phones, and custom enterprise terms (`--mask`, `--strict`, `--self-test`).
- **Live `doctor` Diagnostics (`bin/cli.mjs`)**: Checks UTF-8 BOM/JSON validity in `opencode.json`, Critic model pin, and live Ollama reachability (`qwen3.5:9b`, `gemma4:12b`), plus `--offline` flag for CI.
- **Node.js-Free Windows One-Liner (`install.ps1`)**: Standalone `irm https://raw.githubusercontent.com/yalcinatilla-dev/atillayalcin-ai-os/main/install.ps1 | iex` bootstrap without requiring Node.js or Git.

## [321.0.0] — 2026-12-13

### Added
- Native **OpenCode 2.x** multi-agent team packaging: 10 agents (`orchestrator`, `critic`, `dom-a-analyst` … `dom-h-clarity`), 10 domain skills, and 21 core slash commands (including `/memory-compact`).
- Zero-dependency **Node.js CLI** (`bin/cli.mjs` + `package.json` with `publishConfig.provenance: true`) and built-in `node --test` suite (`tests/cli.test.mjs`).
- Auto-generated **VitePress-ready reference documentation** (`scripts/generate_docs.py` + `docs/`).
- Deterministic **memory & ADR compaction** script (`scripts/memory_compact.py`) with SHA-256 indexing.
- **Cross-model Critic**, **MCP server**, **read-only Automation**, and **field-test** templates under `examples/`.
- Cross-platform **GitHub Actions CI** matrix (`ubuntu-latest`, `macos-latest`, `windows-latest`).
- Open-source governance files: `LICENSE` (MIT), `SECURITY.md`, `CONTRIBUTING.md`, `THIRD_PARTY_NOTICES.md`.

### Fixed
- Upgraded all 10 agent frontmatter `permissions:` blocks to OpenCode 2.5+ V2 object syntax (`action`, `resource`, `effect`) and enabled `--copy` default on Windows for OpenCode Desktop compatibility.
