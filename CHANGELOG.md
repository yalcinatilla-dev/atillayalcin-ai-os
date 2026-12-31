# Changelog

All notable changes to **ATILLAYALCIN_AI_OS** are documented in this file.

## [520.0.0] - 2026-12-31 — Zero-Dependency Local Governance Control Tower UI (`aios dashboard`)

### Added
- **Local Governance Control Tower (`lib/dashboard-server.mjs`, `npx atillayalcin-ai-os dashboard`):** Zero-dependency `node:http` visual dashboard bound strictly to `127.0.0.1` with strict CSP, zero external CDN requests, and live interactive endpoints (`/api/overview`, `/api/harness-eval`, `/api/shred`, `/api/mask`, `/api/route`, `/api/guard-output`, `/api/context-pack`).
- **1-Click MCP Server Config Snippets:** Added ready-to-copy pinned `atillayalcin-ai-os@520.0.0 mcp-serve` configuration for Claude Desktop, Cursor, OpenCode, and Google Antigravity in `README.md` and the dashboard's MCP/A2A Hub tab.
- **Cross-Version Test Runner (`scripts/run_tests.mjs`):** Guarantees identical `npm test` execution across Windows/macOS/Linux and Node.js 18/20/22/24/26.
- **Sealed Governance ADR (`adr/ADR-0005-v520-governance-dashboard.md`):** Documents localhost-only security boundaries and zero-CDN architecture of the Governance Control Tower.

## [510.0.0] - 2026-12-31 — DOM-F Agent Harness Eval & External A2A v1.0 EdDSA JWS Verification

### Added
- **DOM-F Deterministic Agent Harness Evaluator (`scripts/harness_eval.py`, `commands/harness-eval.md`, `examples/evals/v510-harness-eval.jsonl`, `cli harness-eval`):** Evaluates the full deterministic harness across 5 axes (`context_distillation`, `security_action_filter`, `drift_containment`, `reward_hack_defense`, `routing_vram_guard`), supports `--baseline` regression detection, and emits actionable `DOM-F` ACE Playbook deltas (`--emit-playbook-deltas`).
- **External A2A v1.0 EdDSA JWS Verification (`lib/a2a-cards.mjs`, `cli a2a keygen|sign|verify`):** Zero-dependency `node:crypto` Ed25519 JWS signing & verification plus `supportedInterfaces` egress domain validation strictly for **external 3rd-party A2A peers** (`internalDomBypass: true` preserves zero-latency intra-session `DOM-A..DOM-H` delegation).
- **13-Tool Stateless MCP Server (`lib/mcp-server.mjs`):** Exposes `aios_harness_eval` and `aios_a2a_verify` on `mcp-serve` (`2026-07-28`).
- **Sealed Governance ADR (`adr/ADR-0004-v510-harness-eval-and-external-a2a-jws.md`):** Seals `DOM-F` ownership for harness engineering and external-only scoping for A2A JWS verification.

## [502.0.0] - 2026-12-31 — Runtime Drift-Guard HITL Gate & Working-Memory Context Pack

### Added
- **Runtime Goal-Drift & Scope-Creep Watchdog (`scripts/drift_guard.py`, `commands/drift-guard.md`, `cli drift-guard`):** Zero-dependency `init / check / approve / status` watchdog enforcing SHA-256 Goal Anchors, allowed workspace path prefixes, forbidden topic blocks, `allow_network=false` URL checks, step budgets, and Turkish-aware semantic goal alignment with exit code `2` (`HITL_APPROVAL_REQUIRED`).
- **Working-Memory Context Pack (`scripts/memory_compact.py --pack`, `commands/memory-compact.md`, `cli memory-compact`):** Deterministic `keep / summarize / drop` observation distiller that strips ANSI escapes, deduplicates log spam, retains errors/ADRs/S04/goal-aligned lines, and enforces strict token budgets (`--max-tokens 6000`) for 12 GB VRAM `num_ctx=16384` sessions without duplicating slash commands.
- **11-Tool Stateless MCP Server & A2A Sync (`lib/mcp-server.mjs`, `lib/a2a-cards.mjs`):** Added `aios_drift_check` and `aios_context_pack` MCP tools, `runtimeDriftGuard: true`, and `/drift-guard` skill on `dom-e-infra-sec`.
- **Sealed Governance ADR (`adr/ADR-0003-v502-drift-guard-and-context-pack.md`):** Documents the runtime drift gate, `--pack` consolidation under `/memory-compact`, and keeping `/video-gen` outside the enterprise OS core.

## [501.0.0] - 2026-12-31 — Field Hardening: Stateless MCP 2026-07-28, OWASP ASI01–ASI05, VRAM Profiles & Zero-Trust Sandbox

