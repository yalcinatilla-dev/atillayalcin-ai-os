# Slash Commands Reference (Auto-Generated)

> Generated automatically by `scripts/generate_docs.py` from `commands/*.md`.

| Command | Routed Agent | Description |
| :--- | :--- | :--- |
| `/adr-log` | `@orchestrator` | [DOM-C/E] Kritik kararı taşınabilir [ADR-LOG] formatında özetle ve .team/decisions/ altına kaydet. |
| `/adr-seal` | `@orchestrator` | [GOVERNANCE] Distill a session into a board-ready Architecture/Executive Decision Record (ADR) with Critic Dissent Log and SHA-256 Integrity Seal. |
| `/arch-review` | `@dom-e-infra-sec` | [DOM-E] 10 Boyutlu Teknik Analiz Filtresi ile uçtan uca mimari inceleme yap. |
| `/audit` | `@dom-b-strategist` | [DOM-B] Zero-Trust (S04) mantık, süreç ve yönetişim denetimi çalıştır. |
| `/batna-matrix` | `@dom-d-sales-rfp` | [DOM-D] Müzakere için BATNA, ZOPA, kaldıraçlar ve kırmızı çizgiler matrisi oluştur. |
| `/board-deck` | `@dom-g-exec-fin` | [DOM-G] Yönetim kurulu için karar odaklı sunum akışı ve kritik KPI anlatısı hazırla. |
| `/bom` | `@dom-b-strategist` | [DOM-B] Sahada kurulabilir, aksesuar ve lisans kalemleri dahil gerçek dünya BOM çıkar. |
| `/deal-desk` | `@orchestrator` | [COMMERCIAL] Dual-sided Enterprise Deal-Desk & TCO War-Room (--mode buyer for RFP/BoM defense, --mode seller for Enterprise Sales & Commercial Growth). |
| `/devil` | `@critic` | [DOM-A] Önerilen çözüme karşı en güçlü çürütme analizini (Anti-Confirmation Pass) çalıştır. |
| `/drift-guard` | `@dom-e-infra-sec` | [DOM-E] Uzun görevlerde hedef-çapa (goal anchor), kapsam kayması, yol/ağ ihlali ve adım bütçesi denetimi; sapmada zorunlu HITL onay kapısı tetikler. |
| `/eval-builder` | `@orchestrator` | [EVAL] Generate a runnable Eval-Driven Development (EDD) pack (Golden + Adversarial + Known-Bad cases.jsonl + rubric.md) for any agent, prompt, or workflow. |
| `/exec-deck` | `@dom-d-sales-rfp` | [DOM-D] C-Level karar vericiler için değer ve ROI odaklı sunum yapısı kur. |
| `/full-audit` | `@orchestrator` | [MACRO] Run end-to-end IntentGate -> Inherited Wisdom -> Adaptive Dom-B/E Analysis (--serial local / --parallel cloud) -> Cross-Model Critic -> /adr-log chain in one command. |
| `/gtm-play` | `@dom-g-exec-fin` | [DOM-G] Hedef segment, konumlandırma, kanal ve 90 günlük pazara giriş planı oluştur. |
| `/harness-eval` | `@dom-f-ai-eng` | [DOM-F] Agent Harness katmanını (context pack, güvenlik filtresi, drift-guard, reward-hack kilidi, VRAM yönlendirme) deterministik benchmark ile ölç ve iyileştir. |
| `/kb-search` | `@orchestrator` | [DOM-A/H] Yerel Google Drive Gemini Bilgi Havuzunda (00 - Gemini Tum Sohbetler Indeksi + Sohbet_Arsivi) KVKK-guvenli arama ve gecmis baglam cekme. |
| `/mcp-audit` | `@dom-e-infra-sec` | [DOM-E] OWASP Agentic ASI01-ASI05, Shadow MCP, SHA-256 tool-descriptor rug-pull pinning ve çapraz-ajan güven sınırı denetimi. |
| `/meddpicc` | `@dom-d-sales-rfp` | [DOM-D] Satış fırsatını MEDDPICC kriterlerine göre puanla ve eksikleri belirle. |
| `/memory-compact` | `@orchestrator` | [DOM-C/H] Uzun oturumu [ADR-LOG] / .team/runs/ özetine sıkıştır veya şişen log/araç çıktılarını --pack ile token bütçesine sığdır. |
| `/model-arena` | `@orchestrator` | [ARENA] Run head-to-head local Ollama model benchmarks against an eval suite or prompt and output a Truth-vs-Speed Scorecard. |
| `/prd` | `@dom-f-ai-eng` | [DOM-F] Problem, kapsam, kullanıcı hikayeleri ve kabul kriterleriyle PRD oluştur. |
| `/prompt-eval` | `@dom-f-ai-eng` | [DOM-F] Prompt kalitesi, kenar durumları ve değerlendirme metrikleri seti tasarla. |
| `/rag-audit` | `@dom-f-ai-eng` | [DOM-F] RAG mimarisini chunking, retrieval, rerank, grounding ve halüsinasyon yönünden denetle. |
| `/red-team` | `@orchestrator` | [ADVERSARIAL] Run a ruthless Cross-Model Devil's Advocate stress-test across 5 failure vectors (TCO/Lock-in, SPOF, Security/PII, S04 Claims, Counter-Moves). |
| `/rfp-shred` | `@dom-d-sales-rfp` | [DOM-D] RFP şartnamesini zorunlu maddeler, spec-lock tuzakları ve ticari riskler şeklinde parçala. |
| `/risk` | `@dom-a-analyst` | [DOM-A] Stratejik, ticari ve operasyonel riskleri olasılık/etki ve azaltma planıyla çıkar. |
| `/tco` | `@dom-b-strategist` | [DOM-B] 3–5 yıllık CAPEX, OPEX, lisans ve operasyon dahil TCO/ROI analizi yap. |
| `/threat-model` | `@dom-e-infra-sec` | [DOM-E] Sistemin saldırı yüzeyini ve tehdit senaryolarını STRIDE/Zero-Trust ile modelle. |
| `/trace-audit` | `@orchestrator` | [FORENSICS] Audit an agent transcript or .team/runs/ artifact for simulated Critic calls, PII leaks, S04 hallucinations, language drift, and context bleed. |
| `/tradeoff` | `@dom-b-strategist` | [DOM-B] Mimari/stratejik seçenekleri maliyet, hız, risk ve vendor lock-in ekseninde kıyasla. |
| `/zero-trust` | `@dom-e-infra-sec` | [DOM-E] Kimlik, segmentasyon, veri gizliliği ve en az yetki bazlı Zero-Trust planı üret. |
