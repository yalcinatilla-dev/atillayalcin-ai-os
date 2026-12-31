---
description: "[DOM-C/H] Uzun oturumu [ADR-LOG] / .team/runs/ özetine sıkıştır veya şişen log/araç çıktılarını --pack ile token bütçesine sığdır."
agent: orchestrator
---

Mevcut oturumdaki bağlamı veya çalışma anında şişen araç/log çıktılarını sıfır kritik veri kaybıyla sıkıştır:

### Mod A — Oturum-İçi Bağlam Paketleme (`--pack`, 12 GB VRAM `num_ctx=16384` Dostu)
Büyük terminal logları, test çıktıları veya uzun belgeler bağlam penceresini taşırıyorsa deterministik `keep / summarize / drop` sıkıştırıcısını çalıştır (`scripts/memory_compact.py`):
```bash
npx atillayalcin-ai-os memory-compact --pack <dosya1> [dosya2] --max-tokens 6000 --goal "<aktif görev>" [--out .team/context-pack.md]
```
- Hata satırlarını (`ERROR`, `FAIL`, `BLOCKED`, `ADR-`, `S04`, `[UNVERIFIED]`) ve aktif hedefle eşleşen satırları korur; tekrarlı gürültü ve ANSI kodlarını düşürerek katı token bütçesine sığdırır.

### Mod B — Oturum-Arası Bellek & Karar Sıkıştırma
1. **Alınan Kararlar (`[ADR-LOG]`)**: Karar başlığı, gerekçesi, reddedilen alternatifler ve etki alanı (`DOM-A..H`).
2. **Doğrulanmış Gerçekler & Kısıtlar**: Bütçe, tarih, teknik şartname, P/N veya güvenlik kısıtları (yalnızca oturumda doğrulananlar).
3. **Açık Aksiyonlar & Sahiplik**: Sıradaki 3–5 somut adım ve ilgili uzman ajan (`@dom-a-analyst` … `@dom-h-clarity`).
4. **Checkpoint & Arşiv İndeksi**: Kullanıcı onaylarsa özeti `.team/decisions/session-compact.md` altına kaydet ve `npx atillayalcin-ai-os memory-compact --team-dir .team --keep 10` ile `COMPACT_INDEX.md` indeksini güncelle.

$ARGUMENTS
