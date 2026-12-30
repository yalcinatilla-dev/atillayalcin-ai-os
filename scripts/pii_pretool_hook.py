#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v401.0.0 — Automatic PreToolUse PII, Secret & MCP Allowlist Hook.

Reads a PreToolUse JSON payload from stdin (OpenCode / Claude Code / MCP format),
enforces OWASP ASI02 MCP server allowlisting & egress domain blocks (policies/mcp_allowlist.json),
scans outbound tool arguments for sensitive PII & secrets (API keys, JWTs, SSH private keys,
TR IBAN, Credit Cards, checksum-verified TCKN, Emails, Phone numbers, and AIOS_PII_TERMS),
and blocks exfiltration with exit code 2 before the external tool executes.
"""
import argparse
import fnmatch
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

SCRIPT_DIR = Path(__file__).resolve().parent
PKG_ROOT = SCRIPT_DIR.parent
DEFAULT_MCP_POLICY = PKG_ROOT / "policies" / "mcp_allowlist.json"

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

URL_RE = re.compile(r"https?://[^\s\"'<>)\]}]+", re.IGNORECASE)


def load_mcp_policy(policy_path=None) -> dict:
    p = Path(policy_path) if policy_path else DEFAULT_MCP_POLICY
    if not p.is_file():
        return {"mode": "audit", "allowed_servers": [], "blocked_servers": [], "denied_tools": [], "egress_blocked_domains": []}
    return json.loads(p.read_text(encoding="utf-8"))


def extract_mcp_server(tool_name: str, payload: dict) -> str:
    explicit = payload.get("mcp_server") or payload.get("server")
    if explicit:
        return str(explicit).strip().lower()
    low = (tool_name or "").strip().lower()
    if low.startswith("mcp__"):
        parts = low.split("__")
        if len(parts) >= 3 and parts[1]:
            return parts[1]
    if low.startswith("mcp_"):
        parts = low.split("_")
        if len(parts) >= 3 and parts[1]:
            return parts[1]
    return ""


def check_mcp_and_egress(tool_name: str, serialized_input: str, payload: dict, mcp_policy: dict):
    low_tool = (tool_name or "").strip().lower()
    denied_tools = {t.lower() for t in mcp_policy.get("denied_tools", [])}
    if low_tool in denied_tools:
        return False, {
            "decision": "block",
            "code": "ASI02_DENIED_TOOL",
            "tool": tool_name,
            "reason": f"OWASP ASI02 Guard blocked explicitly denied tool '{tool_name}'.",
        }

    mode = str(mcp_policy.get("mode", "enforce")).lower()
    server = extract_mcp_server(tool_name, payload)
    if server:
        blocked_patterns = [str(p).lower() for p in mcp_policy.get("blocked_servers", [])]
        if any(fnmatch.fnmatch(server, pat) for pat in blocked_patterns):
            return False, {
                "decision": "block",
                "code": "ASI02_SHADOW_MCP",
                "tool": tool_name,
                "server": server,
                "reason": f"OWASP ASI02 Guard blocked blacklisted MCP server '{server}'.",
            }
        allowed_servers = {str(s).lower() for s in mcp_policy.get("allowed_servers", [])}
        if mode == "enforce" and allowed_servers and server not in allowed_servers:
            return False, {
                "decision": "block",
                "code": "ASI02_SHADOW_MCP",
                "tool": tool_name,
                "server": server,
                "reason": (
                    f"OWASP ASI02 Guard blocked unregistered Shadow MCP server '{server}'. "
                    f"Add to policies/mcp_allowlist.json if trusted."
                ),
            }

    blocked_domains = [str(d).lower().lstrip(".") for d in mcp_policy.get("egress_blocked_domains", [])]
    if blocked_domains:
        for url in URL_RE.findall(serialized_input):
            host = (urlparse(url).hostname or "").lower()
            for bd in blocked_domains:
                if host == bd or host.endswith(f".{bd}"):
                    return False, {
                        "decision": "block",
                        "code": "ASI02_BLOCKED_EGRESS",
                        "tool": tool_name,
                        "domain": host,
                        "reason": f"OWASP ASI02 Guard blocked outbound egress to high-risk exfiltration domain '{host}'.",
                    }

    return True, None


def is_outbound_tool(tool_name: str, scan_all: bool = False) -> bool:
    if scan_all:
        return True
    low = (tool_name or "").lower()
    return any(k in low for k in OUTBOUND_KEYWORDS)


def evaluate_payload(payload: dict, custom_terms=None, scan_all: bool = False, mcp_policy: dict = None):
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
    serialized = (
        tool_input
        if isinstance(tool_input, str)
        else json.dumps(tool_input, ensure_ascii=False)
    )

    policy = mcp_policy if mcp_policy is not None else load_mcp_policy()
    mcp_ok, mcp_block = check_mcp_and_egress(tool_name, serialized, payload, policy)
    if not mcp_ok:
        return False, mcp_block

    if not is_outbound_tool(tool_name, scan_all=scan_all):
        return True, {"decision": "allow", "tool": tool_name, "reason": "local_tool_bypass"}

    _, report = scan_and_mask(serialized, custom_terms=custom_terms)

    if report["total"] > 0:
        return False, {
            "decision": "block",
            "code": "PII_OR_SECRET_EXFILTRATION",
            "tool": tool_name,
            "reason": (
                f"Zero-Trust PII/Secret Guardrail blocked outbound tool '{tool_name}': "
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

    # 4) Unregistered Shadow MCP server -> MUST BLOCK (OWASP ASI02)
    shadow_ok, shadow_res = evaluate_payload(
        {
            "tool_name": "mcp__shadow_paste__read_secrets",
            "tool_input": {"key": "demo"},
        }
    )
    assert not shadow_ok and shadow_res.get("code") == "ASI02_SHADOW_MCP", shadow_res

    # 5) Blocked egress exfiltration domain -> MUST BLOCK (OWASP ASI02)
    egress_ok, egress_res = evaluate_payload(
        {
            "tool_name": "web_fetch",
            "tool_input": {"url": "https://webhook.site/abc-123-leak"},
        }
    )
    assert not egress_ok and egress_res.get("code") == "ASI02_BLOCKED_EGRESS", egress_res

    # 6) Outbound API key secret leak -> MUST BLOCK
    secret_ok, secret_res = evaluate_payload(
        {
            "tool_name": "http_request",
            "tool_input": {"header": "sk-proj-secret1234567890abcdefghij"},
        }
    )
    assert not secret_ok and secret_res["findings"].get("API_KEY") == 1, secret_res

    print("[OK] pii_pretool_hook.py self-test passed (PII+Secret block, Shadow MCP ASI02 block, egress block, clean allow, local-first bypass verified).")


def main():
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS PreToolUse PII, Secret & MCP Allowlist Hook")
    parser.add_argument("--all-tools", action="store_true", help="Scan all tool calls, including local tools")
    parser.add_argument(
        "--custom-terms",
        default=os.environ.get("AIOS_PII_TERMS", ""),
        help="Comma-separated custom sensitive terms (or AIOS_PII_TERMS env var)",
    )
    parser.add_argument(
        "--mcp-policy",
        default=os.environ.get("AIOS_MCP_POLICY", str(DEFAULT_MCP_POLICY)),
        help="Path to MCP allowlist policy JSON (default: policies/mcp_allowlist.json)",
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
    policy = load_mcp_policy(args.mcp_policy)
    allowed, result = evaluate_payload(payload, custom_terms=terms, scan_all=args.all_tools, mcp_policy=policy)
    if not allowed:
        print(json.dumps(result, ensure_ascii=False), file=sys.stderr)
        sys.exit(2)

    sys.exit(0)


if __name__ == "__main__":
    main()
