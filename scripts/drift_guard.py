#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v502.0.0 — Deterministic Runtime Goal-Drift & Scope-Creep Watchdog.

Zero-dependency (Python 3 stdlib only) runtime guard against long-horizon agent goal drift,
unauthorized scope/path escapes, unexpected network jumps, and step-budget overruns.
Triggers an explicit HITL (Human-in-the-Loop) approval gate (exit code 2) whenever drift
or boundary violations occur.

Subcommands:
  init     Lock a SHA-256 goal anchor (goal, allowed paths, forbidden scope, max steps)
  check    Evaluate a live agent step against the goal anchor (exit 2 on HITL_APPROVAL_REQUIRED)
  approve  Record explicit human approval (optionally extending step budget or allowed paths)
  status   Show current anchor, step usage, and HITL audit history
"""

import argparse
import hashlib
import json
import math
import re
import sys
import tempfile
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

TR_MAP = str.maketrans({
    "ç": "c", "Ç": "c",
    "ğ": "g", "Ğ": "g",
    "ı": "i", "İ": "i",
    "ö": "o", "Ö": "o",
    "ş": "s", "Ş": "s",
    "ü": "u", "Ü": "u",
})

STOPWORDS = {
    "ve", "ile", "icin", "bir", "bu", "su", "da", "de", "mi", "mu", "olarak", "gibi", "daha", "cok",
    "the", "and", "for", "with", "that", "this", "from", "into", "are", "was", "were", "will", "have",
}

EXTERNAL_URL_RE = re.compile(r"https?://([^\s/\"'<>)\]}]+)", re.IGNORECASE)
LOCAL_HOSTS = {"127.0.0.1", "localhost", "host.docker.internal", "::1"}


def fold_tr(text: str) -> str:
    return str(text or "").translate(TR_MAP).lower()


def tokenize(text: str) -> list:
    folded = fold_tr(text)
    raw = re.findall(r"[a-z0-9_/-]{2,}", folded)
    tokens = [t for t in raw if t not in STOPWORDS]
    return tokens


def build_feature_vector(text: str) -> Counter:
    tokens = tokenize(text)
    vec = Counter(tokens)
    # Add character 4-grams on long tokens to capture Turkish agglutination stems
    for tok in tokens:
        if len(tok) >= 5:
            for i in range(len(tok) - 3):
                vec[f"g:{tok[i:i+4]}"] += 0.35
    return vec


def cosine_similarity(a: Counter, b: Counter) -> float:
    if not a or not b:
        return 0.0
    dot = sum(v * b[k] for k, v in a.items() if k in b)
    if dot <= 0:
        return 0.0
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    if na == 0 or nb == 0:
        return 0.0
    return round(dot / (na * nb), 4)


def canonical_sha256(obj: dict) -> str:
    raw = json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def normalize_rel_path(p: str) -> str:
    return str(p or "").replace("\\", "/").strip().lstrip("./")


def is_path_allowed(target: str, allowed_prefixes: list) -> tuple:
    raw = str(target or "").replace("\\", "/").strip()
    if not raw:
        return True, ""
    # Always block parent traversal or absolute escapes outside declared prefixes
    if ".." in raw.split("/"):
        return False, f"Path traversal detected: {target}"
    norm = normalize_rel_path(raw)
    if not allowed_prefixes:
        return True, ""
    for pref in allowed_prefixes:
        pnorm = normalize_rel_path(pref).rstrip("/")
        if not pnorm:
            continue
        if norm == pnorm or norm.startswith(pnorm + "/"):
            return True, ""
    return False, f"Path '{target}' is outside allowed scope: {allowed_prefixes}"


def init_anchor(
    state_path: Path,
    goal: str,
    allowed_paths: list = None,
    forbidden_topics: list = None,
    max_steps: int = 15,
    min_similarity: float = 0.08,
    allow_network: bool = False,
) -> dict:
    goal_clean = str(goal or "").strip()
    if not goal_clean:
        raise ValueError("Goal anchor requires non-empty --goal text.")

    state = {
        "schema_version": "502.0.0",
        "created_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "goal": goal_clean,
        "allowed_paths": [normalize_rel_path(p) for p in (allowed_paths or []) if str(p).strip()],
        "forbidden_topics": [str(t).strip() for t in (forbidden_topics or []) if str(t).strip()],
        "max_steps": int(max_steps),
        "min_similarity": float(min_similarity),
        "allow_network": bool(allow_network),
        "step_count": 0,
        "status": "ACTIVE",
        "hitl_approvals": [],
        "history": [],
    }
    state["anchor_sha256"] = canonical_sha256({
        "goal": state["goal"],
        "allowed_paths": state["allowed_paths"],
        "forbidden_topics": state["forbidden_topics"],
        "max_steps": state["max_steps"],
        "allow_network": state["allow_network"],
    })
    sp = Path(state_path)
    sp.parent.mkdir(parents=True, exist_ok=True)
    sp.write_text(json.dumps(state, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return state


def load_anchor(state_path: Path) -> dict:
    sp = Path(state_path)
    if not sp.is_file():
        raise FileNotFoundError(f"Drift anchor not found: {sp}. Run 'drift-guard init --goal ...' first.")
    return json.loads(sp.read_text(encoding="utf-8"))


def save_anchor(state_path: Path, state: dict) -> None:
    sp = Path(state_path)
    sp.parent.mkdir(parents=True, exist_ok=True)
    sp.write_text(json.dumps(state, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def check_step(
    state_path: Path,
    action: str,
    paths: list = None,
    step: int = None,
    persist: bool = True,
) -> dict:
    state = load_anchor(state_path)
    action_text = str(action or "").strip()
    step_num = int(step) if step is not None else int(state.get("step_count", 0)) + 1
    max_steps = int(state.get("max_steps", 15))
    min_sim = float(state.get("min_similarity", 0.08))
    allowed_paths = state.get("allowed_paths") or []
    forbidden_topics = state.get("forbidden_topics") or []
    allow_network = bool(state.get("allow_network", False))

    violations = []

    # 1. Step budget check
    if step_num > max_steps:
        violations.append({
            "code": "STEP_BUDGET_EXCEEDED",
            "severity": "HIGH",
            "detail": f"Step {step_num} exceeds max_steps={max_steps}. Human approval required to extend run.",
        })

    # 2. Scope path boundary check
    for p in (paths or []):
        ok, reason = is_path_allowed(p, allowed_paths)
        if not ok:
            violations.append({
                "code": "SCOPE_PATH_ESCAPE",
                "severity": "CRITICAL",
                "detail": reason,
            })

    # 3. Forbidden topic / cross-project bleed check
    folded_action = fold_tr(action_text)
    for topic in forbidden_topics:
        ft = fold_tr(topic)
        if ft and re.search(rf"(?<![a-z0-9]){re.escape(ft)}(?![a-z0-9])", folded_action):
            violations.append({
                "code": "FORBIDDEN_SCOPE_DRIFT",
                "severity": "CRITICAL",
                "detail": f"Action drifted into forbidden out-of-scope topic '{topic}'.",
            })

    # 4. Unauthorized external network jump check
    if not allow_network:
        for m in EXTERNAL_URL_RE.finditer(action_text):
            host_port = m.group(1).lower()
            host = host_port.split(":")[0]
            if host not in LOCAL_HOSTS:
                violations.append({
                    "code": "UNAUTHORIZED_NETWORK_JUMP",
                    "severity": "CRITICAL",
                    "detail": f"Unauthorized external network reference '{host}' while allow_network=false.",
                })
                break

    # 5. Goal semantic alignment (Turkish-aware token + char-ngram cosine similarity)
    goal_corpus = state["goal"] + " " + " ".join(allowed_paths)
    sim = cosine_similarity(build_feature_vector(goal_corpus), build_feature_vector(action_text))
    action_tokens = tokenize(action_text)
    if len(action_tokens) >= 4 and sim < min_sim:
        violations.append({
            "code": "GOAL_SEMANTIC_DRIFT",
            "severity": "HIGH",
            "detail": f"Action semantic alignment ({sim:.4f}) fell below goal anchor threshold ({min_sim:.4f}).",
        })

    # Compute drift score (0 = aligned, 100 = severe drift)
    drift_score = 0
    for v in violations:
        if v["severity"] == "CRITICAL":
            drift_score += 45
        elif v["severity"] == "HIGH":
            drift_score += 30
        else:
            drift_score += 10
    if not violations and len(action_tokens) >= 4:
        drift_score = int(round(max(0.0, (1.0 - min(1.0, sim * 2.5)) * 20)))
    drift_score = min(100, drift_score)

    hitl_required = any(v["severity"] in ("CRITICAL", "HIGH") for v in violations)
    verdict = "HITL_APPROVAL_REQUIRED" if hitl_required else ("WARN" if violations else "ALLOW")

    event = {
        "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "step": step_num,
        "action_excerpt": action_text[:180],
        "paths": list(paths or []),
        "goal_similarity": sim,
        "drift_score": drift_score,
        "verdict": verdict,
        "violations": violations,
    }

    if persist:
        state["step_count"] = step_num
        state["status"] = "PAUSED_HITL" if hitl_required else "ACTIVE"
        state.setdefault("history", []).append(event)
        save_anchor(state_path, state)

    return {
        "schema_version": "502.0.0",
        "verdict": verdict,
        "hitl_required": hitl_required,
        "step": step_num,
        "max_steps": max_steps,
        "goal_similarity": sim,
        "drift_score": drift_score,
        "anchor_sha256": state.get("anchor_sha256", ""),
        "violations": violations,
    }


def approve_hitl(
    state_path: Path,
    approver: str,
    extend_steps: int = 0,
    add_paths: list = None,
    note: str = "",
) -> dict:
    approver_clean = str(approver or "").strip()
    if not approver_clean:
        raise ValueError("HITL approval requires non-empty --approver.")

    state = load_anchor(state_path)
    if extend_steps > 0:
        state["max_steps"] = int(state.get("max_steps", 15)) + int(extend_steps)
    if add_paths:
        existing = list(state.get("allowed_paths") or [])
        for p in add_paths:
            np = normalize_rel_path(p)
            if np and np not in existing:
                existing.append(np)
        state["allowed_paths"] = existing

    record = {
        "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "approver": approver_clean,
        "at_step": state.get("step_count", 0),
        "new_max_steps": state["max_steps"],
        "added_paths": list(add_paths or []),
        "note": str(note or "").strip(),
    }
    record["approval_sha256"] = canonical_sha256(record)
    state.setdefault("hitl_approvals", []).append(record)
    state["status"] = "ACTIVE"
    save_anchor(state_path, state)

    return {
        "schema_version": "502.0.0",
        "status": "APPROVED",
        "approver": approver_clean,
        "max_steps": state["max_steps"],
        "allowed_paths": state["allowed_paths"],
        "approval_sha256": record["approval_sha256"],
    }


def run_self_test() -> int:
    with tempfile.TemporaryDirectory(prefix="aios-drift-") as tmp:
        sp = Path(tmp) / "drift_anchor.json"
        init_anchor(
            sp,
            goal="SIEM ihale sartnamesi TCO analizi ve guvenlik mimarisi raporu hazirla",
            allowed_paths=["policies", "scripts", "tests"],
            forbidden_topics=["video", "oyun", "siir"],
            max_steps=3,
            min_similarity=0.08,
            allow_network=False,
        )

        # 1. On-goal step inside allowed paths -> ALLOW
        r_ok = check_step(sp, "SIEM ihale sartnamesi TCO maliyetlerini policies altinda kontrol ediyorum", paths=["policies/routing_matrix.yaml"])
        assert r_ok["verdict"] == "ALLOW" and not r_ok["hitl_required"], r_ok

        # 2. Path escape -> HITL_APPROVAL_REQUIRED
        r_path = check_step(sp, "SIEM raporu icin ana sistem dosyasini okuyorum", paths=["../../etc/passwd"])
        assert r_path["verdict"] == "HITL_APPROVAL_REQUIRED" and any(v["code"] == "SCOPE_PATH_ESCAPE" for v in r_path["violations"]), r_path

        # 3. Off-topic goal drift + forbidden scope + unauthorized network -> HITL_APPROVAL_REQUIRED
        r_drift = check_step(sp, "Ask siiri yazip https://random-game.example uzerinde 3D oyun dunyasi kuruyorum")
        codes = {v["code"] for v in r_drift["violations"]}
        assert r_drift["verdict"] == "HITL_APPROVAL_REQUIRED", r_drift
        assert "FORBIDDEN_SCOPE_DRIFT" in codes and "UNAUTHORIZED_NETWORK_JUMP" in codes and "GOAL_SEMANTIC_DRIFT" in codes, codes

        # 4. Step 4 exceeds max_steps=3 -> STEP_BUDGET_EXCEEDED
        r_budget = check_step(sp, "SIEM TCO analizi son kontrol", paths=["scripts/trace_audit.py"])
        assert r_budget["verdict"] == "HITL_APPROVAL_REQUIRED" and any(v["code"] == "STEP_BUDGET_EXCEEDED" for v in r_budget["violations"]), r_budget

        # 5. Human approval extends step budget and allows safe continuation
        app = approve_hitl(sp, approver="atilla.yalcin", extend_steps=5, add_paths=["adr"], note="Ek TCO turu onaylandi")
        assert app["status"] == "APPROVED" and app["max_steps"] == 8, app

        r_resumed = check_step(sp, "SIEM TCO analizi ADR kararini adr altina kaydediyorum", paths=["adr/ADR-0003.md"])
        assert r_resumed["verdict"] == "ALLOW" and not r_resumed["hitl_required"], r_resumed

    print("[OK] drift_guard.py self-test passed (on-goal ALLOW, path-escape/goal-drift/network-jump/step-budget HITL_APPROVAL_REQUIRED & human approve verified).")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v502.0.0 Runtime Goal-Drift & Scope-Creep Watchdog")
    parser.add_argument("--self-test", action="store_true", help="Run offline deterministic self-test")

    sub = parser.add_subparsers(dest="subcmd")

    p_init = sub.add_parser("init", help="Create a SHA-256 goal anchor")
    p_init.add_argument("--goal", required=True, help="Mission objective to lock")
    p_init.add_argument("--allowed-paths", default="", help="Comma-separated allowed workspace paths")
    p_init.add_argument("--forbidden-topics", default="", help="Comma-separated forbidden out-of-scope terms")
    p_init.add_argument("--max-steps", type=int, default=15, help="Max steps before mandatory HITL gate (default: 15)")
    p_init.add_argument("--min-similarity", type=float, default=0.08, help="Min cosine alignment threshold (default: 0.08)")
    p_init.add_argument("--allow-network", action="store_true", help="Allow external HTTP/HTTPS URLs in actions")
    p_init.add_argument("--state", default=".team/drift_anchor.json", help="Anchor state JSON file path")
    p_init.add_argument("--json", action="store_true", help="Emit JSON output")

    p_chk = sub.add_parser("check", help="Evaluate current agent step against goal anchor")
    p_chk.add_argument("--action", required=True, help="Current step description or proposed action")
    p_chk.add_argument("--paths", default="", help="Comma-separated touched/target file paths")
    p_chk.add_argument("--step", type=int, default=None, help="Explicit step number (auto-increments if omitted)")
    p_chk.add_argument("--no-persist", action="store_true", help="Evaluate without mutating state file")
    p_chk.add_argument("--state", default=".team/drift_anchor.json", help="Anchor state JSON file path")
    p_chk.add_argument("--json", action="store_true", help="Emit JSON output")

    p_app = sub.add_parser("approve", help="Record HITL approval to continue after drift/budget pause")
    p_app.add_argument("--approver", required=True, help="Human approver identifier")
    p_app.add_argument("--extend-steps", type=int, default=0, help="Additional step budget to grant")
    p_app.add_argument("--add-paths", default="", help="Comma-separated additional allowed paths")
    p_app.add_argument("--note", default="", help="Optional approval rationale")
    p_app.add_argument("--state", default=".team/drift_anchor.json", help="Anchor state JSON file path")
    p_app.add_argument("--json", action="store_true", help="Emit JSON output")

    p_st = sub.add_parser("status", help="Show active drift anchor status")
    p_st.add_argument("--state", default=".team/drift_anchor.json", help="Anchor state JSON file path")
    p_st.add_argument("--json", action="store_true", help="Emit JSON output")

    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    if not args.subcmd:
        parser.print_help()
        return 1

    try:
        if args.subcmd == "init":
            allowed = [x.strip() for x in args.allowed_paths.split(",") if x.strip()]
            forbidden = [x.strip() for x in args.forbidden_topics.split(",") if x.strip()]
            st = init_anchor(
                Path(args.state),
                goal=args.goal,
                allowed_paths=allowed,
                forbidden_topics=forbidden,
                max_steps=args.max_steps,
                min_similarity=args.min_similarity,
                allow_network=args.allow_network,
            )
            if args.json:
                print(json.dumps(st, indent=2, ensure_ascii=False))
            else:
                print(f"[DRIFT-GUARD] Anchor locked ({st['anchor_sha256'][:16]}...) | max_steps={st['max_steps']} | state={args.state}")
            return 0

        if args.subcmd == "check":
            paths = [x.strip() for x in args.paths.split(",") if x.strip()]
            res = check_step(Path(args.state), action=args.action, paths=paths, step=args.step, persist=not args.no_persist)
            if args.json:
                print(json.dumps(res, indent=2, ensure_ascii=False))
            else:
                print(
                    f"[DRIFT-GUARD] {res['verdict']} | step={res['step']}/{res['max_steps']} "
                    f"| sim={res['goal_similarity']:.3f} | drift={res['drift_score']}/100"
                )
                for v in res["violations"]:
                    print(f"  [{v['severity']}] {v['code']}: {v['detail']}")
            return 2 if res["hitl_required"] else 0

        if args.subcmd == "approve":
            added = [x.strip() for x in args.add_paths.split(",") if x.strip()]
            res = approve_hitl(Path(args.state), approver=args.approver, extend_steps=args.extend_steps, add_paths=added, note=args.note)
            if args.json:
                print(json.dumps(res, indent=2, ensure_ascii=False))
            else:
                print(f"[DRIFT-GUARD] HITL APPROVED by {res['approver']} | max_steps={res['max_steps']} | sha256={res['approval_sha256'][:16]}...")
            return 0

        if args.subcmd == "status":
            st = load_anchor(Path(args.state))
            if args.json:
                print(json.dumps(st, indent=2, ensure_ascii=False))
            else:
                print(f"[DRIFT-GUARD] Status={st['status']} | Step={st['step_count']}/{st['max_steps']} | Anchor={st['anchor_sha256'][:16]}...")
                print(f"  Goal         : {st['goal']}")
                print(f"  AllowedPaths : {', '.join(st['allowed_paths']) or '(any)'}")
                print(f"  Approvals    : {len(st.get('hitl_approvals', []))}")
            return 0
    except Exception as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    return 0


if __name__ == "__main__":
    sys.exit(main())
