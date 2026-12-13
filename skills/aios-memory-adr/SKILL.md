---
name: aios-memory-adr
description: "Proje içi kalıcı bellek (.team/memory/), atomik run checkpoint (.team/runs/) ve taşınabilir /adr-log (.team/decisions/) protokolü."
---

# Skill: `aios-memory-adr` — Bellek, Checkpoint ve `/adr-log` Protokolü

## Dizin Yapısı (Proje Kökü)
- `.team/.gitignore` — İçeriği `*`; çalışma dosyaları Git geçmişine karışmaz.
- `.team/memory/context.md` — Proje bazlı kalıcı kararlar, kısıtlar ve terimler.
- `.team/decisions/ADR-NNN.md` — `/adr-log` ile üretilen numaralı karar kayıtları.
- `.team/runs/` — Atomik, append-only görev ve `sha256` onay kayıtları.

## Yardımcı Komutlar (`scripts/run_state.py`)
```bash
python3 <config-root>/skills/aios-memory-adr/run_state.py status
python3 <config-root>/skills/aios-memory-adr/run_state.py start-run --profile full-decision --stage route
python3 <config-root>/skills/aios-memory-adr/run_state.py start-task --run <id> --task <task-id> --stage analyze --agent dom-e-infra-sec
python3 <config-root>/skills/aios-memory-adr/run_state.py finish-task --run <id> --task <task-id> --status completed --artifact .team/02-analysis.md --evidence "checks passed"
python3 <config-root>/skills/aios-memory-adr/run_state.py approve --run <id> --stage synthesize --artifact .team/04-decision.md --by atilla
python3 <config-root>/skills/aios-memory-adr/run_state.py record-adr --topic "Konu" --decision "Karar" --rationale "Gerekçe" --rejected "Elenenler" --risks "Açık riskler"
```

## `/adr-log` Çıktı Formatı
```markdown
[ADR-LOG | YYYY-MM-DD | Konu]
- **Karar:** Seçilen mimari veya stratejik yön.
- **Gerekçe:** Temel teknik/ticari dayanak (TCO, ROI, Risk).
- **Reddedilen Alternatifler & Sebebi:** Elenen seçenekler.
- **Açık Riskler / Sonraki Adım:** İzlenmesi gereken kritik eşik.
```
