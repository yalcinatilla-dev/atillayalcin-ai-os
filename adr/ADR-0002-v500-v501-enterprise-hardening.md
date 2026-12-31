# ADR-0002: v500.0.0 & v501.0.0 — Kurumsal Uyumluluk, Stateless MCP `2026-07-28`, OWASP ASI01–ASI05 & VRAM-Sınıfı Sertleştirme

- **Tarih:** 2026-12-31
- **Durum:** SEALED (Mühürlü)
- **Kapsam:** `DOM-A..H`, `lib/mcp-server.mjs`, `lib/model-router.mjs`, `scripts/mcp_security_audit.py`, `scripts/trace_audit.py`, `examples/sandbox/`, `policies/`

## Karar
`ATILLAYALCIN_AI_OS` çalışma zamanı, kurumsal denetim (`v500.0.0`) ve saha sertleştirme (`v501.0.0`) katmanlarıyla sıfır dış çalışma-zamanı bağımlılığını koruyarak 6 temel eksende güçlendirildi:

1. **MCP `2026-07-28` Stateless Uyum & Tool Descriptor Pinning (`lib/mcp-server.mjs`):** Geriye dönük `initialize` desteği korunarak handshake gerektirmeyen `server/discover` metodu, istek bazlı `_meta` (`io.modelcontextprotocol/protocolVersion`, `clientInfo`) ayrıştırması ve kanonik SHA-256 `toolDescriptorHashes` eklendi.
2. **OWASP Agentic Top 10 `ASI01–ASI05` Denetçisi (`scripts/mcp_security_audit.py` + `commands/mcp-audit.md` + `policies/mcp_allowlist.json`):** Mevcut `ASI01`/`ASI02` korumalarına ek olarak `ASI03` (düz metin secret & `critic.md` `edit: deny` sınırı), `ASI04` (SHA-256 tool-descriptor rug-pull tespiti ve sürüm sabitlenmemiş `npx` denetimi) ve `ASI05` (kısıtsız shell/eval engeli) deterministik olarak kodlandı; `aios_mcp_audit` 9. standart MCP aracı olarak sunuldu.
3. **Zero-Trust Docker Sandbox (`examples/sandbox/`):** Ajan araç/kod yürütmesi için varsayılan `--network none`, `--read-only`, `--cap-drop=ALL`, `no-new-privileges`, UID `10001` ve opsiyonel yerel Ollama köprüsü (`-AllowOllama` / `--allow-ollama`) içeren hazır Windows/Linux başlatıcıları eklendi.
4. **Reward-Hacking Koruması — Değişmez Test Kilidi (`scripts/trace_audit.py`):** Otonom kodlama ajanlarının test/eval dosyalarını gevşetip sahte yeşil sonuç üretmesini önlemek için `--lock-tests` ve `--verify-tests` (SHA-256 kilidi; değişiklik/silme/ekleme tespitinde `BLOCKED` ve çıkış kodu `2`) eklendi.
5. **VRAM-Sınıfı Model & `num_ctx` Kilidi (`policies/routing_matrix.yaml`, `lib/model-router.mjs`, `bin/cli.mjs`):** Tek sabit `16 GB` varsayımı yerine `12gb`, `16gb`, `24gb`, `32gb` donanım profilleri tanımlandı; `--vram 12` (RTX 5070 Ti Laptop 12 GB VRAM) seçildiğinde `num_ctx=16384`, `output=8192`, `ollama/qwen3.5:9b` ve `serial-swap-unload` (`keep_alive=0s`) otomatik uygulanır.
6. **Tek Kaynak Sürüm Hijyeni (`team.yaml` + `scripts/verify_package.py`):** `team.yaml` sürüm kayması (`321.0.0`) giderildi ve CI paket doğrulamasına zorunlu `team.yaml` sürüm senkron kontrolü eklendi.

## Reddedilen / Ertelenen Alternatifler
- **Video/Medya Hattı (LTX-2.5 / bulut video MCP) Çekirdeğe Alma:** AI_OS sıfır-bağımlılık kurumsal yönetişim çekirdeğidir; medya üretimi 12 GB VRAM ile çakıştığı ve ayrı stüdyo reposunda yaşadığı için çekirdek dışında bırakıldı.
- **DeLM Paralel Bağlam (Tek GPU Serial Modda):** Tek GPU yerel Ollama'da `--serial` zorunluluğu nedeniyle merkeziyetsiz paralel kuyruk getirisi olmadığından çoklu-GPU/bulut swarm fazına (`v600+`) ertelendi.
- **Lokal DOM Ajanları Arasında Zorunlu A2A JWS İmzası:** Aynı oturumdaki iç DOM delegasyonunda gereksiz gecikme yaratacağından harici 3. parti A2A ajan fazına (`v510`) ayrıldı.

## Doğrulama Kriterleri
- `npm test` tüm birim/entegrasyon testleri (%100 yeşil, `tests/v501-hardening.test.mjs` dahil).
- `python scripts/verify_package.py` (7/7 Python self-test, 29 slash komutu, tek-kaynak sürüm senkronu).
- `node --check bin/cli.mjs` ve `python scripts/generate_docs.py --check`.
