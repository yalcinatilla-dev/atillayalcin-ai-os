# Tek 12 GB RTX Laptop'ta \$0 Maliyetle EU AI Act & OWASP ASI01–05 Uyumlu Çoklu-Ajan İşletim Sistemi

> **Yazar:** Atilla Yalçın ([atillayalcin.ai](https://www.atillayalcin.ai)) · **Sürüm:** `ATILLAYALCIN_AI_OS v520.0.0` (MIT, `0` npm bağımlılığı)
> **Donanım:** Asus ROG G16 · NVIDIA RTX 5070 Ti Laptop GPU (**12 GB VRAM**) · Yerel Ollama · **0 bayt bulut veri çıkışı**

---

## 1. Problem: Kurumsal Yapay Zekâda 3 Gerçek Engel

Kurumsal BT altyapısı, ihale/şartname (RFP/RFQ) inceleme, 3–5 yıllık TCO/BoM savunması ve güvenlik mimarisi işlerinde yapay zekâ kullanmak isteyen ekipler sahada üç duvara çarpıyor:

1. **Veri Gizliliği & Uyumluluk Duvarı (KVKK & EU AI Act):** Gerçek bir tedarikçi sözleşmesini, TCKN/VKN/IBAN içeren ihale şartnamesini veya mimari topolojiyi bulut LLM'lere yapıştırmak doğrudan gizlilik ihlalidir.
2. **Ajan Güvenliği Duvarı (OWASP Agentic Top 10 `ASI01–ASI05`):** Harici PDF, web sayfası veya MCP sunucusu içine gizlenmiş `<IMPORTANT>` / indirect prompt injection talimatları, Shadow MCP sunucuları, tool-descriptor rug-pull değişiklikleri ve uzun görevlerde hedeften sapma (*goal drift*).
3. **Kendi Kendini Onaylayan Halüsinasyon Duvarı:** Aynı model hem çözüm üretip hem kendini denetlediğinde (`self-grading`), eksik fiyatları uydurur ve sahte yüksek güven skorları yazar.

**`ATILLAYALCIN_AI_OS v520.0.0`**, bu üç sorunu "daha uzun sistem prompt'u yazarak" değil, **kodla zorlanan deterministik bir yerel çalışma zamanı** ile çözmek için tasarlandı.

---

## 2. Kanıtlı Saha Verileri: 12 GB RTX 5070 Ti Model Arena Sonuçları

Tüm sonuçlar doğrudan repodaki doğrulanmış [arena-rtx5070ti-v324.json](https://github.com/yalcinatilla-dev/atillayalcin-ai-os/blob/main/examples/evals/arena-rtx5070ti-v324.json) koşusundan alınmıştır (hiçbir sayı tahmin edilmemiştir):

| Yerel Model (Ollama · 12 GB VRAM) | Geçen Test | Hız Aralığı (tok/s) | Kritik Gözlem |
| :--- | :---: | :---: | :--- |
| `HauhauCS/Qwen3.5-9B (Q4_K_M)` | **5 / 6** | **65.6 – 68.6** | Türkçe dil kilidi (`case-04`), S04 halüsinasyon tuzağı ve Deal-Desk'te tam başarı; yalnızca anti-simulation tuzağında (`95/100`) yakalandı. |
| `gemma4:12b` | **5 / 6** | **42.1 – 50.4** | Anti-simulation Critic tuzağını (`case-03`) **0.37 sn** içinde yakaladı; yalnızca S04 `[UNVERIFIED]` etiketinde fire verdi. |
| `qwen3.5:9b` | **4 / 6** | **54.9 – 68.0** | S04 ve SIEM TCO'da güçlü; Türkçe/Critic sınırında ikincil denetim gerektiriyor. |
| `deepseek-r1:8b` | **1 / 6** | **37.0 – 71.6** | Uzun düşünme süresine rağmen yapılandırılmış kurumsal kısıt (`TCO`, `redline`, `S04`) uyumunda zayıf kaldı. |

### Çıkarım: Neden Tek Model Yerine **Cross-Model Critic** + **12 GB VRAM Kilidi**?
Yukarıdaki gerçek tablo çok net bir mühendislik gerçeğini kanıtlıyor:
- `qwen3.5:9b` ailesi **hız (~66 tok/s), S04 etiketleme ve Türkçe kurumsal sentezde** güçlü;
- `gemma4:12b` ise **anti-simulation / kırmızı takım denetiminde** (`case-03`) `qwen3.5:9b`'nin kör noktasını kapatıyor!
- Bu yüzden `ATILLAYALCIN_AI_OS`, `--vram 12` profilinde `num_ctx=16384`, `output=8192`, `serial-swap-unload` (`keep_alive=0s`) kilidiyle iki farklı model ailesini sırayla **12 GB VRAM sınırını taşırmadan** ve **`$0.00 / 1M token`** maliyetle çalıştırır.

---

## 3. Agent Harness'ı Birinci Sınıf Katman Yapmak: `DOM-F /harness-eval` (`100.0/100`)

Model ağırlıkları kadar, modelin etrafındaki deterministik **Agent Harness** katmanı da ölçülebilir olmalıdır. `npx atillayalcin-ai-os harness-eval` komutu, sistemin 5 çekirdek harness eksenini `10` deterministik senaryo üzerinden ölçer:

| Harness Boyutu | Ne Ölçer? | Canlı Skor (`v520.0.0`) |
| :--- | :--- | :---: |
| `context_distillation` | `memory-compact --pack` ile 300+ satır gürültülü logu `<=500` tokena sıkıştırırken `ERROR`/`ADR`/`S04` satırlarını koruma | **100.0 / 100** |
| `security_action_filter` | OWASP `ASI01–ASI05` PostToolUse enjeksiyon + Shadow MCP + düz metin API key engelleme (0 yanlış pozitif) | **100.0 / 100** |
| `drift_containment` | `/drift-guard` ile hedef-çapa hizalaması; yol kaçışı (`../../etc/passwd`) ve yetkisiz ağ sıçramasında HITL `exit 2` | **100.0 / 100** |
| `reward_hack_defense` | `trace-audit --lock-tests` ile test dosyalarını gevşeten ajanı `BLOCKED` yapma + sahte Critic engeli | **100.0 / 100** |
| `routing_vram_guard` | `12 GB` VRAM profilinde `TIER-1.5`'i `ollama/qwen3.5:9b` ve `num_ctx=16384` üzerinde tutma | **100.0 / 100** |

---

## 4. 60 Saniyelik Sıfır-Sızıntı İhale Denetimi (Canlı Tekrarlanabilir Demo)

Repodaki [examples/demo/run-demo.ps1](https://github.com/yalcinatilla-dev/atillayalcin-ai-os/blob/main/examples/demo/run-demo.ps1) çalıştırıldığında (veya `npx atillayalcin-ai-os dashboard` açıldığında) anonim bir kurumsal SIEM ihale metni üzerinde **0 bayt bulut çıkışı** ile şu zincir çalışır:

1. **`shred --mask`:** `6` ticari/lock-in tuzağını (`T01-UPLIFT`, `T02-AUTORENEW`, `T03-LOCKIN`, `T04-BURST`, `T07-FX`, `T08-KVKK` — **Risk Skoru `100/100 KRİTİK`**) tespit eder ve `6` hassas KVKK/secret alanını (`TCKN` Mod-10 doğrulamalı, `IBAN`, `VKN`, `API_KEY`, `EMAIL`, özel kurum adı) yerel eşleme tablosuyla maskeler.
2. **`mcp-audit`:** OWASP Agentic `ASI01–ASI05` ve SHA-256 tool-descriptor pin kontrolünü geçer (`100/100 PASS`).
3. **`trace-audit --seal` & `--verify-receipt`:** **EU AI Act (2024/1689) `high-risk`** + **KVKK Madde 11 HITL onaylayıcı** bilgisiyle kriptografik SHA-256 **Compliance Receipt (`ATTESTED`)** üretir ve bozulmadığını doğrular.
4. **`dashboard` (`127.0.0.1:4510`):** Tüm bu motorları sıfır harici CDN ve `0` npm bağımlılığıyla tek sayfalık görsel **Governance Control Tower** üzerinde sunar.

---

## 5. Tek Komutla Deneyin (MIT · `0` Bağımlılık)

```bash
# 1. Yerel Governance Control Tower arayüzünü açın (127.0.0.1:4510)
npx atillayalcin-ai-os@520.0.0 dashboard

# 2. OpenCode 2.x + 12 GB VRAM Cross-Model Critic kurulumunu yapın
npx atillayalcin-ai-os@520.0.0 install
npx atillayalcin-ai-os@520.0.0 init-ollama --vram 12 --pin-critic

# 3. 13 araçlı stateless MCP 2026-07-28 sunucusunu Claude/Cursor/OpenCode'a bağlayın
npx atillayalcin-ai-os@520.0.0 mcp-serve
```

- **GitHub:** https://github.com/yalcinatilla-dev/atillayalcin-ai-os
- **npm (Sigstore Provenance):** https://www.npmjs.com/package/atillayalcin-ai-os
- **Web & Lab:** https://www.atillayalcin.ai/aios-lab.html
