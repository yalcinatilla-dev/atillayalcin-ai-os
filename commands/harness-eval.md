---
description: "[DOM-F] Agent Harness katmanını (context pack, güvenlik filtresi, drift-guard, reward-hack kilidi, VRAM yönlendirme) deterministik benchmark ile ölç ve iyileştir."
agent: dom-f-ai-eng
---
Agent Harness katmanını birinci sınıf mühendislik bileşeni olarak ölç, regresyonları yakala ve başarısız boyutları `DOM-F` ACE Playbook delta kurallarına dönüştür (`scripts/harness_eval.py` + `examples/evals/v510-harness-eval.jsonl`):

1. **Deterministik Harness Benchmark Çalıştır:**
   - `npx atillayalcin-ai-os harness-eval --json [--baseline .team/harness-baseline.json] [--out .team/harness-scorecard.json]`
2. **Ölçülen 5 Harness Boyutu:**
   - `context_distillation`: `memory_compact.py --pack` sıkıştırma oranı + `ERROR`/`ADR`/`S04` sinyal koruma.
   - `security_action_filter`: OWASP `ASI01–ASI05` PostToolUse / MCP Audit bloklama + sıfır yanlış pozitif.
   - `drift_containment`: `drift_guard.py` hedef-çapa hizalaması ve sapmada HITL durdurma.
   - `reward_hack_defense`: `trace_audit.py` değişmez test SHA-256 kilidi ve Anti-Simulation engeli.
   - `routing_vram_guard`: `lib/model-router.mjs` 12 GB VRAM `num_ctx=16384` ve `Tier-0`/`Tier-1.5` uyumu.
3. **İyileştirme Döngüsü (`--emit-playbook-deltas`):**
   - Puanı `100` altında kalan boyutlar için `--emit-playbook-deltas .team/playbooks` ile `DOM-F` ACE Playbook delta kurallarını üret ve tekrar benchmark koş.

$ARGUMENTS
