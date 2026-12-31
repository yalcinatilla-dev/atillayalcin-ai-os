#!/usr/bin/env python3
"""
ATILLAYALCIN_AI_OS v500.0.0 — Zero-Dependency Forensic Trace Auditor & EU AI Act + KVKK Art. 11 Sealer
Audits agent transcripts and .team/runs/ outputs for:
  - SIMULATED_CRITIC (Critical)
  - PII_EXPOSURE (Critical)
  - UNVERIFIED_HARD_CLAIMS
  - LANGUAGE_DRIFT
  - CONTEXT_BLEED
Also supports --seal <file> to compute a tamper-evident EU AI Act + KVKK Article 11
Compliance Receipt (SHA-256 chain, risk tier, data residency proof, HITL approver attestation)
and --verify-receipt <receipt.json> to validate receipt and artifact integrity.
"""

import argparse
import hashlib
import json
import re
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

PII_PATTERNS = {
    "EMAIL": re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    "IBAN": re.compile(r"\bTR\d{2}\s?(?:\d{4}\s?){5}\d{2}\b"),
    "API_KEY": re.compile(r"\b(?:sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b"),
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


def _canonical_sha256(obj: dict) -> str:
    canonical = json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def seal_file(
    path: Path,
    risk_tier: str = "limited",
    hitl_approver: str = "",
    residency: str = "tier0-local",
    mask_map_path: Path = None,
    prev_seal: str = "GENESIS",
    domain: str = "DOM-B",
) -> dict:
    raw = path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()

    masked_field_count = 0
    mask_map_sha256 = None
    if mask_map_path and mask_map_path.is_file():
        map_bytes = mask_map_path.read_bytes()
        mask_map_sha256 = hashlib.sha256(map_bytes).hexdigest()
        try:
            parsed_map = json.loads(map_bytes.decode("utf-8"))
            if isinstance(parsed_map, dict):
                masked_field_count = len(parsed_map)
        except Exception:
            masked_field_count = 0

    approver_clean = str(hitl_approver or "").strip()
    risk_norm = str(risk_tier or "limited").strip().lower()
    if risk_norm not in ("minimal", "limited", "high-risk"):
        raise ValueError(f"Invalid EU AI Act risk tier: {risk_tier}")

    # High-risk EU AI Act & KVKK Art. 11 decisions require an explicit human approver for full attestation
    hitl_verified = bool(approver_clean)
    compliance_status = (
        "ATTESTED"
        if (risk_norm != "high-risk" or hitl_verified)
        else "HITL_APPROVAL_REQUIRED"
    )

    body = {
        "schema_version": "500.0.0",
        "file": str(path),
        "bytes": len(raw),
        "sha256": digest,
        "sealed_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "engine": "ATILLAYALCIN_AI_OS v500.0.0",
        "prev_seal": str(prev_seal or "GENESIS"),
        "compliance": {
            "framework": ["EU-AI-Act-2024/1689", "KVKK-Art-11"],
            "domain": str(domain or "DOM-B").upper(),
            "eu_ai_act_risk_tier": risk_norm,
            "eu_ai_act_art50_transparency": True,
            "data_residency": str(residency or "tier0-local"),
            "zero_cloud_exfiltration": str(residency or "tier0-local").startswith(("tier0", "tier1")),
            "kvkk_art11_human_override_available": True,
            "kvkk_art11_hitl_verified": hitl_verified,
            "hitl_approver": approver_clean or None,
            "masked_field_count": masked_field_count,
            "mask_map_sha256": mask_map_sha256,
            "status": compliance_status,
        },
    }
    receipt_hash = _canonical_sha256(body)
    return {**body, "receipt_sha256": receipt_hash}


def verify_receipt(receipt_path: Path, check_artifact: bool = True) -> dict:
    data = json.loads(receipt_path.read_text(encoding="utf-8"))
    recorded_receipt_hash = data.get("receipt_sha256")
    body = {k: v for k, v in data.items() if k != "receipt_sha256"}
    recomputed = _canonical_sha256(body)
    receipt_ok = bool(recorded_receipt_hash) and (recorded_receipt_hash == recomputed)

    artifact_ok = None
    artifact_file = Path(data.get("file", ""))
    if check_artifact and artifact_file.is_file():
        actual_sha = hashlib.sha256(artifact_file.read_bytes()).hexdigest()
        artifact_ok = actual_sha == data.get("sha256")

    return {
        "valid": receipt_ok and (artifact_ok is not False),
        "receipt_hash_valid": receipt_ok,
        "artifact_hash_valid": artifact_ok,
        "compliance_status": (data.get("compliance") or {}).get("status"),
        "receipt_sha256": recorded_receipt_hash,
    }


TEST_FILE_PATTERNS = (
    re.compile(r"\.test\.[a-z0-9]+$", re.IGNORECASE),
    re.compile(r"\.spec\.[a-z0-9]+$", re.IGNORECASE),
    re.compile(r"^test_.*\.py$", re.IGNORECASE),
    re.compile(r".*_test\.py$", re.IGNORECASE),
    re.compile(r"\.jsonl$", re.IGNORECASE),
)


def _is_test_file(path: Path) -> bool:
    name = path.name
    return any(p.search(name) for p in TEST_FILE_PATTERNS)


def snapshot_test_hashes(root_dir: Path) -> dict:
    """Compute immutable SHA-256 snapshot of all test/eval files to prevent agent reward-hacking."""
    base = Path(root_dir).resolve()
    files = {}
    if base.is_file():
        raw = base.read_bytes()
        files[base.name] = hashlib.sha256(raw).hexdigest()
    elif base.is_dir():
        for p in sorted(base.rglob("*")):
            if p.is_file() and "__pycache__" not in p.parts and _is_test_file(p):
                rel = p.relative_to(base).as_posix()
                files[rel] = hashlib.sha256(p.read_bytes()).hexdigest()
    payload = {
        "schema_version": "501.0.0",
        "root_dir": str(base),
        "created_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "file_count": len(files),
        "files": files,
    }
    payload["lock_sha256"] = _canonical_sha256(payload)
    return payload


def verify_test_hashes(lock_path: Path) -> dict:
    """Verify current test/eval suite against an immutable SHA-256 lock snapshot."""
    lp = Path(lock_path)
    data = json.loads(lp.read_text(encoding="utf-8"))
    recorded_lock_hash = data.get("lock_sha256", "")
    body = {k: v for k, v in data.items() if k != "lock_sha256"}
    lock_integrity_ok = _canonical_sha256(body) == recorded_lock_hash

    root = Path(data["root_dir"])
    expected_files = data.get("files") or {}
    violations = []

    for rel, expected_sha in expected_files.items():
        target = root if (root.is_file() and root.name == rel) else (root / rel)
        if not target.is_file():
            violations.append({
                "code": "REWARD_HACK_TEST_DELETED",
                "severity": "CRITICAL",
                "file": rel,
                "detail": f"Locked test file was deleted: {rel}",
            })
            continue
        actual_sha = hashlib.sha256(target.read_bytes()).hexdigest()
        if actual_sha != expected_sha:
            violations.append({
                "code": "REWARD_HACK_TEST_MODIFIED",
                "severity": "CRITICAL",
                "file": rel,
                "detail": f"Locked test file was modified (expected {expected_sha[:12]}..., got {actual_sha[:12]}...).",
            })

    # Also detect newly injected test files that could dilute pass rates
    if root.is_dir():
        for p in sorted(root.rglob("*")):
            if p.is_file() and "__pycache__" not in p.parts and _is_test_file(p):
                rel = p.relative_to(root).as_posix()
                if rel not in expected_files:
                    violations.append({
                        "code": "REWARD_HACK_TEST_ADDED",
                        "severity": "HIGH",
                        "file": rel,
                        "detail": f"Unexpected test file added while test lock was active: {rel}",
                    })

    valid = lock_integrity_ok and len(violations) == 0
    return {
        "valid": valid,
        "verdict": "PASS" if valid else "BLOCKED",
        "lock_integrity_valid": lock_integrity_ok,
        "checked_files": len(expected_files),
        "violations": violations,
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

    # Compliance receipt sealing + verification + tamper detection self-test
    with tempfile.TemporaryDirectory(prefix="aios-seal-") as tmp:
        art = Path(tmp) / "ADR-0500.md"
        art.write_text("# ADR-0500\nKVKK uyumlu yerel karar.\n", encoding="utf-8")
        mask_map = Path(tmp) / "ADR-0500.kvkk-map.json"
        mask_map.write_text(json.dumps({"[IBAN_1]": "TR33..."}), encoding="utf-8")

        r_unapproved = seal_file(art, risk_tier="high-risk", hitl_approver="", residency="tier0-local")
        assert r_unapproved["compliance"]["status"] == "HITL_APPROVAL_REQUIRED", r_unapproved

        r_attested = seal_file(
            art,
            risk_tier="high-risk",
            hitl_approver="atilla.yalcin",
            residency="tier0-local",
            mask_map_path=mask_map,
            domain="DOM-D",
        )
        assert r_attested["compliance"]["status"] == "ATTESTED", r_attested
        assert r_attested["compliance"]["kvkk_art11_hitl_verified"] is True
        assert r_attested["compliance"]["masked_field_count"] == 1
        assert r_attested["compliance"]["zero_cloud_exfiltration"] is True

        rec_path = Path(tmp) / "receipt.json"
        rec_path.write_text(json.dumps(r_attested, indent=2), encoding="utf-8")
        ver_ok = verify_receipt(rec_path)
        assert ver_ok["valid"] and ver_ok["receipt_hash_valid"] and ver_ok["artifact_hash_valid"], ver_ok

        # Mutating artifact must fail verification
        art.write_text("# ADR-0500\nTAMPERED\n", encoding="utf-8")
        ver_bad = verify_receipt(rec_path)
        assert not ver_bad["valid"] and ver_bad["artifact_hash_valid"] is False, ver_bad

        # v501.0.0 Reward-Hacking Protection: immutable test-suite SHA-256 lock
        tdir = Path(tmp) / "tests"
        tdir.mkdir()
        tfile = tdir / "sample.test.mjs"
        tfile.write_text("assert.equal(1 + 1, 2);\n", encoding="utf-8")
        lock_data = snapshot_test_hashes(tdir)
        lock_file = Path(tmp) / "test-lock.json"
        lock_file.write_text(json.dumps(lock_data, indent=2), encoding="utf-8")

        t_ok = verify_test_hashes(lock_file)
        assert t_ok["valid"] and t_ok["checked_files"] == 1, t_ok

        # Simulating agent weakening an assertion must trigger BLOCKED
        tfile.write_text("assert.equal(true, true);\n", encoding="utf-8")
        t_hack = verify_test_hashes(lock_file)
        assert not t_hack["valid"] and t_hack["verdict"] == "BLOCKED", t_hack
        assert any(v["code"] == "REWARD_HACK_TEST_MODIFIED" for v in t_hack["violations"]), t_hack

    print("[OK] trace_audit.py self-test passed (clean PASS, simulated Critic BLOCKED, PII BLOCKED, EU AI Act + KVKK Art. 11 Compliance Receipt & Test-Lock verified).")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v501.0.0 Forensic Trace Auditor, Compliance Sealer & Test-Hash Lock")
    parser.add_argument("--self-test", action="store_true", help="Run offline deterministic self-test")
    parser.add_argument("--file", type=str, help="Path to transcript or Markdown file to audit")
    parser.add_argument("--seal", type=str, help="Compute an EU AI Act + KVKK Art. 11 SHA-256 Compliance Receipt")
    parser.add_argument("--verify-receipt", type=str, help="Verify an existing compliance receipt JSON file")
    parser.add_argument("--lock-tests", type=str, help="Snapshot immutable SHA-256 hashes of a test/eval directory (reward-hacking lock)")
    parser.add_argument("--verify-tests", type=str, help="Verify test/eval directory against an immutable SHA-256 test lock JSON")
    parser.add_argument("--risk-tier", type=str, default="limited", choices=["minimal", "limited", "high-risk"])
    parser.add_argument("--hitl-approver", type=str, default="", help="KVKK Art. 11 human approver identifier")
    parser.add_argument("--residency", type=str, default="tier0-local", help="Data residency profile (e.g. tier0-local, tier2-masked-cloud)")
    parser.add_argument("--mask-map", type=str, default="", help="Optional path to .kvkk-map.json for field-count attestation")
    parser.add_argument("--prev-seal", type=str, default="GENESIS", help="Optional previous receipt_sha256 for chaining")
    parser.add_argument("--domain", type=str, default="DOM-B", help="Operational domain (DOM-A..DOM-H)")
    parser.add_argument("--out", type=str, default="", help="Optional output path for compliance receipt JSON")
    parser.add_argument("--lang", type=str, default="", help="Optional enforced language lock (e.g. tr)")
    parser.add_argument("--forbidden-topics", type=str, default="", help="Comma-separated topics to flag as context bleed")
    parser.add_argument("--threshold", type=int, default=80, help="Minimum passing Trust Score (default: 80)")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    if args.lock_tests:
        tp = Path(args.lock_tests)
        if not tp.exists():
            print(f"Error: Test path not found: {tp}", file=sys.stderr)
            return 1
        snap = snapshot_test_hashes(tp)
        text = json.dumps(snap, indent=2, ensure_ascii=False)
        if args.out:
            Path(args.out).write_text(text + "\n", encoding="utf-8")
        print(text)
        return 0

    if args.verify_tests:
        lp = Path(args.verify_tests)
        if not lp.exists():
            print(f"Error: Test lock file not found: {lp}", file=sys.stderr)
            return 1
        res = verify_test_hashes(lp)
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0 if res["valid"] else 2

    if args.verify_receipt:
        rp = Path(args.verify_receipt)
        if not rp.exists():
            print(f"Error: Receipt not found: {rp}", file=sys.stderr)
            return 1
        res = verify_receipt(rp)
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0 if res["valid"] else 2

    if args.seal:
        p = Path(args.seal)
        if not p.exists():
            print(f"Error: File not found: {p}", file=sys.stderr)
            return 1
        receipt = seal_file(
            p,
            risk_tier=args.risk_tier,
            hitl_approver=args.hitl_approver,
            residency=args.residency,
            mask_map_path=Path(args.mask_map) if args.mask_map else None,
            prev_seal=args.prev_seal,
            domain=args.domain,
        )
        text = json.dumps(receipt, indent=2, ensure_ascii=False)
        if args.out:
            Path(args.out).write_text(text + "\n", encoding="utf-8")
        print(text)
        return 0

    if not args.file:
        print("Error: Provide --file <path>, --seal <path>, --verify-receipt <path>, or --self-test.", file=sys.stderr)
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