### Added
- **OWASP Agentic `ASI01–ASI05` & SHA-256 Tool-Descriptor Pinning Auditor (`scripts/mcp_security_audit.py`, `commands/mcp-audit.md`, `cli mcp-audit`):** Audits Shadow MCP servers (`ASI02`), poisoned tool descriptions (`ASI01`), plaintext config secrets & read-only Critic boundaries (`ASI03`), SHA-256 tool-descriptor rug-pull drift & unpinned `npx` supply chains (`ASI04`), and unrestricted shell/eval directives (`ASI05`). Added as the 9th MCP tool (`aios_mcp_audit`).
- **Stateless MCP `2026-07-28` Discovery (`lib/mcp-server.mjs`):** Adds handshake-free `server/discover`, per-request `_meta` metadata parsing, and canonical `toolDescriptorHashes` while keeping `initialize` backward-compatible.
- **VRAM-Class Profiles & Ollama `num_ctx` Lock (`policies/routing_matrix.yaml`, `lib/model-router.mjs`, `bin/cli.mjs`):** Adds `12gb`, `16gb`, `24gb`, and `32gb` profiles (`init-ollama --vram 12`, `route --vram 12`, `AIOS_VRAM_GB=12`) preventing 14B/32k-context CPU spill on 12 GB RTX 5070 Ti laptops.
- **Immutable Test-Suite SHA-256 Lock (`scripts/trace_audit.py`):** Adds `--lock-tests` and `--verify-tests` to detect and block agent reward-hacking (modified, deleted, or injected test/eval files).
- **Zero-Trust Docker Sandbox (`examples/sandbox/`):** Adds non-root `Dockerfile.sandbox`, `run-sandbox.ps1`, `run-sandbox.sh`, and `README.md` with `--network none` default, `--read-only`, `--cap-drop=ALL`, and optional local Ollama bridge.
- **Sealed Governance ADR (`adr/ADR-0002-v500-v501-enterprise-hardening.md`):** Documents and seals v500/v501 decisions and rejected scope-creep items.

### Fixed
- Synced drifted `team.yaml` version (`321.0.0 -> 501.0.0`) and enforced `team.yaml` version sync inside `scripts/verify_package.py`.
- Updated `a2a/agent-cards.json` to advertise `ASI01–ASI05` coverage and `aios-mcp-audit` on `dom-e-infra-sec`.

## [500.0.0] - 2026-12-30 — Sovereign Enterprise Multi-Agent OS (EU AI Act, KVKK Art. 11, AAIF & Local TTC)

### Added — Phase 3: Enterprise Governance, Hash-Chained Telemetry & 4-Track Behavioral Evals
- **Append-Only Hash-Chained JSONL Telemetry & `(domain, model)` Isolation (`scripts/guardrail_engine.py`, `policies/trust_decay.json`):** Records every run as a SHA-256 chained event in `.team/aios_telemetry.jsonl` (`trust verify-chain`) and isolates trust scores per `(domain, model)` pair so experimental models never poison proven domain models.
- **EU AI Act (2024/1689) + KVKK Article 11 Compliance Receipt (`scripts/trace_audit.py`):** Upgrades `--seal` with EU AI Act risk tiers (`minimal|limited|high-risk`), data residency / zero-cloud-exfiltration proof, KVKK masked-field hash attestation, HITL approver verification (`--hitl-approver`), cryptographic `receipt_sha256`, and `--verify-receipt` tamper validation.
- **4-Track 2026 Behavioral Eval Engine & Suite (`scripts/eval_runner.py`, `examples/evals/v500-behavioral-eval.jsonl`):** Adds multi-turn (`turns[]`) evaluation across `state_supersession`, `injection_resistance` (OWASP `ASI01`/`ASI02`), `context_rot`, and `collaboration_tco` (`$0` local TCO frontier).
- **Enterprise MCP Tools (`lib/mcp-server.mjs`):** Adds `aios_trust_verify_chain` and `aios_compliance_seal` (8 standard MCP tools total).

