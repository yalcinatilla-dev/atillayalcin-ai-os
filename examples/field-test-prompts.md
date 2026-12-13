# Field-Test Prompts (Local Ollama Orchestrator Stability Suite)

Run these 3 prompts inside OpenCode Desktop with `Orchestrator` selected to verify 2-stage routing (`DOM-A..H`), subagent delegation, and Anti-Confirmation `critic` triggers:

## Test 1 — Enterprise RFP & BoM Shredding (`DOM-D` + `DOM-B` + `critic`)
```text
/rfp-shred --compact
Müşteri 48 adet dual-socket sunucu, 500 TB NVMe SAN ve 5 yıllık VMware VCF lisansı istiyor.
Gizli kilit maddelerini, over-provisioning risklerini ve Proxmox/Ceph TCO alternatifini çıkar, ardından @critic ile varsayımları çürüt.
```

## Test 2 — Zero-Trust Architecture & Threat Model (`DOM-E` + `critic`)
```text
/threat-model --compact
Kurum içi Ollama + OpenCode 2.x çoklu ajan kurulumunda PII sızıntısı, prompt injection ve shell izin risklerini STRIDE ile analiz et ve /adr-log çıktısı üret.
```

## Test 3 — Session Compaction (`DOM-C/H`)
```text
/memory-compact
Bu oturumdaki tüm kararları, reddedilen alternatifleri ve açık aksiyonları taşınabilir [ADR-LOG] özetine sıkıştır.
```
