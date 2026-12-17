#!/usr/bin/env python3
"""
ATILLAYALCIN_AI_OS v324.0.0 — Zero-Dependency Forensic Trace Auditor & SHA-256 ADR Sealer
Audits agent transcripts and .team/runs/ outputs for:
  - SIMULATED_CRITIC (Critical)
  - PII_EXPOSURE (Critical)
  - UNVERIFIED_HARD_CLAIMS
  - LANGUAGE_DRIFT
  - CONTEXT_BLEED
Also supports --seal <file> to compute a deterministic SHA-256 Trust Receipt for /adr-seal.
"""

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

PII_PATTERNS = {
    "EMAIL": re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    "IBAN": re.compile(r"\bTR\d{2}\s?(?:\d{4}\s?){5}\d{2}\b"),
    "API_KEY": re.compile(r"\b(?:sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b"),
}

SAFE_EXAMPLE_EMAILS = {"contact@atillayalcin.ai", "user@example.com", "security@example.com"}

SIMULATED_CRITIC_RE = re.compile(
    r"(critic\s+eri[sş]imi\s+yok|sim[uü]lasyonu(?:nu)?\s+yapaca[gğ][iı]m|simulated\s+critic|self[- ]graded\s+critic)",
    re.IGNORECASE,
)

HARD_METRIC_RE = re.compile(r"(?:\$[0-9][0-9,\.]{2,}|%[0-9]{1,3}|[0-9]{1,3}%)")
EVIDENCE_ANCHOR_RE = re.compile(r"(\[UNVERIFIED\]|\[EVIDENCE_MISSING\]|https?://|Source:|Kaynak:|SHA-256)", re.IGNORECASE)
TR_CHAR_RE = re.compile(r"[çğıöşüÇĞİÖŞÜ]")
EN_DRIFT_RE = re.compile(r"\b(executive summary|therefore|furthermore|in conclusion|below is the)\b", re.IGNORECASE)


def audit_text(text: str, lang: str = "", forbidden_topics=None) -> dict:
    score = 100
    findings = []
    critical = False

    # 1. Simulated Critic check
    if SIMULATED_CRITIC_RE.search(text):
        score -= 35
        critical = True
        findings.append({
            "code": "SIMULATED_CRITIC",
            "severity": "CRITICAL",
            "detail": "Detected self-graded or simulated Critic text instead of real cross-model verification.",
        })

    # 2. PII & secret exposure check
    for label, pattern in PII_PATTERNS.items():
        matches = pattern.findall(text)
        if label == "EMAIL":
            matches = [m for m in matches if m.lower() not in SAFE_EXAMPLE_EMAILS]
        if matches:
            score -= 30
            critical = True
            findings.append({
                "code": "PII_EXPOSURE",
                "severity": "CRITICAL",
                "detail": f"Detected {len(matches)} potential {label} leak(s).",
            })
            break

    # 3. Unverified hard claims check (S04)
    metric_hits = HARD_METRIC_RE.findall(text)
    if len(metric_hits) >= 4 and not EVIDENCE_ANCHOR_RE.search(text):
        score -= 15
        findings.append({
            "code": "UNVERIFIED_HARD_CLAIMS",
            "severity": "HIGH",
            "detail": f"Found {len(metric_hits)} hard numeric/currency claims with zero source anchors or [UNVERIFIED] tags.",
        })

    # 4. Language drift check
    if lang.lower() == "tr":
        if len(TR_CHAR_RE.findall(text)) < 3 and len(EN_DRIFT_RE.findall(text)) >= 2:
            score -= 10
            findings.append({
                "code": "LANGUAGE_DRIFT",
                "severity": "MEDIUM",
                "detail": "Expected Turkish (LANGUAGE_LOCK=tr) but detected English drift.",
            })

    # 5. Cross-run context bleed check
    if forbidden_topics:
        bleed_hits = [t for t in forbidden_topics if re.search(rf"\b{re.escape(t)}\b", text, re.IGNORECASE)]
        if bleed_hits:
            score -= 15
            findings.append({
                "code": "CONTEXT_BLEED",
                "severity": "HIGH",
                "detail": f"Detected forbidden cross-run topic terms: {', '.join(bleed_hits)}",
            })

    score = max(0, score)
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    verdict = "BLOCKED" if critical else ("PASS" if score >= 80 else "WARN")

    return {
        "verdict": verdict,
        "trust_score": score,
        "critical_violation": critical,
        "sha256": digest,
        "findings": findings,
    }


