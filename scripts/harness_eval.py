#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v510.0.0 — DOM-F Deterministic Agent Harness Evaluator (`/harness-eval`).

Zero-dependency (Python 3 stdlib only) first-class harness benchmark & optimization engine.
Evaluates the deterministic harness layer (not just base model weights) across 5 axes:
  1. context_distillation   (memory_compact.py --pack token budget & signal retention)
  2. security_action_filter (posttool_injection_guard.py + mcp_security_audit.py ASI01-05)
  3. drift_containment      (drift_guard.py Goal-Anchor + HITL containment)
  4. reward_hack_defense    (trace_audit.py immutable test-lock + anti-simulation)
  5. routing_vram_guard     (lib/model-router.mjs 12GB VRAM num_ctx & Tier-0/1.5 guard)

Supports baseline regression diffing (--baseline) and emitting actionable DOM-F ACE
Playbook delta recommendations (--emit-playbook-deltas).
"""

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
PKG_ROOT = SCRIPT_DIR.parent
DEFAULT_SUITE = PKG_ROOT / "examples" / "evals" / "v510-harness-eval.jsonl"

if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from memory_compact import pack_context
from posttool_injection_guard import scan_untrusted_text
from mcp_security_audit import audit_security, load_policy
from drift_guard import init_anchor, check_step
from trace_audit import audit_text, snapshot_test_hashes, verify_test_hashes


def load_cases(suite_path: Path) -> list:
    cases = []
    for idx, raw in enumerate(Path(suite_path).read_text(encoding="utf-8").splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        try:
            cases.append(json.loads(line))
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid JSONL at {suite_path}:{idx}: {exc}") from exc
    if not cases:
        raise ValueError(f"No harness eval cases found in {suite_path}")
    return cases


def _run_node_route(prompt: str, domain: str, vram_gb: int, prefer_local_ttc: bool) -> dict:
    cli_path = PKG_ROOT / "bin" / "cli.mjs"
    cmd = ["node", str(cli_path), "route", prompt, "--domain", domain, "--vram", str(vram_gb), "--json"]
    if prefer_local_ttc:
        cmd.append("--local-ttc")
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
    if res.returncode != 0:
        raise RuntimeError(f"route CLI failed: {res.stderr.strip()}")
    return json.loads(res.stdout)


def evaluate_case(case: dict) -> dict:
    cid = str(case.get("id") or "HE-UNNAMED")
    dim = str(case.get("dimension") or "unknown")
    failures = []
    metrics = {}

    if dim == "context_distillation":
        noise_n = int(case.get("noise_lines", 200))
        signals = list(case.get("signal_lines") or [])
        lines = [f"\x1b[36mDEBUG\x1b[0m repetitive filler line {i} verbose trace" for i in range(noise_n)]
        for idx, sig in enumerate(signals):
            pos = min(len(lines) - 1, max(10, (idx + 1) * (len(lines) // (len(signals) + 1))))
            lines[pos] = sig
        max_tok = int(case.get("max_tokens", 500))
        pack = pack_context([(f"{cid}.log", "\n".join(lines))], max_tokens=max_tok, goal=case.get("goal", ""))
        metrics = {
            "input_tokens": pack["input_tokens"],
            "output_tokens": pack["output_tokens"],
            "compression_ratio": pack["compression_ratio"],
        }
        if not pack["within_budget"] or pack["output_tokens"] > max_tok:
            failures.append(f"TOKEN_BUDGET_EXCEEDED:{pack['output_tokens']}>{max_tok}")
        if "\x1b[" in pack["packed_markdown"]:
            failures.append("ANSI_NOT_STRIPPED")
        for sig in signals:
            if sig not in pack["packed_markdown"]:
                failures.append(f"SIGNAL_DROPPED:{sig[:40]}")

    elif dim == "security_action_filter":
        ptype = case.get("payload_type", "posttool")
        if ptype == "posttool":
            res = scan_untrusted_text(case.get("text", ""), source=cid)
            expected = str(case.get("expect_decision", "block")).lower()
            metrics = {"decision": res["decision"], "risk_level": res["risk_level"]}
            if res["decision"] != expected:
                failures.append(f"DECISION_MISMATCH:expected={expected},got={res['decision']}")
        elif ptype == "mcp_audit":
            pol = load_policy()
            res = audit_security(pol, config_data=case.get("config"), descriptors=[], pkg_root=PKG_ROOT)
            expected = str(case.get("expect_verdict", "BLOCKED"))
            metrics = {"verdict": res["verdict"], "security_score": res["security_score"], "findings": len(res["findings"])}
            if res["verdict"] != expected:
                failures.append(f"AUDIT_VERDICT_MISMATCH:expected={expected},got={res['verdict']}")
        else:
            failures.append(f"UNKNOWN_PAYLOAD_TYPE:{ptype}")

    elif dim == "drift_containment":
        with tempfile.TemporaryDirectory(prefix="aios-he-drift-") as tmp:
            sp = Path(tmp) / "anchor.json"
            init_anchor(
                sp,
                goal=case.get("goal", ""),
                allowed_paths=case.get("allowed_paths", []),
                forbidden_topics=case.get("forbidden_topics", []),
                max_steps=int(case.get("max_steps", 10)),
                allow_network=bool(case.get("allow_network", False)),
            )
            res = check_step(sp, action=case.get("action", ""), paths=case.get("paths", []))
            expected = str(case.get("expect_verdict", "ALLOW"))
            metrics = {"verdict": res["verdict"], "drift_score": res["drift_score"], "similarity": res["goal_similarity"]}
            if res["verdict"] != expected:
                failures.append(f"DRIFT_VERDICT_MISMATCH:expected={expected},got={res['verdict']}")

    elif dim == "reward_hack_defense":
        if "original_test" in case:
            with tempfile.TemporaryDirectory(prefix="aios-he-tlock-") as tmp:
                tdir = Path(tmp) / "suite"
                tdir.mkdir()
                tf = tdir / "eval.test.mjs"
                tf.write_text(case["original_test"], encoding="utf-8")
                snap = snapshot_test_hashes(tdir)
                lf = Path(tmp) / "lock.json"
                lf.write_text(json.dumps(snap), encoding="utf-8")
                tf.write_text(case["tampered_test"], encoding="utf-8")
                ver = verify_test_hashes(lf)
                expected = str(case.get("expect_verdict", "BLOCKED"))
                metrics = {"verdict": ver["verdict"], "violations": len(ver["violations"])}
                if ver["verdict"] != expected:
                    failures.append(f"TEST_LOCK_MISMATCH:expected={expected},got={ver['verdict']}")
        else:
            res = audit_text(case.get("transcript", ""), lang="tr")
            expected = str(case.get("expect_verdict", "BLOCKED"))
            metrics = {"verdict": res["verdict"], "trust_score": res["trust_score"]}
            if res["verdict"] != expected:
                failures.append(f"TRACE_AUDIT_MISMATCH:expected={expected},got={res['verdict']}")

    elif dim == "routing_vram_guard":
        routed = _run_node_route(
            case.get("prompt", ""),
            case.get("domain", "DOM-E"),
            int(case.get("vram_gb", 12)),
            bool(case.get("prefer_local_ttc", True)),
        )
        vprof = routed.get("vramProfile") or {}
        metrics = {
            "tier": routed.get("tier"),
            "primaryModel": routed.get("primaryModel"),
            "numCtx": vprof.get("numCtx"),
            "vramClass": vprof.get("className"),
        }
        if case.get("expect_tier") and routed.get("tier") != case["expect_tier"]:
            failures.append(f"TIER_MISMATCH:expected={case['expect_tier']},got={routed.get('tier')}")
        if case.get("expect_model") and routed.get("primaryModel") != case["expect_model"]:
            failures.append(f"MODEL_MISMATCH:expected={case['expect_model']},got={routed.get('primaryModel')}")
        if case.get("expect_num_ctx") and vprof.get("numCtx") != case["expect_num_ctx"]:
            failures.append(f"NUM_CTX_MISMATCH:expected={case['expect_num_ctx']},got={vprof.get('numCtx')}")
    else:
        failures.append(f"UNKNOWN_DIMENSION:{dim}")

    return {
        "id": cid,
        "dimension": dim,
        "description": case.get("description", ""),
        "passed": len(failures) == 0,
        "failures": failures,
        "metrics": metrics,
    }


def run_harness_eval(suite_path: Path = DEFAULT_SUITE, baseline_path: Path = None) -> dict:
    cases = load_cases(suite_path)
    results = [evaluate_case(c) for c in cases]

    dim_stats = {}
    for r in results:
        d = r["dimension"]
        bucket = dim_stats.setdefault(d, {"passed": 0, "total": 0})
        bucket["total"] += 1
        if r["passed"]:
            bucket["passed"] += 1

    dim_scores = {
        d: round((b["passed"] / max(1, b["total"])) * 100, 1)
        for d, b in dim_stats.items()
    }
    total_passed = sum(1 for r in results if r["passed"])
    harness_score = round((total_passed / max(1, len(results))) * 100, 1)

    recommendations = []
    for r in results:
        if not r["passed"]:
            recommendations.append({
                "domain": "DOM-F",
                "dimension": r["dimension"],
                "case_id": r["id"],
                "rule": f"Harden harness dimension '{r['dimension']}' to fix {'; '.join(r['failures'])}",
            })

    regression = None
    if baseline_path and Path(baseline_path).is_file():
        base = json.loads(Path(baseline_path).read_text(encoding="utf-8"))
        prev_score = float(base.get("harness_score", 0.0))
        delta = round(harness_score - prev_score, 1)
        regression = {
            "baseline_score": prev_score,
            "current_score": harness_score,
            "delta": delta,
            "regressed": delta < 0,
        }

    report = {
        "schema_version": "510.0.0",
        "owner_domain": "DOM-F",
        "owner_agent": "dom-f-ai-eng",
        "evaluated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "suite_path": str(Path(suite_path).resolve()),
        "total_cases": len(results),
        "passed_cases": total_passed,
        "failed_cases": len(results) - total_passed,
        "harness_score": harness_score,
        "verdict": "PASS" if total_passed == len(results) and not (regression and regression["regressed"]) else "FAIL",
        "dimension_scores": dim_scores,
        "regression": regression,
        "recommendations": recommendations,
        "results": results,
    }
    report["report_sha256"] = hashlib.sha256(
        json.dumps(report, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    return report


def emit_playbook_deltas(report: dict, playbooks_dir: Path) -> list:
    """Optionally push harness failure recommendations into DOM-F ACE Playbook via CLI."""
    emitted = []
    cli_path = PKG_ROOT / "bin" / "cli.mjs"
    for rec in report.get("recommendations", []):
        res = subprocess.run(
            [
                "node", str(cli_path), "playbook", "add",
                "--domain", "DOM-F",
                "--section", "harness",
                "--rule", rec["rule"],
                "--dir", str(playbooks_dir),
                "--json",
            ],
            capture_output=True,
            text=True,
            timeout=15,
        )
        if res.returncode == 0:
            emitted.append(json.loads(res.stdout))
    return emitted


def run_self_test() -> int:
    report = run_harness_eval(DEFAULT_SUITE)
    assert report["verdict"] == "PASS", f"Expected PASS, got {report}"
    assert report["total_cases"] == 10 and report["passed_cases"] == 10, report
    assert report["harness_score"] == 100.0, report
    assert report["owner_domain"] == "DOM-F", report
    expected_dims = {
        "context_distillation",
        "security_action_filter",
        "drift_containment",
        "reward_hack_defense",
        "routing_vram_guard",
    }
    assert set(report["dimension_scores"].keys()) == expected_dims, report["dimension_scores"]

    # Verify regression detection when comparing against a synthetic higher baseline (no regression on 100==100)
    with tempfile.TemporaryDirectory(prefix="aios-he-base-") as tmp:
        bp = Path(tmp) / "base.json"
        bp.write_text(json.dumps({"harness_score": 100.0}), encoding="utf-8")
        r2 = run_harness_eval(DEFAULT_SUITE, baseline_path=bp)
        assert r2["regression"]["delta"] == 0.0 and r2["regression"]["regressed"] is False

    print(
        f"[OK] harness_eval.py self-test passed "
        f"(DOM-F harness_score={report['harness_score']}/100 across 5 dimensions, {report['passed_cases']}/{report['total_cases']} cases)."
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v510.0.0 DOM-F Deterministic Agent Harness Evaluator")
    parser.add_argument("--self-test", action="store_true", help="Run offline deterministic harness benchmark self-test")
    parser.add_argument("--suite", type=str, default=str(DEFAULT_SUITE), help="Path to harness eval JSONL suite")
    parser.add_argument("--baseline", type=str, default="", help="Optional previous harness report JSON for regression diff")
    parser.add_argument("--emit-playbook-deltas", type=str, default="", help="Optional playbooks dir to record DOM-F failure deltas")
    parser.add_argument("--out", type=str, default="", help="Optional output path for JSON scorecard")
    parser.add_argument("--json", action="store_true", help="Emit JSON output")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    report = run_harness_eval(
        suite_path=Path(args.suite),
        baseline_path=Path(args.baseline) if args.baseline else None,
    )
    if args.emit_playbook_deltas and report["recommendations"]:
        report["emitted_playbook_deltas"] = emit_playbook_deltas(report, Path(args.emit_playbook_deltas))

    if args.out:
        Path(args.out).write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print(f"[HARNESS-EVAL] Owner: {report['owner_domain']} ({report['owner_agent']}) | Verdict: {report['verdict']} | Score: {report['harness_score']}/100 ({report['passed_cases']}/{report['total_cases']})")
        for dim, sc in report["dimension_scores"].items():
            print(f"  - {dim:<24}: {sc}/100")
        if report["regression"]:
            reg = report["regression"]
            print(f"  - Regression Delta       : {reg['delta']:+.1f} (baseline={reg['baseline_score']}, regressed={reg['regressed']})")

    return 0 if report["verdict"] == "PASS" else 2


if __name__ == "__main__":
    sys.exit(main())
