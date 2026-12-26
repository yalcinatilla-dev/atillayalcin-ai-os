#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v400.0.0 — Deterministic Trust & Decay Guardrail Engine.

Enforces trust scores, 30-day calendar inactivity decay (-2 pts), 1%/5% spot-checks,
and mandatory Cross-Model Critic escalation (<70) in code rather than prompt text.
Zero external dependencies (Python 3 stdlib only).
"""

import argparse
import datetime as dt
import hashlib
import json
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_POLICY = os.path.join(ROOT, "policies", "trust_decay.json")
DEFAULT_TELEMETRY = os.path.join(ROOT, ".team", "aios_telemetry.json")


def parse_date(value: str) -> dt.date:
    return dt.date.fromisoformat(str(value).strip()[:10])


def load_policy(path: str) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_policy(path: str, data: dict) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")


def compute_decayed_score(domain_obj: dict, policy_cfg: dict, now_date: dt.date) -> dict:
    raw_score = int(domain_obj.get("trust_score", 80))
    last_active_str = domain_obj.get("last_active") or now_date.isoformat()
    last_active = parse_date(last_active_str)
    inactive_days = max(0, (now_date - last_active).days)

    decay_window = int(policy_cfg.get("inactivity_decay_days", 30))
    decay_pts = int(policy_cfg.get("inactivity_decay_points", 2))
    min_score = int(policy_cfg.get("min_score", 0))

    windows = inactive_days // decay_window if decay_window > 0 else 0
    penalty = windows * decay_pts
    effective_score = max(min_score, raw_score - penalty)

    return {
        "raw_score": raw_score,
        "effective_score": effective_score,
        "inactive_days": inactive_days,
        "decay_windows": windows,
        "decay_penalty": penalty,
        "last_active": last_active.isoformat(),
    }


def evaluate_enforcement(domain: str, command: str, policy_data: dict, now_date: dt.date) -> dict:
    dom_key = domain.upper().strip()
    domains = policy_data.get("domains", {})
    if dom_key not in domains:
        raise ValueError(f"Unknown domain: {dom_key}")

    cfg = policy_data.get("policy", {})
    dom_obj = domains[dom_key]
    decay_info = compute_decayed_score(dom_obj, cfg, now_date)
    score = decay_info["effective_score"]

    high_th = int(cfg.get("high_trust_threshold", 90))
    low_th = int(cfg.get("low_trust_threshold", 70))
    high_rate = float(cfg.get("high_trust_spot_check_rate", 0.01))
    std_rate = float(cfg.get("standard_spot_check_rate", 0.05))

    if score >= high_th:
        mode = "LOW_TCO_AUTONOMOUS"
        spot_rate = high_rate
        require_critic = False
        action = "PROCEED_LOW_TCO"
    elif score >= low_th:
        mode = "STANDARD_AUDIT"
        spot_rate = std_rate
        require_critic = False
        action = "PROCEED_STANDARD"
    else:
        mode = "FORCE_CROSS_MODEL_CRITIC"
        spot_rate = 1.0
        require_critic = True
        action = cfg.get("low_trust_action", "FORCE_CROSS_MODEL_CRITIC")

    # Deterministic reproducible spot-check roll based on domain, command, and run count
    run_idx = int(dom_obj.get("runs", 0)) + 1
    seed = f"{dom_key}:{command}:{run_idx}:{now_date.isoformat()}".encode("utf-8")
    roll = int(hashlib.sha256(seed).hexdigest()[:8], 16) / 0xFFFFFFFF
    spot_check_triggered = require_critic or (roll < spot_rate)

    return {
        "domain": dom_key,
        "domain_name": dom_obj.get("name", dom_key),
        "command": command,
        "evaluated_at": now_date.isoformat(),
        **decay_info,
        "mode": mode,
        "action": action,
        "spot_check_rate": spot_rate,
        "require_critic": require_critic,
        "spot_check_triggered": spot_check_triggered,
        "runs": int(dom_obj.get("runs", 0)),
        "failures": int(dom_obj.get("failures", 0)),
    }


def apply_decay_all(policy_data: dict, now_date: dt.date) -> list:
    cfg = policy_data.get("policy", {})
    changes = []
    for dom_key, dom_obj in sorted(policy_data.get("domains", {}).items()):
        info = compute_decayed_score(dom_obj, cfg, now_date)
        if info["decay_penalty"] > 0:
            dom_obj["trust_score"] = info["effective_score"]
            dom_obj["last_decay_at"] = now_date.isoformat()
            changes.append({"domain": dom_key, **info})
    return changes


def record_telemetry(
    policy_path: str,
    telemetry_path: str,
    domain: str,
    command: str,
    outcome: str,
    now_date: dt.date,
    model: str = "ollama/qwen3.5:9b",
    savings: str = "",
    notes: str = "",
) -> dict:
    policy_data = load_policy(policy_path)
    dom_key = domain.upper().strip()
    if dom_key not in policy_data.get("domains", {}):
        raise ValueError(f"Unknown domain: {dom_key}")

    cfg = policy_data.get("policy", {})
    dom_obj = policy_data["domains"][dom_key]
    decay_info = compute_decayed_score(dom_obj, cfg, now_date)
    score = decay_info["effective_score"]

    outcome_norm = outcome.lower().strip()
    if outcome_norm == "pass":
        new_score = min(int(cfg.get("max_score", 100)), score + int(cfg.get("pass_reward_points", 2)))
    elif outcome_norm in ("fail", "drift"):
        new_score = max(int(cfg.get("min_score", 0)), score - int(cfg.get("fail_penalty_points", 10)))
        dom_obj["failures"] = int(dom_obj.get("failures", 0)) + 1
    else:
        raise ValueError("Outcome must be 'pass', 'fail', or 'drift'")

    dom_obj["trust_score"] = new_score
    dom_obj["last_active"] = now_date.isoformat()
    dom_obj["runs"] = int(dom_obj.get("runs", 0)) + 1
    save_policy(policy_path, policy_data)

    # Append event to telemetry log
    os.makedirs(os.path.dirname(os.path.abspath(telemetry_path)), exist_ok=True)
    telemetry = {"schema_version": "400.0.0", "events": []}
    if os.path.isfile(telemetry_path):
        try:
            with open(telemetry_path, "r", encoding="utf-8") as f:
                telemetry = json.load(f)
        except Exception:
            telemetry = {"schema_version": "400.0.0", "events": []}

    event = {
        "timestamp": now_date.isoformat(),
        "domain": dom_key,
        "command": command,
        "outcome": outcome_norm,
        "model": model,
        "score_before": score,
        "score_after": new_score,
        "savings": savings,
        "notes": notes,
    }
    telemetry.setdefault("events", []).append(event)
    with open(telemetry_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(telemetry, f, indent=2, ensure_ascii=False)
        f.write("\n")

    return event


def run_self_test() -> None:
    with tempfile.TemporaryDirectory(prefix="aios-guardrail-") as tmp:
        pol_path = os.path.join(tmp, "trust_decay.json")
        tel_path = os.path.join(tmp, "aios_telemetry.json")
        base = load_policy(DEFAULT_POLICY)
        base["domains"]["DOM-F"]["trust_score"] = 95
        base["domains"]["DOM-F"]["last_active"] = "2026-12-26"
        base["domains"]["DOM-D"]["trust_score"] = 72
        base["domains"]["DOM-D"]["last_active"] = "2026-10-20"  # 67 days inactive -> -4 pts -> 68 (<70)
        save_policy(pol_path, base)

        now = dt.date(2026, 12, 26)
        loaded = load_policy(pol_path)

        res_high = evaluate_enforcement("DOM-F", "/eval-builder", loaded, now)
        assert res_high["mode"] == "LOW_TCO_AUTONOMOUS", res_high
        assert res_high["spot_check_rate"] == 0.01, res_high
        assert res_high["require_critic"] is False, res_high

        res_low = evaluate_enforcement("DOM-D", "/rfp-shred", loaded, now)
        assert res_low["decay_penalty"] == 4, res_low
        assert res_low["effective_score"] == 68, res_low
        assert res_low["mode"] == "FORCE_CROSS_MODEL_CRITIC", res_low
        assert res_low["require_critic"] is True, res_low

        ev_fail = record_telemetry(pol_path, tel_path, "DOM-F", "/eval-builder", "fail", now)
        assert ev_fail["score_after"] == 85, ev_fail
        ev_pass = record_telemetry(pol_path, tel_path, "DOM-F", "/eval-builder", "pass", now)
        assert ev_pass["score_after"] == 87, ev_pass
        assert os.path.isfile(tel_path)

    print("[OK] guardrail_engine.py self-test passed (90+ low-TCO 1%, 60d decay -4, <70 FORCE_CROSS_MODEL_CRITIC, telemetry log).")


def main() -> None:
    ap = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v400.0.0 Trust & Decay Engine")
    ap.add_argument("--self-test", action="store_true", help="Run offline deterministic self-test")
    sub = ap.add_subparsers(dest="cmd")

    p_status = sub.add_parser("status")
    p_status.add_argument("--policy", default=DEFAULT_POLICY)
    p_status.add_argument("--now", default=dt.date.today().isoformat())
    p_status.add_argument("--json", action="store_true")

    p_check = sub.add_parser("check")
    p_check.add_argument("--domain", required=True)
    p_check.add_argument("--command", default="/audit")
    p_check.add_argument("--policy", default=DEFAULT_POLICY)
    p_check.add_argument("--now", default=dt.date.today().isoformat())
    p_check.add_argument("--json", action="store_true")

    p_record = sub.add_parser("record")
    p_record.add_argument("--domain", required=True)
    p_record.add_argument("--command", required=True)
    p_record.add_argument("--outcome", required=True, choices=["pass", "fail", "drift"])
    p_record.add_argument("--model", default="ollama/qwen3.5:9b")
    p_record.add_argument("--savings", default="")
    p_record.add_argument("--notes", default="")
    p_record.add_argument("--policy", default=DEFAULT_POLICY)
    p_record.add_argument("--telemetry", default=DEFAULT_TELEMETRY)
    p_record.add_argument("--now", default=dt.date.today().isoformat())
    p_record.add_argument("--json", action="store_true")

    p_decay = sub.add_parser("decay")
    p_decay.add_argument("--policy", default=DEFAULT_POLICY)
    p_decay.add_argument("--now", default=dt.date.today().isoformat())
    p_decay.add_argument("--write", action="store_true")
    p_decay.add_argument("--json", action="store_true")

    args = ap.parse_args()
    if args.self_test:
        run_self_test()
        return

    if args.cmd == "status":
        now = parse_date(args.now)
        pol = load_policy(args.policy)
        rows = [evaluate_enforcement(d, "/status", pol, now) for d in sorted(pol.get("domains", {}))]
        if args.json:
            print(json.dumps({"evaluated_at": now.isoformat(), "domains": rows}, indent=2, ensure_ascii=False))
            return
        print(f"ATILLAYALCIN_AI_OS v400.0.0 Trust & Decay Status ({now.isoformat()})")
        for r in rows:
            print(
                f"  {r['domain']} | score={r['effective_score']:>3} (raw={r['raw_score']}, decay=-{r['decay_penalty']}) "
                f"| mode={r['mode']} | spot={int(r['spot_check_rate']*100)}% | {r['domain_name']}"
            )
        return

    if args.cmd == "check":
        now = parse_date(args.now)
        pol = load_policy(args.policy)
        res = evaluate_enforcement(args.domain, args.command, pol, now)
        if args.json:
            print(json.dumps(res, indent=2, ensure_ascii=False))
            return
        print(
            f"[TRUST] {res['domain']} ({res['command']}) -> score={res['effective_score']}/100 "
            f"| mode={res['mode']} | spot_check={int(res['spot_check_rate']*100)}% "
            f"| require_critic={res['require_critic']}"
        )
        return

    if args.cmd == "record":
        now = parse_date(args.now)
        ev = record_telemetry(
            args.policy,
            args.telemetry,
            args.domain,
            args.command,
            args.outcome,
            now,
            model=args.model,
            savings=args.savings,
            notes=args.notes,
        )
        if args.json:
            print(json.dumps(ev, indent=2, ensure_ascii=False))
            return
        print(
            f"[OK] Telemetry recorded: {ev['domain']} {ev['command']} ({ev['outcome']}) "
            f"score {ev['score_before']} -> {ev['score_after']}"
        )
        return

    if args.cmd == "decay":
        now = parse_date(args.now)
        pol = load_policy(args.policy)
        changes = apply_decay_all(pol, now)
        if args.write and changes:
            save_policy(args.policy, pol)
        if args.json:
            print(json.dumps({"evaluated_at": now.isoformat(), "written": bool(args.write and changes), "changes": changes}, indent=2, ensure_ascii=False))
            return
        if not changes:
            print(f"[OK] No domains exceeded inactivity decay threshold as of {now.isoformat()}.")
        else:
            print(f"[OK] Applied calendar decay to {len(changes)} domain(s) (written={args.write}):")
            for c in changes:
                print(f"  {c['domain']}: {c['raw_score']} -> {c['effective_score']} (-{c['decay_penalty']} pts, {c['inactive_days']}d inactive)")
        return

    ap.print_help()


if __name__ == "__main__":
    main()
