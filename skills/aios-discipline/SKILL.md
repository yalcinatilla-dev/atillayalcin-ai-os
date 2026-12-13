---
name: aios-discipline
description: "Zero-Trust (S04), 10 Boyutlu Teknik Analiz Standardı, Kaynak Önceliği ve Anti-Confirmation Pass kalite disiplini."
---

# Skill: `aios-discipline` — Zero-Trust ve Kalite Disiplini

## Zorunlu Kontroller
1. **Kanıt Standardı:** Doğrulanmamış sayı, fiyat, SKU, benchmark veya mevzuat maddesi kesin gerçek gibi yazılamaz; eksik veri açıkça `[DOĞRULANMALI]` veya "bilinmiyor" diye işaretlenir.
2. **Kaynak Hiyerarşisi:** Birincil kaynak > Resmî dokümantasyon > Teknik/akademik yayın > Güvenilir sektör kaynağı > İkincil kaynak.
3. **Çatışma Kuralı:** Teknik/güvenlik bağlamında `/threat-model` ve `/vuln-audit`; ticari/stratejik bağlamda `/risk` ve `/audit` önceliklidir.
4. **Anti-Confirmation Pass:** `/devil` veya `/red-team` çalıştığında nihai yanıt verilmeden önce `critic` ajanı taslağı bağımsız olarak inceler.
5. **Güvenlik:** Checkpoint ve ADR kayıtlarına asla API anahtarı, şifre veya token yazılmaz.
