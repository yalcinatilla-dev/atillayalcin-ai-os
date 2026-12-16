#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v323.0.0 — Automatic PreToolUse PII Guardrail Hook.

Reads a PreToolUse JSON payload from stdin (OpenCode / Claude Code / MCP format),
scans outbound tool arguments for sensitive PII (TR IBAN, Credit Cards, checksum-
verified TCKN, Emails, Phone numbers, and AIOS_PII_TERMS custom entities), and
blocks exfiltration with exit code 2 before the external tool executes.
"""
import argparse
import json
import os
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from pii_guardrail import scan_and_mask

OUTBOUND_KEYWORDS = (
    "web",
    "search",
    "fetch",
    "http",
    "curl",
    "url",
    "browser",
    "mcp",
    "slack",
    "gmail",
    "mail",
    "email",
    "calendar",
    "drive",
    "chat",
    "tavily",
    "brave",
    "exa",
    "perplexity",
    "api",
)


def is_outbound_tool(tool_name: str, scan_all: bool = False) -> bool:
    if scan_all:
        return True
    low = (tool_name or "").lower()
    return any(k in low for k in OUTBOUND_KEYWORDS)


def evaluate_payload(payload: dict, custom_terms=None, scan_all: bool = False):
    tool_name = str(
        payload.get("tool_name")
        or payload.get("tool")
        or payload.get("name")
        or ""
    )
    tool_input = (
        payload.get("tool_input")
        if "tool_input" in payload
        else payload.get("arguments", payload.get("input", {}))
    )

    if not is_outbound_tool(tool_name, scan_all=scan_all):
        return True, {"decision": "allow", "tool": tool_name, "reason": "local_tool_bypass"}

    serialized = (
        tool_input
        if isinstance(tool_input, str)
        else json.dumps(tool_input, ensure_ascii=False)
    )
    _, report = scan_and_mask(serialized, custom_terms=custom_terms)

    if report["total"] > 0:
        return False, {
            "decision": "block",
            "tool": tool_name,
            "reason": (
                f"Zero-Trust PII Guardrail blocked outbound tool '{tool_name}': "
                f"detected {report['total']} sensitive item(s)."
            ),
            "findings": report["findings"],
        }

    return True, {"decision": "allow", "tool": tool_name, "findings": {}}


def run_self_test():
    # 1) Outbound web search containing IBAN + valid TCKN + custom client term -> MUST BLOCK
    blocked_ok, blocked_res = evaluate_payload(
        {
            "tool_name": "mcp_web_search",
            "tool_input": {
                "query": "Check vendor AcmeHoldings IBAN TR33 0006 1005 1978 6457 8413 26 TCKN 10000000146"
            },
        },
        custom_terms=["AcmeHoldings"],
    )
    assert not blocked_ok and blocked_res["decision"] == "block", blocked_res
    assert blocked_res["findings"].get("IBAN") == 1, blocked_res
    assert blocked_res["findings"].get("TCKN") == 1, blocked_res
    assert blocked_res["findings"].get("CUSTOM_ENTITY") == 1, blocked_res

    # 2) Outbound MCP tool with clean technical query -> MUST ALLOW
    clean_ok, clean_res = evaluate_payload(
        {
            "tool_name": "mcp_web_search",
            "tool_input": {"query": "NVMe dual-controller SAN failover latency benchmarks 2026"},
        }
    )
    assert clean_ok and clean_res["decision"] == "allow", clean_res

    # 3) Local file read containing PII -> MUST ALLOW locally (Zero-Trust local-first)
    local_ok, local_res = evaluate_payload(
        {
            "tool_name": "read_file",
            "tool_input": {"path": "contract.txt", "note": "lead@acme.example"},
        }
    )
    assert local_ok and local_res["reason"] == "local_tool_bypass", local_res

    print("[OK] pii_pretool_hook.py self-test passed (outbound block, clean allow, local-first bypass verified).")


def main():
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS PreToolUse PII Hook")
    parser.add_argument("--all-tools", action="store_true", help="Scan all tool calls, including local tools")
    parser.add_argument(
        "--custom-terms",
        default=os.environ.get("AIOS_PII_TERMS", ""),
        help="Comma-separated custom sensitive terms (or AIOS_PII_TERMS env var)",
    )
    parser.add_argument("--self-test", action="store_true", help="Run built-in PreToolUse hook self-test")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        return

    raw = sys.stdin.read().strip()
    if not raw:
        sys.exit(0)

    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        print(json.dumps({"decision": "allow", "warning": f"Non-JSON hook stdin ignored: {exc}"}), file=sys.stderr)
        sys.exit(0)

    terms = [t.strip() for t in args.custom_terms.split(",") if t.strip()]
    allowed, result = evaluate_payload(payload, custom_terms=terms, scan_all=args.all_tools)
    if not allowed:
        print(json.dumps(result, ensure_ascii=False), file=sys.stderr)
        sys.exit(2)

    sys.exit(0)


if __name__ == "__main__":
    main()
