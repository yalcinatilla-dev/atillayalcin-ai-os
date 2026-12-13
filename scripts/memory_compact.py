#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v321.0.0 — Deterministic Memory & Decision Compactor.

Scans .team/memory/ and .team/decisions/, archives older Markdown records beyond
the retention window, and builds a compact, SHA-256-fingerprinted COMPACT_INDEX.md
so long-running multi-agent sessions never suffer from context bloat.
"""
import argparse
import hashlib
import os
import shutil
import tempfile
from datetime import datetime, timezone


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def extract_summary(md_text: str, max_lines: int = 6) -> str:
    lines = [ln.strip() for ln in md_text.splitlines() if ln.strip() and not ln.strip().startswith("---")]
    return " | ".join(lines[:max_lines])[:280]


def compact_workspace(team_dir: str, keep_recent: int = 10) -> dict:
    mem_dir = os.path.join(team_dir, "memory")
    dec_dir = os.path.join(team_dir, "decisions")
    arc_dir = os.path.join(team_dir, "archive")
    os.makedirs(mem_dir, exist_ok=True)
    os.makedirs(dec_dir, exist_ok=True)
    os.makedirs(arc_dir, exist_ok=True)

    archived = []
    indexed = []

    for label, folder in [("memory", mem_dir), ("decisions", dec_dir)]:
        files = sorted(
            [
                f for f in os.listdir(folder)
                if f.endswith(".md") and f != "COMPACT_INDEX.md"
            ],
            key=lambda fn: os.path.getmtime(os.path.join(folder, fn)),
            reverse=True,
        )
        for idx, fn in enumerate(files):
            full = os.path.join(folder, fn)
            raw = open(full, "r", encoding="utf-8", errors="replace").read()
            digest = sha256_text(raw)
            summary = extract_summary(raw)
            status = "active"
            if idx >= keep_recent:
                dst = os.path.join(arc_dir, f"{label}-{fn}")
                shutil.move(full, dst)
                archived.append(dst)
                status = "archived"
            indexed.append((label, fn, status, digest, summary))

    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    out_lines = [
        "# ATILLAYALCIN_AI_OS — Compact Memory & ADR Index",
        "",
        f"- **Generated:** {now}",
        f"- **Retention Policy:** Keep latest {keep_recent} files per folder; older records moved to `.team/archive/`",
        f"- **Indexed Records:** {len(indexed)} ({len(archived)} newly archived)",
        "",
        "| Bucket | File | Status | SHA-256 | Compact Summary |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ]
    for label, fn, status, digest, summary in indexed:
        safe_sum = summary.replace("|", "\\|")
        out_lines.append(f"| `{label}` | `{fn}` | `{status}` | `{digest}` | {safe_sum} |")

    index_path = os.path.join(mem_dir, "COMPACT_INDEX.md")
    with open(index_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(out_lines) + "\n")

    return {"indexed": len(indexed), "archived": len(archived), "index_path": index_path}


def self_test():
    tmp = tempfile.mkdtemp(prefix="aios_mem_test_")
    try:
        dec = os.path.join(tmp, "decisions")
        os.makedirs(dec, exist_ok=True)
        for i in range(5):
            p = os.path.join(dec, f"adr-00{i}.md")
            with open(p, "w", encoding="utf-8") as f:
                f.write(f"# ADR-00{i}\nDecision rationale for item {i}.\n")
            os.utime(p, (1700000000 + i * 10, 1700000000 + i * 10))
        res = compact_workspace(tmp, keep_recent=2)
        assert res["indexed"] == 5, res
        assert res["archived"] == 3, res
        assert os.path.isfile(res["index_path"])
        print(f"[OK] memory_compact.py self-test passed (indexed={res['indexed']}, archived={res['archived']}).")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--team-dir", default=".team", help="Path to .team directory")
    ap.add_argument("--keep", type=int, default=10, help="Number of recent files to retain per folder")
    ap.add_argument("--self-test", action="store_true", help="Run built-in verification test")
    args = ap.parse_args()
    if args.self_test:
        self_test()
    else:
        res = compact_workspace(args.team_dir, keep_recent=args.keep)
        print(f"[OK] Compacted {res['indexed']} records ({res['archived']} archived) -> {res['index_path']}")
