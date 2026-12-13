---
description: "[DOM-C/H] Uzun oturumu taşınabilir [ADR-LOG] ve .team/runs/ durum özetine sıkıştır."
agent: orchestrator
---

Mevcut oturumdaki tüm bağlamı, kritik kararları, doğrulanmış metrikleri ve açık aksiyonları sıfır veri kaybıyla sıkıştır:

1. **Alınan Kararlar (`[ADR-LOG]`)**: Karar başlığı, gerekçesi, reddedilen alternatifler ve etki alanı (`DOM-A..H`).
2. **Doğrulanmış Gerçekler & Kısıtlar**: Bütçe, tarih, teknik şartname, P/N veya güvenlik kısıtları (yalnızca oturumda doğrulananlar).
3. **Açık Aksiyonlar & Sahiplik**: Sıradaki 3-5 somut adım ve ilgili uzman ajan (`@dom-a-analyst` … `@dom-h-clarity`).
4. **Checkpoint Kaydı**: Kullanıcı onaylarsa özeti `.team/decisions/session-compact.md` altına kaydet ve yeni bir oturumda tek blokta geri yüklenebilir formatta sun.

$ARGUMENTS
