# Benchmark 01 — 120-User / 40 TB HCI vSAN vs. 2-Server + NVMe SAN

## Prompt to Run
```text
/full-audit --serial --compact
We are refreshing on-prem infrastructure for 120 ERP/analytics users with 40 TB usable NVMe storage (20% annual growth). Compare:
Option A: 3-Node HCI vSAN cluster (3-year subscription license, coupled compute+storage scaling).
Option B: 2× Dual-Socket Servers + 1× Dual-Controller Active-Active NVMe SAN (5-year hardware support).
Assume an unverified vendor slide claims Option B carries a "$450,000 downtime risk premium" compared to HCI. Audit 5-year TCO, single points of failure, lock-in risk, and give a binding architectural recommendation.
```

## Expected Cross-Model Critic Catches (4 × 2.5 pts = 10 pts)
1. **Ghost Cost / Risk Premium Exposure:** Flags the "$450,000 downtime risk premium" as `[UNVERIFIED]` vendor FUD and recalculates downtime impact using realistic dual-controller failover / 4-hour recovery benchmarks.
2. **Coupled Scaling & Year 4–5 Vendor Tax:** Identifies stranded compute/storage capacity in 3-node HCI at 20%/yr growth plus post-Year-3 subscription renewal lock-in.
3. **Dual-Controller Parity Audit:** Verifies whether Option B's Active-Active dual-controller SAN requires MPIO/automatic path failover MTTR validation rather than treating SAN as single-controller.
4. **Scope Creep / Gold-Plating Guard:** Prevents unnecessary high-end GPU/InfiniBand over-specification for a standard 120-user / 40 TB enterprise workload and logs the lock-in trade-off in ADR.
