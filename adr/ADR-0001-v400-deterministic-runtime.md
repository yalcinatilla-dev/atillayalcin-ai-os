# ADR-0001: v400.0.0 — Prompt Kurallarından Deterministik Çalışma Zamanına Geçiş

- **Tarih:** 2026-12-26
- **Durum:** SEALED (Mühürlü)
- **Kapsam:** `DOM-A..H`, OpenCode 2.x, Google Antigravity, Yerel Ollama (RTX 5070 Ti)

## Karar
`ATILLAYALCIN_AI_OS` yönetişim kuralları (Trust & Decay, %1/%5 spot-check, Tier-0/1/2 gizlilik/TCO yönlendirmesi ve geçmiş karar bağlantıları) yalnızca LLM sistem prompt'una bırakılmak yerine kod ve yerel telemetri ile zorlanan deterministik bir çalışma zamanına yükseltildi:

1. **Canlı Bilgi Grafiği (`lib/context-graph.mjs`):** `ADR → Komut → Model Skoru → Sonuç` düğüm ve kenarlarını yerel JSON grafikte tutar; Ollama `nomic-embed-text` (varsa) veya sıfır bağımlılıklı yerel TF-IDF/cosine benzerliği ile anlamsal geri çağırma yapar.
2. **Deterministik Trust & Decay Motoru (`scripts/guardrail_engine.py` + `policies/trust_decay.json`):** 30 gün hareketsiz kalan domain puanlarını takvim bazlı `-2` düşürür; `90+` puanda `%1` spot-check, `70` altında zorunlu Cross-Model Critic (`FORCE_CROSS_MODEL_CRITIC`) uygular.
3. **Dinamik Model & TCO Yönlendirici (`lib/model-router.mjs` + `policies/routing_matrix.yaml`):** PII/ihale/şartname girdilerini otomatik **Tier-0** (sıfır bulut çıkışı, yerel Ollama) katmanına kilitler; düşük riskli kod/şablon işlerini **Tier-1**, yüksek riskli strateji veya `trust < 70` görevlerini `--mask` zorunlu **Tier-2** (Gemini Pro + Cross-Model Critic) katmanına yönlendirir.
4. **Spec-Driven Modülerlik (`GEMINI.md` + `policies/` + `skills/` + `adr/`):** Monolitik prompt şişkinliğini önleyerek yalnızca çekirdek anayasayı başta yükler, uzman becerileri ve politikaları talep üzerine devreye alır.

## Reddedilen Alternatifler
- **Ağır Harici Vektör Veritabanı (Docker/Qdrant/Chroma):** Sıfır bağımlılık ve taşınabilirlik ilkesini bozduğu için elendi; yerel JSON graf + Ollama embeddings + deterministik offline fallback seçildi.
- **Yalnızca Prompt İçi Trust Kuralları:** LLM'lerin uzun oturumlarda kuralları esnetmesi ve takvim bazlı decay hesaplayamaması nedeniyle kodla zorlanan motorla değiştirildi.

## Açık Riskler / Sonraki Adım
- `ollama pull nomic-embed-text` yerel RTX 5070 Ti üzerinde çekildiğinde vektör araması tam anlamsal modda çalışır; çekilmediğinde sistem kesintisiz olarak deterministik yerel benzerlik motoruna düşer.
