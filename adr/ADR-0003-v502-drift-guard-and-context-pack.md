# ADR-0003: v502.0.0 — Runtime `/drift-guard` HITL Kapısı ve `memory-compact --pack` Bağlam Paketleyici

- **Tarih:** 2026-12-31
- **Durum:** SEALED (Mühürlü)
- **Kapsam:** `scripts/drift_guard.py`, `scripts/memory_compact.py`, `commands/drift-guard.md`, `commands/memory-compact.md`, `lib/mcp-server.mjs`, `bin/cli.mjs`

## Karar
Uzun soluklu otonom görevlerde iki gerçek saha riski (çalışma-anında hedeften sapma ve 12 GB VRAM `num_ctx=16384` bağlam taşması) sıfır harici bağımlılıkla deterministik olarak çözüldü:

1. **Runtime Goal-Drift Watchdog (`/drift-guard` — `scripts/drift_guard.py`):** Görev başında SHA-256 mühürlü bir hedef çapası (`goal`, `allowed_paths`, `forbidden_topics`, `max_steps`, `allow_network=false`) kilitler. Her adımda 5 sapma vektörünü (`STEP_BUDGET_EXCEEDED`, `SCOPE_PATH_ESCAPE`, `FORBIDDEN_SCOPE_DRIFT`, `UNAUTHORIZED_NETWORK_JUMP`, `GOAL_SEMANTIC_DRIFT`) ölçer; ihlalde `HITL_APPROVAL_REQUIRED` (çıkış kodu `2`) ile yürütmeyi durdurur ve yalnızca kriptografik `approve` kaydıyla devam eder.
2. **Oturum-İçi Bağlam Paketleyici (`memory-compact --pack` — `scripts/memory_compact.py`):** Ayrı bir `/context-pack` slash komutu açıp menüyü şişirmek yerine mevcut `/memory-compact` komutuna `keep / summarize / drop` gözlem damıtıcısı (`--pack`, `--max-tokens 6000`, `--goal`) eklendi. ANSI kodlarını ve tekrarlı gürültüyü temizler; `ERROR`/`FAIL`/`ADR-`/`S04`/`[UNVERIFIED]` ve hedefle eşleşen satırları koruyarak katı token bütçesine sığdırır.
3. **11 Araçlı Enterprise MCP Sunucusu (`lib/mcp-server.mjs`):** `aios_drift_check` ve `aios_context_pack` araçları standart `2026-07-28` stateless MCP sunucusuna eklendi.

## Reddedilen Alternatifler
- **Ayrı `/context-pack` Slash Komutu:** Mevcut `/memory-compact` ile işlevsel örtüşme yarattığı için menü hijyeni gereği tek komut altında `--pack` modu olarak birleştirildi.
- **`/video-gen` Komutunu AI_OS Çekirdeğine Eklemek:** Kurumsal yönetişim/güvenlik çekirdeğiyle kapsam çatışması ve 12 GB VRAM'de Ollama ile bellek çakışması nedeniyle çekirdek dışında tutuldu (yalnızca ilgili medya stüdyosu çalışma alanında ayrı beceri olarak konumlandırılmalıdır).
