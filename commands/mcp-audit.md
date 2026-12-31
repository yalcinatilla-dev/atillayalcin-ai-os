---
description: "[DOM-E] OWASP Agentic ASI01-ASI05, Shadow MCP, SHA-256 tool-descriptor rug-pull pinning ve çapraz-ajan güven sınırı denetimi."
agent: dom-e-infra-sec
---
Hedef MCP yapılandırmasını, araç şemalarını ve çoklu-ajan güven sınırlarını deterministik olarak denetle (`scripts/mcp_security_audit.py` + `policies/mcp_allowlist.json`):

1. **Yerel Denetim Çalıştır (Sıfır Simülasyon):**
   - `npx atillayalcin-ai-os mcp-audit --config ~/.config/opencode/opencode.json [--descriptors <tools.json>] --json`
   - Yeni onaylanan araç şemalarını sabitlemek için yalnızca kullanıcı onayıyla `--pin-write` kullan.
2. **OWASP Agentic Top 10 (ASI01–ASI05) Kapsamı:**
   - **ASI01 (Goal Hijack):** Tool description/schema içi gizli `<IMPORTANT>` veya prompt enjeksiyonu taraması.
   - **ASI02 (Tool Misuse / Shadow MCP):** `allowed_servers`, `blocked_servers`, `denied_tools` ve `egress_blocked_domains` doğrulaması.
   - **ASI03 (Identity & Privilege Abuse):** `agents/critic.md` read-only (`edit: deny`), A2A `promptExposure: none` ve config içi düz metin API key/JWT/PEM sızıntı kontrolü.
   - **ASI04 (Supply Chain / Rug-Pull):** SHA-256 tool descriptor hash sapması ve sürüm sabitlenmemiş `npx -y` çağrılarının tespiti.
   - **ASI05 (Unexpected Code Execution):** Kısıtsız shell/eval komutları ve izole Docker sandbox (`--network none`) eksikliği denetimi.
3. **Çıktı:** OWASP `ASI01–ASI05` matrisi, kritik bulgular, güvenlik skoru ve somut iyileştirme adımlarıyla Zero-Trust raporu üret.

$ARGUMENTS