### Added — Phase 2 (v410 Core): State-Aware Memory, ACE Playbooks, Local TTC & AAIF Stack
- **State-Aware Context Graph (`lib/context-graph.mjs`, `cli graph supersede`):** Adds `SUPERSEDES` / `CONTRADICTS` temporal edges, `validUntil` expiry windows, default stale-ADR filtering (`--include-superseded`), and 2-hop `ADR -> CMD -> MODEL` traversal.
- **ACE Playbook Delta Curator (`lib/playbook-curator.mjs`, `cli playbook`):** Maintains itemized per-domain playbooks (`.team/playbooks/<DOM>.json`) with cosine-deduplicated delta merges, `helpful`/`harmful` auto-retirement, and KV-cache-friendly prompt rendering.
- **Tier-1.5 Local Test-Time Compute & 16 GB VRAM Scheduler (`lib/model-router.mjs`, `policies/routing_matrix.yaml`):** Adds `$0` local deep reasoning (`--local-ttc`, `--ttc low|medium|high`), `listwiseMerge` (`rollouts=3`), and `serial-swap-unload` (`keep_alive=0s`) scheduling tuned for single-GPU RTX 5070 Ti hosts.
- **Linux Foundation AAIF Interoperability (`lib/mcp-server.mjs`, `lib/a2a-cards.mjs`, `a2a/agent-cards.json`, `AGENTS.md`):** Zero-dependency stdio MCP server (`mcp-serve`, `2026-07-28` spec), A2A `a2a/1.0` Agent Cards for all 10 specialists (`promptExposure: none`), and AAIF-standard root `AGENTS.md`.

### Added & Hardened — Phase 1 (v401 Core): Policy SSOT, Mod-10 TCKN/Secrets & OWASP ASI01/ASI02
- **Single-Source Policy-Driven Model Router (`lib/model-router.mjs` + `policies/routing_matrix.yaml`):** Zero-dependency YAML loader removes hardcoded JS routing rules and supports `--routing-policy <path>`.
- **Mod-10 TCKN Checksum & Secret Masking (`lib/kvkk-masker.mjs`, `scripts/pii_guardrail.py`):** Validates unlabeled 11-digit Turkish TCKN checksums (0 false positives on 11-digit SKUs), keeps labeled `TCKN:` typo-resilient, and redacts PEM private keys, JWTs, Bearer tokens, and cloud/LLM/Git API keys — auto-locking secrets to Tier-0.
- **OWASP Agentic `ASI01`/`ASI02` Guards (`scripts/posttool_injection_guard.py`, `policies/mcp_allowlist.json`, `scripts/pii_pretool_hook.py`):** Blocks EN/TR indirect prompt injections, MCP `<IMPORTANT>` tool poisoning, Base64/Unicode stego (`guard-output` / `PostToolUse`), Shadow MCP servers, and blocked egress domains.
- **Single-Source Version Sync & CI Verification (`scripts/verify_package.py`, `bin/cli.mjs`, `lib/antigravity-bridge.mjs`):** Dynamically reads `package.json` version and verifies cross-file sync, balanced README fences, and 24/24 unit tests + 6/6 Python self-tests.

## [400.0.1] - 2026-12-26 — npm README & Clean Tarball Packaging
### Changed
- Updated `README.md` to reflect `v400.0.0` (4 Deterministic Runtime pillars, 28 core slash commands, 39 Google Antigravity managed items).
- Added `.npmignore` to exclude Python `__pycache__/` and `*.pyc` artifacts from published npm tarballs.

## [400.0.0] - 2026-12-26 — Autonomous & Verifiable Deterministic Runtime
### Added
- **Dynamic Context Graph (`lib/context-graph.mjs`, `cli graph`):** Links `ADR -> Command -> Model Score -> Outcome` and Drive Knowledge Pool chats with local Ollama `nomic-embed-text` embeddings + zero-dependency Turkish-aware cosine fallback.
- **Deterministic Trust & Decay Engine (`scripts/guardrail_engine.py`, `policies/trust_decay.json`, `cli trust`):** Enforces 1% spot-check (>=90), 5% standard audit (70-89), mandatory Cross-Model Critic (<70), and automatic 30-day `-2` calendar inactivity decay.
- **Dynamic Model & TCO Router (`lib/model-router.mjs`, `policies/routing_matrix.yaml`, `cli route`):** Automatic Tier-0 (Zero-Exfiltration local Ollama on PII/KVKK/tender inputs), Tier-1 (fast local `$0` TCO), and Tier-2 (Gemini Pro + local `gemma4:12b` Critic with mandatory `--mask`).
- **Google Antigravity Native Bridge (`lib/antigravity-bridge.mjs`, `cli install-antigravity`):** Installs `aios-sovereign-kernel.md` + 38 namespaced `aios-*` skills into `~/.gemini/config` or `--workspace`.
- **Local Drive Knowledge Pool (`lib/knowledge-pool.mjs`, `commands/kb-search.md`, `cli kb`):** 16-parallel local search across `00 - Gemini Tum Sohbetler Indeksi.md` + `Sohbet_Arsivi/` with `--tail` and `--mask`.
- **Spec-Driven Modularity:** Compact root `GEMINI.md`, `policies/`, and sealed `adr/ADR-0001-v400-deterministic-runtime.md`.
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

