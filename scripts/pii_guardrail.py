#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v401.0.0 — Zero-Trust PII & Secret Guardrail (PreToolUse / PostToolUse).

Zero-dependency scanner & redactor for sensitive enterprise/personal identifiers:
PEM Private Keys, JWTs, Bearer tokens, Cloud/LLM/Git API Keys, TR IBAN, Credit Cards,
Turkish National ID (TCKN with mod-10 checksum validation), Emails, Phone numbers,
and optional custom company/client terms.
"""
import argparse
import json
import os
import pathlib
import re
import sys

# Order matters: secrets and longer structured tokens run before 11-digit TCKN.
PRIVATE_KEY_RE = re.compile(
    r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----"
)
JWT_RE = re.compile(r"\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b")
BEARER_RE = re.compile(r"\b(Bearer\s+)([A-Za-z0-9._~+/=-]{20,})\b", re.IGNORECASE)
API_KEY_RE = re.compile(
    r"\b(?:sk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|"
    r"github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|"
    r"xox[baprs]-[0-9A-Za-z-]{10,})\b"
)
IBAN_RE = re.compile(r"\bTR\d{2}(?:[\s-]?\d{4}){5}[\s-]?\d{2}\b", re.IGNORECASE)
CARD_RE = re.compile(r"\b(?:\d{4}[\s-]?){3}\d{4}\b")
TCKN_RE = re.compile(r"(?<!\d)([1-9]\d{10})(?!\d)")
EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_RE = re.compile(r"(?<!\d)(?:\+90[\s-]?|0)(?:5\d{2}|[2-4]\d{2})[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)")


def is_valid_tckn(num: str) -> bool:
    if len(num) != 11 or not num.isdigit() or num[0] == "0":
        return False
    d = [int(c) for c in num]
    c10 = ((sum(d[0:9:2]) * 7) - sum(d[1:8:2])) % 10
    c11 = sum(d[0:10]) % 10
    return d[9] == c10 and d[10] == c11


def scan_and_mask(text: str, custom_terms=None):
    counts = {
        "PRIVATE_KEY": 0,
        "JWT": 0,
        "BEARER": 0,
        "API_KEY": 0,
        "IBAN": 0,
        "CARD": 0,
        "TCKN": 0,
        "EMAIL": 0,
        "PHONE": 0,
        "CUSTOM_ENTITY": 0,
    }

    def sub_count(pattern, replacement, key, src):
        def _repl(_m):
            counts[key] += 1
            return replacement
        return pattern.sub(_repl, src)

    out = sub_count(PRIVATE_KEY_RE, "[REDACTED_PRIVATE_KEY]", "PRIVATE_KEY", text)
    out = sub_count(JWT_RE, "[REDACTED_JWT]", "JWT", out)

    def _bearer_repl(m):
        counts["BEARER"] += 1
        return f"{m.group(1)}[REDACTED_SECRET]"

    out = BEARER_RE.sub(_bearer_repl, out)
    out = sub_count(API_KEY_RE, "[REDACTED_API_KEY]", "API_KEY", out)
    out = sub_count(IBAN_RE, "[REDACTED_IBAN]", "IBAN", out)
    out = sub_count(CARD_RE, "[REDACTED_CARD]", "CARD", out)

    def _tckn_repl(m):
        if is_valid_tckn(m.group(1)):
            counts["TCKN"] += 1
            return "[REDACTED_TCKN]"
        return m.group(0)

    out = TCKN_RE.sub(_tckn_repl, out)
    out = sub_count(EMAIL_RE, "[REDACTED_EMAIL]", "EMAIL", out)
    out = sub_count(PHONE_RE, "[REDACTED_PHONE]", "PHONE", out)

    terms = [t.strip() for t in (custom_terms or []) if t and t.strip()]
    for term in sorted(terms, key=len, reverse=True):
        pat = re.compile(re.escape(term), re.IGNORECASE)
        out = sub_count(pat, "[REDACTED_ENTITY]", "CUSTOM_ENTITY", out)

    total = sum(counts.values())
    return out, {"total": total, "findings": {k: v for k, v in counts.items() if v > 0}}


def run_self_test():
    sample = (
        "IBAN: TR33 0006 1005 1978 6457 8413 26 | "
        "TCKN: 10000000146 | InvalidID: 12345678901 | "
        "Email: lead@acme-corp.example | Phone: +90 532 123 45 67 | "
        "API: sk-proj-abcdefghijklmnop1234567890 | "
        "JWT: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyMTIzIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6y | "
        "Client: AcmeHoldings"
    )
    masked, report = scan_and_mask(sample, custom_terms=["AcmeHoldings"])
    assert "[REDACTED_IBAN]" in masked, masked
    assert "[REDACTED_TCKN]" in masked, masked
    assert "12345678901" in masked, "Invalid TCKN checksum should not be falsely redacted"
    assert "[REDACTED_EMAIL]" in masked, masked
    assert "[REDACTED_PHONE]" in masked, masked
    assert "[REDACTED_API_KEY]" in masked, masked
    assert "[REDACTED_JWT]" in masked, masked
    assert "[REDACTED_ENTITY]" in masked, masked
    assert report["total"] == 7, report
    print("[OK] pii_guardrail.py self-test passed (7/7 PII+Secret classes verified, 0 false positives).")


def main():
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS Zero-Trust PII & Secret Guardrail")
    parser.add_argument("file", nargs="?", help="Input file path (defaults to stdin)")
    parser.add_argument("--mask", action="store_true", help="Output redacted text to stdout")
    parser.add_argument("--strict", action="store_true", help="Exit with code 2 if any PII or secret is detected")
    parser.add_argument("--custom-terms", default=os.environ.get("AIOS_PII_TERMS", ""), help="Comma-separated custom sensitive terms")
    parser.add_argument("--self-test", action="store_true", help="Run built-in guardrail self-test")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        return

    raw = pathlib.Path(args.file).read_text(encoding="utf-8") if args.file else sys.stdin.read()
    terms = [t for t in args.custom_terms.split(",") if t.strip()]
    masked, report = scan_and_mask(raw, custom_terms=terms)

    if args.mask:
        sys.stdout.write(masked)
    else:
        print(json.dumps(report, ensure_ascii=False, indent=2))

    if args.strict and report["total"] > 0:
        sys.exit(2)


if __name__ == "__main__":
    main()
