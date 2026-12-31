<#
.SYNOPSIS
  ATILLAYALCIN_AI_OS v520.0.0 — 60-Second Zero-Exfiltration RFP Audit Demo
.DESCRIPTION
  Runs shred --mask -> mcp-audit -> trace-audit --seal -> harness-eval completely locally (0 cloud bytes).
#>
$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$SampleRfp = Join-Path $PSScriptRoot "sample-siem-rfp.txt"
$OutDir = Join-Path $RepoRoot ".team\demo-out"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$RedlineOut = Join-Path $OutDir "sample-siem-rfp.redline.md"
$MapOut = Join-Path $OutDir "sample-siem-rfp.kvkk-map.json"
$ReceiptOut = Join-Path $OutDir "sample-siem-rfp.receipt.json"

Write-Host "`n=== [1/4] Zero-Exfiltration Tender Shredder + Reversible KVKK Masking ===" -ForegroundColor Cyan
node (Join-Path $RepoRoot "bin\cli.mjs") shred $SampleRfp --mask --custom "Anadolu Veri Bilisim A.S." --out $RedlineOut --map $MapOut

Write-Host "`n=== [2/4] OWASP Agentic ASI01-ASI05 MCP Security Audit ===" -ForegroundColor Cyan
node (Join-Path $RepoRoot "bin\cli.mjs") mcp-audit

Write-Host "`n=== [3/4] EU AI Act (2024/1689) + KVKK Art. 11 Compliance Receipt Seal & Verify ===" -ForegroundColor Cyan
node (Join-Path $RepoRoot "bin\cli.mjs") trace-audit --seal $RedlineOut --risk-tier high-risk --hitl-approver "atilla.yalcin" --residency tier0-local --mask-map $MapOut --domain DOM-D --out $ReceiptOut | Out-Null
node (Join-Path $RepoRoot "bin\cli.mjs") trace-audit --verify-receipt $ReceiptOut

Write-Host "`n=== [4/4] DOM-F 5-Axis Deterministic Agent Harness Benchmark ===" -ForegroundColor Cyan
node (Join-Path $RepoRoot "bin\cli.mjs") harness-eval

Write-Host "`n[DONE] 0 cloud bytes exfiltrated. Artifacts saved in $OutDir" -ForegroundColor Green
