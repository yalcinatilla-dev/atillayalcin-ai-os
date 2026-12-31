# ADR-0005: v520.0.0 — Sıfır Bağımlılıklı Lokal Governance Control Tower (`aios dashboard`)

- **Tarih:** 2026-12-31
- **Durum:** SEALED (Mühürlü)
- **Kapsam:** `lib/dashboard-server.mjs`, `bin/cli.mjs`, `README.md`, `tests/v520-dashboard.test.mjs`

## Karar
`ATILLAYALCIN_AI_OS` motorunun tüm kurumsal yönetişim, güvenlik ve gizlilik yeteneklerini 10 saniyede görsel ve etkileşimli olarak deneyimleyebilmek için sıfır harici bağımlılıkla çalışan yerel bir **Governance Control Tower (`npx atillayalcin-ai-os dashboard`)** eklendi:

1. **Sıfır Dış Bağımlılık & Sıfır CDN:** Node.js yerleşik `node:http` modülü ve tek dosya içi saf HTML/CSS/SVG/JS kullanır; harici font, script veya analitik isteği yapmaz (`Content-Security-Policy: default-src 'self' 'unsafe-inline'; connect-src 'self'`).
2. **Katı Yerel Bağlanma (`127.0.0.1`):** Sunucu yalnızca loopback arayüzüne (`127.0.0.1`) bağlanır ve `512 KB` gövde boyutu sınırıyla yerel Zero-Exfiltration ilkesini korur.
3. **Canlı Deterministik API'ler:** Arayüzdeki tüm veriler ve laboratuvarlar sahte veri olmadan doğrudan gerçek çekirdek modülleri çağırır (`/api/overview`, `/api/harness-eval`, `/api/shred`, `/api/mask`, `/api/route`, `/api/guard-output`, `/api/context-pack`).

## Reddedilen Alternatifler
- **React / Next.js / Vite Bundle:** `0 npm dependencies` anayasasını ve anında `npx` taşınabilirliğini bozduğu için elendi.
- **Harici Cloud Hosted Demo:** İhale/KVKK verilerinin dışarı çıkmaması (Tier-0 Zero-Exfiltration) ilkesiyle çeliştiği için tamamen lokal `127.0.0.1` modeli seçildi.
