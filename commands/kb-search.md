---
description: "[DOM-A/H] Yerel Google Drive Gemini Bilgi Havuzunda (00 - Gemini Tum Sohbetler Indeksi + Sohbet_Arsivi) KVKK-guvenli arama ve gecmis baglam cekme."
agent: orchestrator
---

Yerel Google Drive Gemini Bilgi Havuzunda (`G:\Drive'ım\Gemini` veya `AIOS_KB_PATH`) ilgili geçmiş sohbetleri ve kararları ara, yalnızca mevcut görevle doğrudan ilişkili bağlamı `INHERITED_WISDOM` olarak çek:

1. **Havuz Durumu & Arama**:
   - Önce havuzda arama yap:
     - **Bulut modeli aktifse (KVKK Zorunlu):** `npx atillayalcin-ai-os kb search "<sorgu>" --limit 8 --mask`
     - **Yerel Ollama (`ollama/*`) aktifse:** `npx atillayalcin-ai-os kb search "<sorgu>" --limit 8`
2. **Hedefli Sohbet Okuma**:
   - Yalnızca en alakalı 1-2 sohbetin son turlarını veya ilgili bölümünü oku:
     - `npx atillayalcin-ai-os kb read <8-karakter-ID> --tail 10 [--mask]`
3. **Kesin Konu İzolasyonu (`STRICT TOPIC ISOLATION`)**:
   - Mevcut görevle ilgisiz kişisel sohbetleri (sağlık, aile, başka projeler) kesinlikle dışarıda bırak.
   - Çekilen her bilgiyi **sohbet başlığı, tarih ve 8 karakterlik ID** (örn. `[ea1c75ea]`) ile kaynak göster; arşivde yer almayan hiçbir detayı uydurma (Zero-Trust S04).
4. **Çıktı**:
   - Bulunan en alakalı sohbetleri tablo halinde özetle (ID, Tarih, Tur, Başlık, Temel Karar/Bulgu) ve aktif oturuma taşınacak en fazla 3 maddelik `INHERITED_WISDOM` özetini sun.

$ARGUMENTS
