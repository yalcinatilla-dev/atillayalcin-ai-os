# Changelog

All notable changes to **ATILLAYALCIN_AI_OS** are documented in this file.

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
