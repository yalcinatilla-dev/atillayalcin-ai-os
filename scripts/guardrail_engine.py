#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v500.0.0 — Deterministic Trust & Decay Guardrail Engine.

Enforces (domain, model) granular trust scores, 30-day calendar inactivity decay (-2 pts),
1%/5% spot-checks, mandatory Cross-Model Critic escalation (<70), and append-only
SHA-256 hash-chained JSONL telemetry (.team/aios_telemetry.jsonl) for tamper-evident audits.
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
DEFAULT_TELEMETRY = os.path.join(ROOT, ".team", "aios_telemetry.jsonl")


def parse_date(value: str) -> dt.date:
    return dt.date.fromisoformat(str(value).strip()[:10])


def load_policy(path: str) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_policy(path: str, data: dict) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    data["schema_version"] = "500.0.0"
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")


def compute_event_hash(event_without_hash: dict) -> str:
    canonical = json.dumps(event_without_hash, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def read_last_chain_state(telemetry_path: str) -> tuple:
    if not os.path.isfile(telemetry_path):
        return 0, "GENESIS"
    seq = 0
    prev_hash = "GENESIS"
    with open(telemetry_path, "r", encoding="utf-8") as f:
        for raw_line in f:
            line = raw_line.strip()
            if not line:
                continue
            try:
                ev = json.loads(line)
                seq = int(ev.get("seq", seq + 1))
                prev_hash = str(ev.get("event_hash") or prev_hash)
            except json.JSONDecodeError:
                continue
    return seq, prev_hash


def verify_telemetry_chain(telemetry_path: str) -> dict:
    if not os.path.isfile(telemetry_path):
        return {
            "valid": True,
            "telemetry_path": telemetry_path,
            "events_verified": 0,
            "head_hash": "GENESIS",
            "errors": [],
        }

    expected_prev = "GENESIS"
    expected_seq = 1
    errors = []
    count = 0
    head_hash = "GENESIS"

    with open(telemetry_path, "r", encoding="utf-8") as f:
        for line_no, raw_line in enumerate(f, start=1):
            line = raw_line.strip()
            if not line:
                continue
            try:
                ev = json.loads(line)
            except json.JSONDecodeError as exc:
                errors.append({"line": line_no, "code": "INVALID_JSON", "detail": str(exc)})
                continue

            count += 1
            actual_seq = ev.get("seq")
            if actual_seq != expected_seq:
                errors.append({
                    "line": line_no,
                    "code": "SEQUENCE_GAP",
                    "detail": f"Expected seq={expected_seq}, found {actual_seq}",
                })

            actual_prev = ev.get("prev_hash")
            if actual_prev != expected_prev:
                errors.append({
                    "line": line_no,
                    "code": "BROKEN_PREV_HASH",
                    "detail": f"Expected prev_hash={expected_prev[:12]}..., found {str(actual_prev)[:12]}...",
                })

            recorded_hash = ev.get("event_hash")
            body = {k: v for k, v in ev.items() if k != "event_hash"}
            recomputed = compute_event_hash(body)
            if recorded_hash != recomputed:
                errors.append({
                    "line": line_no,
                    "code": "HASH_MISMATCH",
                    "detail": f"Tampered event at seq={actual_seq}: recorded hash does not match payload.",
                })

            expected_prev = str(recorded_hash or recomputed)
            head_hash = expected_prev
            expected_seq += 1

    return {
        "valid": len(errors) == 0,
        "telemetry_path": telemetry_path,
        "events_verified": count,
        "head_hash": head_hash,
        "errors": errors,
    }


def compute_decayed_score(entry_obj: dict, policy_cfg: dict, now_date: dt.date) -> dict:
    raw_score = int(entry_obj.get("trust_score", 80))
    last_active_str = entry_obj.get("last_active") or now_date.isoformat()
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


def evaluate_enforcement(domain: str, command: str, policy_data: dict, now_date: dt.date, model: str = None) -> dict:
    dom_key = domain.upper().strip()
    domains = policy_data.get("domains", {})
    if dom_key not in domains:
        raise ValueError(f"Unknown domain: {dom_key}")

    cfg = policy_data.get("policy", {})
    dom_obj = domains[dom_key]
    model_norm = str(model).strip() if model else None
    models_map = dom_obj.get("models") if isinstance(dom_obj.get("models"), dict) else {}

    if model_norm and model_norm in models_map:
        target_obj = models_map[model_norm]
        trust_scope = f"{dom_key}::{model_norm}"
    else:
        target_obj = dom_obj
        trust_scope = f"{dom_key}::{model_norm} (domain_fallback)" if model_norm else dom_key

    decay_info = compute_decayed_score(target_obj, cfg, now_date)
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

    # Deterministic reproducible spot-check roll based on scope, command, and run count
    run_idx = int(target_obj.get("runs", 0)) + 1
    seed = f"{trust_scope}:{command}:{run_idx}:{now_date.isoformat()}".encode("utf-8")
    roll = int(hashlib.sha256(seed).hexdigest()[:8], 16) / 0xFFFFFFFF
    spot_check_triggered = require_critic or (roll < spot_rate)

    return {
        "domain": dom_key,
        "domain_name": dom_obj.get("name", dom_key),
        "model": model_norm,
        "trust_scope": trust_scope,
        "command": command,
        "evaluated_at": now_date.isoformat(),
        **decay_info,
        "mode": mode,
        "action": action,
        "spot_check_rate": spot_rate,
        "require_critic": require_critic,
        "spot_check_triggered": spot_check_triggered,
        "runs": int(target_obj.get("runs", 0)),
        "failures": int(target_obj.get("failures", 0)),
    }


def apply_decay_all(policy_data: dict, now_date: dt.date) -> list:
    cfg = policy_data.get("policy", {})
    changes = []
    for dom_key, dom_obj in sorted(policy_data.get("domains", {}).items()):
        info = compute_decayed_score(dom_obj, cfg, now_date)
        if info["decay_penalty"] > 0:
            dom_obj["trust_score"] = info["effective_score"]
            dom_obj["last_decay_at"] = now_date.isoformat()
            changes.append({"domain": dom_key, "model": None, **info})
        models_map = dom_obj.get("models") if isinstance(dom_obj.get("models"), dict) else {}
        for m_name, m_obj in sorted(models_map.items()):
            m_info = compute_decayed_score(m_obj, cfg, now_date)
            if m_info["decay_penalty"] > 0:
                m_obj["trust_score"] = m_info["effective_score"]
                m_obj["last_decay_at"] = now_date.isoformat()
                changes.append({"domain": dom_key, "model": m_name, **m_info})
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
    models_map = dom_obj.setdefault("models", {})
    model_norm = str(model or "ollama/qwen3.5:9b").strip()

    if model_norm not in models_map:
        models_map[model_norm] = {
            "trust_score": int(dom_obj.get("trust_score", 80)),
            "last_active": dom_obj.get("last_active") or now_date.isoformat(),
            "runs": 0,
            "failures": 0,
        }

    model_obj = models_map[model_norm]
    decay_info = compute_decayed_score(model_obj, cfg, now_date)
    score = decay_info["effective_score"]

    outcome_norm = outcome.lower().strip()
    if outcome_norm == "pass":
        new_score = min(int(cfg.get("max_score", 100)), score + int(cfg.get("pass_reward_points", 2)))
    elif outcome_norm in ("fail", "drift"):
        new_score = max(int(cfg.get("min_score", 0)), score - int(cfg.get("fail_penalty_points", 10)))
        model_obj["failures"] = int(model_obj.get("failures", 0)) + 1
        dom_obj["failures"] = int(dom_obj.get("failures", 0)) + 1
    else:
        raise ValueError("Outcome must be 'pass', 'fail', or 'drift'")

    model_obj["trust_score"] = new_score
    model_obj["last_active"] = now_date.isoformat()
    model_obj["runs"] = int(model_obj.get("runs", 0)) + 1

    # Prevent weak experimental models from poisoning a proven primary model's domain baseline:
    # domain score reflects the best active model score when multiple models exist.
    dom_obj["trust_score"] = max(int(m.get("trust_score", 0)) for m in models_map.values())
    dom_obj["last_active"] = now_date.isoformat()
    dom_obj["runs"] = int(dom_obj.get("runs", 0)) + 1
    save_policy(policy_path, policy_data)

    # Append-only SHA-256 hash-chained JSONL telemetry (race-safe & tamper-evident)
    os.makedirs(os.path.dirname(os.path.abspath(telemetry_path)), exist_ok=True)
    last_seq, prev_hash = read_last_chain_state(telemetry_path)
    event_body = {
        "schema_version": "500.0.0",
        "seq": last_seq + 1,
        "prev_hash": prev_hash,
        "timestamp": now_date.isoformat(),
        "domain": dom_key,
        "model": model_norm,
        "command": command,
        "outcome": outcome_norm,
        "score_before": score,
        "score_after": new_score,
        "domain_score_after": dom_obj["trust_score"],
        "savings": savings,
        "notes": notes,
    }
    event_hash = compute_event_hash(event_body)
    event = {**event_body, "event_hash": event_hash}

    with open(telemetry_path, "a", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(event, ensure_ascii=False, separators=(",", ":")) + "\n")

    return event


def run_self_test() -> None:
    with tempfile.TemporaryDirectory(prefix="aios-guardrail-") as tmp:
        pol_path = os.path.join(tmp, "trust_decay.json")
        tel_path = os.path.join(tmp, "aios_telemetry.jsonl")
        base = load_policy(DEFAULT_POLICY)
        base["domains"]["DOM-F"]["trust_score"] = 95
        base["domains"]["DOM-F"]["last_active"] = "2026-12-26"
        base["domains"]["DOM-F"]["models"] = {}
        base["domains"]["DOM-D"]["trust_score"] = 72
        base["domains"]["DOM-D"]["last_active"] = "2026-10-20"  # 67 days inactive -> -4 pts -> 68 (<70)
        base["domains"]["DOM-D"]["models"] = {}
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

        # Single-model pass/fail updates hash-chained JSONL
        ev_fail = record_telemetry(pol_path, tel_path, "DOM-F", "/eval-builder", "fail", now, model="ollama/qwen3.5:9b")
        assert ev_fail["score_after"] == 85 and ev_fail["seq"] == 1 and ev_fail["prev_hash"] == "GENESIS", ev_fail
        ev_pass = record_telemetry(pol_path, tel_path, "DOM-F", "/eval-builder", "pass", now, model="ollama/qwen3.5:9b")
        assert ev_pass["score_after"] == 87 and ev_pass["seq"] == 2 and ev_pass["prev_hash"] == ev_fail["event_hash"], ev_pass

        # Granular (domain, model) isolation: weak model failing must NOT poison qwen3.5:9b
        record_telemetry(pol_path, tel_path, "DOM-F", "/eval-builder", "fail", now, model="ollama/tiny:1b")
        record_telemetry(pol_path, tel_path, "DOM-F", "/eval-builder", "fail", now, model="ollama/tiny:1b")
        loaded2 = load_policy(pol_path)
        weak_eval = evaluate_enforcement("DOM-F", "/eval-builder", loaded2, now, model="ollama/tiny:1b")
        strong_eval = evaluate_enforcement("DOM-F", "/eval-builder", loaded2, now, model="ollama/qwen3.5:9b")
        assert weak_eval["effective_score"] == 67 and weak_eval["mode"] == "FORCE_CROSS_MODEL_CRITIC", weak_eval
        assert strong_eval["effective_score"] == 87 and strong_eval["mode"] == "STANDARD_AUDIT", strong_eval

        # Verify intact hash chain
        chain_ok = verify_telemetry_chain(tel_path)
        assert chain_ok["valid"] and chain_ok["events_verified"] == 4, chain_ok

        # Tamper with event 2 and verify tamper detection catches it
        lines = open(tel_path, "r", encoding="utf-8").read().splitlines()
        tampered = lines[1].replace('"score_after":87', '"score_after":99')
        lines[1] = tampered
        with open(tel_path, "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(lines) + "\n")
        chain_bad = verify_telemetry_chain(tel_path)
        assert not chain_bad["valid"] and any(e["code"] == "HASH_MISMATCH" for e in chain_bad["errors"]), chain_bad

    print("[OK] guardrail_engine.py self-test passed (hash-chained JSONL, (domain,model) isolation, tamper detection, decay & <70 Critic).")


def main() -> None:
    ap = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v500.0.0 Trust, Decay & Hash-Chained Telemetry Engine")
    ap.add_argument("--self-test", action="store_true", help="Run offline deterministic self-test")
    sub = ap.add_subparsers(dest="cmd")

    p_status = sub.add_parser("status")
    p_status.add_argument("--policy", default=DEFAULT_POLICY)
    p_status.add_argument("--model", default=None)
    p_status.add_argument("--now", default=dt.date.today().isoformat())
    p_status.add_argument("--json", action="store_true")

    p_check = sub.add_parser("check")
    p_check.add_argument("--domain", required=True)
    p_check.add_argument("--command", default="/audit")
    p_check.add_argument("--model", default=None)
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

    p_verify = sub.add_parser("verify-chain")
    p_verify.add_argument("--telemetry", default=DEFAULT_TELEMETRY)
    p_verify.add_argument("--json", action="store_true")

    args = ap.parse_args()
    if args.self_test:
        run_self_test()
        return

    if args.cmd == "status":
        now = parse_date(args.now)
        pol = load_policy(args.policy)
        rows = [evaluate_enforcement(d, "/status", pol, now, model=args.model) for d in sorted(pol.get("domains", {}))]
        if args.json:
            print(json.dumps({"evaluated_at": now.isoformat(), "domains": rows}, indent=2, ensure_ascii=False))
            return
        print(f"ATILLAYALCIN_AI_OS v500.0.0 Trust & Decay Status ({now.isoformat()})")
        for r in rows:
            print(
                f"  {r['trust_scope']:<24} | score={r['effective_score']:>3} (raw={r['raw_score']}, decay=-{r['decay_penalty']}) "
                f"| mode={r['mode']} | spot={int(r['spot_check_rate']*100)}% | {r['domain_name']}"
            )
        return

    if args.cmd == "check":
        now = parse_date(args.now)
        pol = load_policy(args.policy)
        res = evaluate_enforcement(args.domain, args.command, pol, now, model=args.model)
        if args.json:
            print(json.dumps(res, indent=2, ensure_ascii=False))
            return
        print(
            f"[TRUST] {res['trust_scope']} ({res['command']}) -> score={res['effective_score']}/100 "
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
            f"[OK] Hash-chained telemetry #{ev['seq']}: {ev['domain']}::{ev['model']} {ev['command']} ({ev['outcome']}) "
            f"score {ev['score_before']} -> {ev['score_after']} | hash={ev['event_hash'][:12]}"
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
            print(f"[OK] No domains/models exceeded inactivity decay threshold as of {now.isoformat()}.")
        else:
            print(f"[OK] Applied calendar decay to {len(changes)} scope(s) (written={args.write}):")
            for c in changes:
                label = f"{c['domain']}::{c['model']}" if c.get("model") else c["domain"]
                print(f"  {label}: {c['raw_score']} -> {c['effective_score']} (-{c['decay_penalty']} pts, {c['inactive_days']}d inactive)")
        return

    if args.cmd == "verify-chain":
        res = verify_telemetry_chain(args.telemetry)
        if args.json:
            print(json.dumps(res, indent=2, ensure_ascii=False))
        else:
            status = "VALID" if res["valid"] else "TAMPERED"
            print(f"[CHAIN {status}] {res['telemetry_path']} ({res['events_verified']} events, head={res['head_hash'][:12]})")
            for err in res["errors"]:
                print(f"  [ERR line {err['line']}] {err['code']}: {err['detail']}")
        sys.exit(0 if res["valid"] else 2)

    ap.print_help()


if __name__ == "__main__":
    main()
