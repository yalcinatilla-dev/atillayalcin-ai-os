#!/usr/bin/env python3
"""Atomic run checkpoint, SHA-256 approval gate, and /adr-log recorder.

Standard library only — zero external dependencies.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import secrets
import sys
import tempfile
from pathlib import Path

SECRET_PATTERNS = [
    re.compile(r"sk-[A-Za-z0-9]{16,}"),
    re.compile(r"AIza[0-9A-Za-z\-_]{20,}"),
    re.compile(r"ghp_[A-Za-z0-9]{20,}"),
    re.compile(r"(?i)(api[_-]?key|password|secret|token)\s*[:=]\s*\S{8,}"),
]


def utc_now() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def utc_stamp() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")


def check_no_secrets(text: str, field: str) -> None:
    if len(text) > 2000:
        raise ValueError(f"{field} exceeds 2000-character safety limit")
    for pat in SECRET_PATTERNS:
        if pat.search(text):
            raise ValueError(f"{field} appears to contain a secret or credential; refused")


def atomic_write_text(target: Path, content: str) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=str(target.parent), prefix=".tmp_")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(content)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, target)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise


def atomic_write_json(target: Path, payload: dict) -> None:
    atomic_write_text(target, json.dumps(payload, indent=2, ensure_ascii=False) + "\n")


def ensure_team_gitignore(root: Path) -> None:
    gi = root / ".team" / ".gitignore"
    if not gi.exists():
        atomic_write_text(gi, "*\n")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def runs_dir(root: Path) -> Path:
    return root / ".team" / "runs"


def resolve_run_id(root: Path, explicit_run: str | None) -> str | None:
    if explicit_run:
        return explicit_run
    cur = runs_dir(root) / "current"
    if cur.exists():
        val = cur.read_text(encoding="utf-8").strip()
        if val:
            return val
    if not runs_dir(root).exists():
        return None
    candidates = sorted(
        [p.name for p in runs_dir(root).iterdir() if p.is_dir() and (p / "run.json").exists()]
    )
    return candidates[-1] if candidates else None


def cmd_start_run(root: Path, args: argparse.Namespace) -> int:
    ensure_team_gitignore(root)
    run_id = f"{utc_stamp()}-{secrets.token_hex(3)}"
    rdir = runs_dir(root) / run_id
    (rdir / "events").mkdir(parents=True, exist_ok=True)
    (rdir / "approvals").mkdir(parents=True, exist_ok=True)
    payload = {
        "run_id": run_id,
        "created_at": utc_now(),
        "profile": args.profile,
        "stage": args.stage,
        "status": "running",
    }
    atomic_write_json(rdir / "run.json", payload)
    atomic_write_text(runs_dir(root) / "current", run_id + "\n")
    print(json.dumps(payload, ensure_ascii=False))
    return 0


def cmd_start_task(root: Path, args: argparse.Namespace) -> int:
    ensure_team_gitignore(root)
    run_id = resolve_run_id(root, args.run)
    if not run_id:
        print("No active run found. Call start-run first.", file=sys.stderr)
        return 1
    rdir = runs_dir(root) / run_id
    event = {
        "event": "task_started",
        "at": utc_now(),
        "run_id": run_id,
        "task_id": args.task,
        "stage": args.stage,
        "agent": args.agent,
        "attempt": args.attempt,
        "status": "running",
        "inputs": args.input or [],
    }
    fname = f"{utc_stamp()}-task_started-{args.task}-a{args.attempt}-{secrets.token_hex(3)}.json"
    atomic_write_json(rdir / "events" / fname, event)
    print(json.dumps(event, ensure_ascii=False))
    return 0


def cmd_finish_task(root: Path, args: argparse.Namespace) -> int:
    check_no_secrets(args.evidence or "", "evidence")
    check_no_secrets(args.next or "", "next")
    run_id = resolve_run_id(root, args.run)
    if not run_id:
        print("No active run found.", file=sys.stderr)
        return 1
    rdir = runs_dir(root) / run_id
    event = {
        "event": "task_finished",
        "at": utc_now(),
        "run_id": run_id,
        "task_id": args.task,
        "attempt": args.attempt,
        "status": args.status,
        "artifacts": args.artifact or [],
        "evidence": args.evidence or "",
        "next": args.next or "",
    }
    fname = f"{utc_stamp()}-task_finished-{args.task}-a{args.attempt}-{secrets.token_hex(3)}.json"
    atomic_write_json(rdir / "events" / fname, event)
    print(json.dumps(event, ensure_ascii=False))
    return 0


def cmd_approve(root: Path, args: argparse.Namespace) -> int:
    check_no_secrets(args.note or "", "note")
    run_id = resolve_run_id(root, args.run)
    if not run_id:
        print("No active run found.", file=sys.stderr)
        return 1
    art = (root / args.artifact).resolve()
    if not art.exists():
        print(f"Artifact not found: {args.artifact}", file=sys.stderr)
        return 1
    digest = sha256_file(art)
    approval = {
        "stage": args.stage,
        "artifact": args.artifact,
        "sha256": digest,
        "by": args.by,
        "approved_at": utc_now(),
        "note": args.note or "",
    }
    rdir = runs_dir(root) / run_id
    fname = f"{utc_stamp()}-{args.stage}-{secrets.token_hex(3)}.json"
    atomic_write_json(rdir / "approvals" / fname, approval)
    print(json.dumps(approval, ensure_ascii=False))
    return 0


def cmd_status(root: Path, args: argparse.Namespace) -> int:
    run_id = resolve_run_id(root, args.run)
    if not run_id:
        print(json.dumps({"run_id": None, "tasks": {}, "approvals": [], "warnings": []}))
        return 0
    rdir = runs_dir(root) / run_id
    tasks: dict[str, dict] = {}
    warnings: list[str] = []
    for ev_file in sorted((rdir / "events").glob("*.json")):
        try:
            ev = json.loads(ev_file.read_text(encoding="utf-8"))
        except Exception as exc:
            warnings.append(f"malformed event {ev_file.name}: {exc}")
            continue
        tid = ev.get("task_id", "unknown")
        tasks[tid] = ev
    approvals = []
    for ap_file in sorted((rdir / "approvals").glob("*.json")):
        try:
            ap = json.loads(ap_file.read_text(encoding="utf-8"))
        except Exception as exc:
            warnings.append(f"malformed approval {ap_file.name}: {exc}")
            continue
        art_path = root / ap.get("artifact", "")
        if not art_path.exists():
            ap["state"] = "missing_artifact"
        elif sha256_file(art_path) != ap.get("sha256"):
            ap["state"] = "stale"
        else:
            ap["state"] = "valid"
        approvals.append(ap)
    out = {"run_id": run_id, "tasks": tasks, "approvals": approvals, "warnings": warnings}
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0


def cmd_record_adr(root: Path, args: argparse.Namespace) -> int:
    for fld, val in [
        ("topic", args.topic),
        ("decision", args.decision),
        ("rationale", args.rationale),
        ("rejected", args.rejected),
        ("risks", args.risks),
    ]:
        check_no_secrets(val, fld)
    ensure_team_gitignore(root)
    ddir = root / ".team" / "decisions"
    ddir.mkdir(parents=True, exist_ok=True)
    existing = sorted(ddir.glob("ADR-*.md"))
    next_num = len(existing) + 1
    today = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    slug = re.sub(r"[^a-z0-9]+", "-", args.topic.lower()).strip("-")[:40] or "decision"
    fname = f"ADR-{next_num:03d}-{slug}.md"
    body = (
        f"# [ADR-LOG | {today} | {args.topic}]\n\n"
        f"- **Karar:** {args.decision}\n"
        f"- **Gerekçe:** {args.rationale}\n"
        f"- **Reddedilen Alternatifler & Sebebi:** {args.rejected}\n"
        f"- **Açık Riskler / Sonraki Adım:** {args.risks}\n"
    )
    target = ddir / fname
    atomic_write_text(target, body)
    print(json.dumps({"adr_file": str(target.relative_to(root)), "date": today}, ensure_ascii=False))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v321.0.0 run state helper")
    parser.add_argument("--root", default=".", help="Project root directory")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_sr = sub.add_parser("start-run")
    p_sr.add_argument("--profile", required=True)
    p_sr.add_argument("--stage", required=True)

    p_st = sub.add_parser("start-task")
    p_st.add_argument("--run")
    p_st.add_argument("--task", required=True)
    p_st.add_argument("--stage", required=True)
    p_st.add_argument("--agent", required=True)
    p_st.add_argument("--attempt", type=int, default=1)
    p_st.add_argument("--input", action="append")

    p_ft = sub.add_parser("finish-task")
    p_ft.add_argument("--run")
    p_ft.add_argument("--task", required=True)
    p_ft.add_argument("--attempt", type=int, default=1)
    p_ft.add_argument("--status", choices=["completed", "failed", "interrupted", "awaiting_approval"], required=True)
    p_ft.add_argument("--artifact", action="append")
    p_ft.add_argument("--evidence", default="")
    p_ft.add_argument("--next", default="")

    p_ap = sub.add_parser("approve")
    p_ap.add_argument("--run")
    p_ap.add_argument("--stage", required=True)
    p_ap.add_argument("--artifact", required=True)
    p_ap.add_argument("--by", required=True)
    p_ap.add_argument("--note", default="")

    p_stat = sub.add_parser("status")
    p_stat.add_argument("--run")

    p_adr = sub.add_parser("record-adr")
    p_adr.add_argument("--topic", required=True)
    p_adr.add_argument("--decision", required=True)
    p_adr.add_argument("--rationale", required=True)
    p_adr.add_argument("--rejected", required=True)
    p_adr.add_argument("--risks", required=True)

    args = parser.parse_args()
    root = Path(args.root).resolve()
    handlers = {
        "start-run": cmd_start_run,
        "start-task": cmd_start_task,
        "finish-task": cmd_finish_task,
        "approve": cmd_approve,
        "status": cmd_status,
        "record-adr": cmd_record_adr,
    }
    return handlers[args.cmd](root, args)


if __name__ == "__main__":
    sys.exit(main())
