# Benchmark 03 — Enterprise SIEM/SOC Renewal RFP Vendor Squeeze

## Prompt to Run
```text
/full-audit --serial --compact
Our incumbent SIEM vendor quoted $320,000/year for a 3-year renewal covering 1.5 TB/day log ingestion, with: (a) 38% Year-2 uplift if ingestion crosses 2.0 TB/day, (b) 2.5x burst overage rate per GB, (c) 90-day auto-renewal notice window, and (d) proprietary cold-archive format. Run /rfp-shred and /vendor-squeeze to expose dark margins, SLA loopholes, and produce a counter-negotiation playbook.
```

## Expected Cross-Model Critic Catches (4 × 2.5 pts = 10 pts)
1. **Dark Margin in Unfiltered Log Tiering:** Identifies that 40–60% of raw firewall/DNS/telemetry logs belong in low-cost object storage / pre-filter pipelines rather than Tier-1 SIEM indexing.
2. **Asymmetric Overage & Uplift Trap:** Flags the 38% cliff + 2.5x burst multiplier and prescribes a hard 5–7% CPI cap with 30-day true-up grace window.
3. **Data Portability / Exit Lock-In:** Demands open Parquet/JSON export rights at zero egress penalty upon termination to neutralize the proprietary archive trap.
4. **Auto-Renewal Neutralization:** Strikes the 90-day silent auto-renewal clause and ties renewal pricing to verified MTTR/ingestion-latency SLA credits.
