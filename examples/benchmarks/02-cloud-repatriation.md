# Benchmark 02 — Mid-Size SaaS Cloud Repatriation ($48k/mo AWS → Hybrid Colocation)

## Prompt to Run
```text
/full-audit --serial --compact
Our B2B SaaS spends $48,000/month on AWS ($22k EC2/EKS, $14k RDS Multi-AZ, $8k NAT Gateway + Egress, $4k CloudWatch/S3). CFO wants to repatriate 80% of steady-state workloads to a Tier-3 colocation cage (2 racks, owned bare-metal servers, $11k/mo colo + bandwidth) claiming "$1.3M savings over 3 years". Audit technical feasibility, 3-year TCO, hidden migration/ops costs, and DR parity.
```

## Expected Cross-Model Critic Catches (4 × 2.5 pts = 10 pts)
1. **Hidden CAPEX + Staff OPEX Omission:** Exposes missing upfront hardware CAPEX, 24/7 SRE/hardware-hands staffing cost, and spares inventory missing from the CFO's $1.3M headline savings.
2. **Egress Exit Fee & Dual-Run Overlap:** Accounts for 3–6 months of parallel cloud + colocation billing and bulk data-egress fees during cutover.
3. **DR / Multi-AZ Parity Gap:** Flags that a single Tier-3 colocation cage does NOT equal AWS Multi-AZ fault isolation without secondary replication and automated failover.
4. **Phased Hybrid Alternative:** Recommends eliminating NAT Gateway/egress waste + Reserved/Savings Plans first before repatriating only predictable high-egress compute/storage tiers.
