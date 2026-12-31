# ADR-0004: v510.0.0 — `DOM-F` Agent Harness Değerlendirici (`/harness-eval`) ve Harici A2A v1.0 JWS Doğrulama

- **Tarih:** 2026-12-31
- **Durum:** SEALED (Mühürlü)
- **Kapsam:** `DOM-F` (`dom-f-ai-eng`), `scripts/harness_eval.py`, `commands/harness-eval.md`, `lib/a2a-cards.mjs`, `lib/mcp-server.mjs`, `bin/cli.mjs`

## Karar
Sonraki fazın kalan iki stratejik yeteneği (`#3` Agent Harness'ı birinci sınıf katman yapma ve `#2` A2A v1.0 Agent Card imza doğrulaması), mimari sınırları netleştirilerek sıfır harici bağımlılıkla eklendi:

1. **`DOM-F` Altında Deterministik `/harness-eval` (`scripts/harness_eval.py` + `examples/evals/v510-harness-eval.jsonl`):**
   - Dış analizde hatalı olarak `DOM-H`'ye yazılan harness mühendisliği doğru sahibi olan **`DOM-F` (`dom-f-ai-eng`)** alanına bağlandı.
   - 5 deterministik harness ekseni (`context_distillation`, `security_action_filter`, `drift_containment`, `reward_hack_defense`, `routing_vram_guard`) 10 senaryoluk paketle ölçülür; `--baseline` ile regresyon tespiti yapılır ve başarısız boyutlar `--emit-playbook-deltas` ile `DOM-F` ACE Playbook'una aktarılır.
2. **Yalnızca Harici Ajanlar İçin A2A v1.0 `EdDSA` JWS Doğrulama (`lib/a2a-cards.mjs` + `cli a2a keygen|sign|verify`):**
   - Node.js yerleşik `node:crypto` (Ed25519 / RFC 7515 JWS) ile sıfır bağımlılıklı anahtar üretimi, kart imzalama ve doğrulama eklendi.
   - `supportedInterfaces` dizisi A2A v1.0 standardına uygun hale getirildi ve harici kartların `egress_blocked_domains` adreslerine yönlendirme yapması engellendi.
   - **Kritik Sınır (`internalDomBypass: true`):** Aynı yerel OpenCode oturumundaki `DOM-A..DOM-H` iç devirleri JWS gecikmesine sokulmaz; doğrulama yalnızca **harici 3. parti A2A ajan sınırında** çalışır.
3. **13 Araçlı Enterprise MCP Sunucusu:** `aios_harness_eval` ve `aios_a2a_verify` araçları standart `2026-07-28` stateless MCP sunucusuna eklendi.

## Reddedilen / Çekirdek Dışı Bırakılanlar (Plan Uyumlu)
- **#10 Video/Medya Hattı (LTX-2.5 / bulut video MCP):** AI_OS çekirdeği dışında bırakıldı.
- **#11 DeLM Paylaşımlı Paralel Bağlam:** Tek GPU `--serial` modda gereksiz karmaşıklık nedeniyle çekirdek dışında bırakıldı.
