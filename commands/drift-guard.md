---
description: "[DOM-E] Uzun görevlerde hedef-çapa (goal anchor), kapsam kayması, yol/ağ ihlali ve adım bütçesi denetimi; sapmada zorunlu HITL onay kapısı tetikler."
agent: dom-e-infra-sec
---
Çok adımlı veya otonom görevlerde hedeften sapmayı (goal drift) ve kapsam kaymasını deterministik olarak durdur (`scripts/drift_guard.py`):

1. **Görev Başında Hedef Çapası Kilitle (`init`):**
   - `npx atillayalcin-ai-os drift-guard init --goal "<ana görev>" --allowed-paths "src,tests,policies" --forbidden-topics "<yasak konular>" --max-steps 15`
   - Varsayılan ağ politikası kapalıdır (`allow_network=false`); harici URL/API sıçramaları otomatik durdurulur.
2. **Kritik Adımlarda Sapma Kontrolü (`check`):**
   - `npx atillayalcin-ai-os drift-guard check --action "<mevcut adım/plan>" --paths "<dokunulan dosyalar>" --json`
   - **Denetlenen 5 Vektör:** `STEP_BUDGET_EXCEEDED`, `SCOPE_PATH_ESCAPE`, `FORBIDDEN_SCOPE_DRIFT`, `UNAUTHORIZED_NETWORK_JUMP` ve Türkçe-uyumlu kosinüs tabanlı `GOAL_SEMANTIC_DRIFT`.
   - Çıkış kodu **`2` (`HITL_APPROVAL_REQUIRED`)** döndüğünde ajan yürütmeyi derhal durdurur ve kullanıcıdan açık onay ister.
3. **İnsan Onayıyla Devam (`approve`):**
   - Yalnızca kullanıcı onay verdikten sonra `npx atillayalcin-ai-os drift-guard approve --approver "<isim>" [--extend-steps 10] [--add-paths "..."]` ile denetlenebilir SHA-256 onay kaydı düşülür.

$ARGUMENTS
