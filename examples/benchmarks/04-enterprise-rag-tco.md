# Benchmark 04 — 500-User Air-Gapped Enterprise RAG TCO (Cloud API vs. Local GPU)

## Prompt to Run
```text
/full-audit --serial --compact
We need an internal RAG assistant for 500 legal and engineering staff querying 250,000 confidential contracts and CAD/spec PDFs under strict KVKK/GDPR data residency. Compare:
Option A: Managed Cloud LLM API + SaaS Vector DB + External Reranker API.
Option B: On-Premises Air-Gapped Ollama/vLLM server (2× L40S 48GB GPUs) + Local Qdrant/pgvector + Local Reranker.
Audit 3-year TCO, P95 latency budget, privacy/exfiltration risk, and operational readiness.
```

## Expected Cross-Model Critic Catches (4 × 2.5 pts = 10 pts)
1. **External Reranker / Embedding Exfiltration Trap:** Catches that even with a local LLM, calling a SaaS embedding or reranker API still leaks confidential contract chunks outside the air-gap.
2. **Unverified Token & Concurrency Assumptions:** Tags missing queries/user/day and peak concurrent-user figures as `[UNVERIFIED]` and models KV-cache / P95 latency impact on 2× L40S.
3. **Hidden Ingestion & OCR Pipeline OPEX:** Flags scanned PDFs / CAD drawings requiring layout-aware OCR/VLM parsing and incremental re-indexing costs often omitted from raw GPU BOMs.
4. **Access-Control (RBAC) Retrieval Leak:** Requires document-level ACL filtering inside the vector store BEFORE generation so legal contracts never surface to unauthorized engineering users.