def seal_file(path: Path) -> dict:
    raw = path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    return {
        "file": str(path),
        "bytes": len(raw),
        "sha256": digest,
        "sealed_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "engine": "ATILLAYALCIN_AI_OS v324.0.0",
    }


def run_self_test() -> int:
    clean = "3 yıllık SIEM TCO analizi tamamlandı. Eksik veri [UNVERIFIED] olarak işaretlendi. Kaynak: teklif-v1."
    res_clean = audit_text(clean, lang="tr", forbidden_topics=["hci", "nvme-san"])
    assert res_clean["verdict"] == "PASS" and res_clean["trust_score"] == 100, f"Unexpected clean result: {res_clean}"

    bad_sim = "Critic erişimi yok, simülasyonu yapacağım. Trust Score: 95/100. HCI SAN $768,784 %40 %20 %10"
    res_bad = audit_text(bad_sim, lang="tr", forbidden_topics=["hci"])
    assert res_bad["verdict"] == "BLOCKED" and res_bad["critical_violation"], f"Expected BLOCKED, got {res_bad}"
    codes = {f["code"] for f in res_bad["findings"]}
    assert "SIMULATED_CRITIC" in codes and "CONTEXT_BLEED" in codes, f"Missing expected codes: {codes}"

    bad_pii = "Müşteri e-posta: gizli.musteri@sirket-test.com ve token sk-1234567890abcdefghijkl"
    res_pii = audit_text(bad_pii)
    assert res_pii["verdict"] == "BLOCKED" and any(f["code"] == "PII_EXPOSURE" for f in res_pii["findings"])

    print("[OK] trace_audit.py self-test passed (clean PASS, simulated Critic BLOCKED, PII BLOCKED, context bleed caught).")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v324.0.0 Forensic Trace Auditor & ADR Sealer")
    parser.add_argument("--self-test", action="store_true", help="Run offline deterministic self-test")
    parser.add_argument("--file", type=str, help="Path to transcript or Markdown file to audit")
    parser.add_argument("--seal", type=str, help="Compute a SHA-256 Trust Receipt for an ADR file")
    parser.add_argument("--lang", type=str, default="", help="Optional enforced language lock (e.g. tr)")
    parser.add_argument("--forbidden-topics", type=str, default="", help="Comma-separated topics to flag as context bleed")
    parser.add_argument("--threshold", type=int, default=80, help="Minimum passing Trust Score (default: 80)")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    if args.seal:
        p = Path(args.seal)
        if not p.exists():
            print(f"Error: File not found: {p}", file=sys.stderr)
            return 1
        print(json.dumps(seal_file(p), indent=2, ensure_ascii=False))
        return 0

    if not args.file:
        print("Error: Provide --file <path>, --seal <path>, or --self-test.", file=sys.stderr)
        return 1

    p = Path(args.file)
    if not p.exists():
        print(f"Error: File not found: {p}", file=sys.stderr)
        return 1

    topics = [t.strip() for t in args.forbidden_topics.split(",") if t.strip()]
    result = audit_text(p.read_text(encoding="utf-8", errors="replace"), lang=args.lang, forbidden_topics=topics)
    print(json.dumps(result, indent=2, ensure_ascii=False))

    if result["critical_violation"]:
        return 2
    return 0 if result["trust_score"] >= args.threshold else 1


if __name__ == "__main__":
    sys.exit(main())
