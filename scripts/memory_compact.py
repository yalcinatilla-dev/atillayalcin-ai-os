#!/usr/bin/env python3
"""ATILLAYALCIN_AI_OS v502.0.0 — Deterministic Memory Compactor & Working-Memory Context Packer.

1. Cross-session compaction (default):
   Scans .team/memory/ and .team/decisions/, archives older Markdown records beyond
   the retention window, and builds a SHA-256-fingerprinted COMPACT_INDEX.md.

2. In-session Context Pack (--pack):
   HarnessBridge-inspired deterministic keep / summarize / drop observation distiller
   that packs bloated tool outputs, terminal logs, or long transcripts into a strict
   token budget (default: 6000 tokens — ideal for 12 GB VRAM num_ctx=16384 windows)
   while preserving errors, stack traces, decisions, S04 markers, and goal-aligned lines.
"""
import argparse
import hashlib
import json
import math
import os
import re
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

ANSI_ESCAPE_RE = re.compile(r"\x1B\[[0-?]*[ -/]*[@-~]")
HIGH_SIGNAL_RE = re.compile(
    r"(?:\b(?:ERROR|CRITICAL|FATAL|FAIL(?:ED)?|BLOCKED|EXCEPTION|TRACEBACK|ASSERTIONERROR|WARN(?:ING)?|PASS(?:ED)?|DECISION|ADR-\d+|SHA-256|HITL|S04|KVKK|OWASP|ASI0\d)\b|\[(?:UNVERIFIED|CRITIC_UNAVAILABLE|EVIDENCE_MISSING|OK|FAIL|BLOCKED)\]|^#{1,4}\s)",
    re.IGNORECASE,
)

TR_MAP = str.maketrans({
    "ç": "c", "Ç": "c",
    "ğ": "g", "Ğ": "g",
    "ı": "i", "İ": "i",
    "ö": "o", "Ö": "o",
    "ş": "s", "Ş": "s",
    "ü": "u", "Ü": "u",
})


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def estimate_tokens(text: str) -> int:
    if not text:
        return 0
    return max(1, int(math.ceil(len(text) / 3.8)))


def _goal_terms(goal: str) -> set:
    folded = str(goal or "").translate(TR_MAP).lower()
    return {t for t in re.findall(r"[a-z0-9_-]{3,}", folded)}


def _is_goal_relevant(line: str, gterms: set) -> bool:
    if not gterms:
        return False
    folded = line.translate(TR_MAP).lower()
    hits = sum(1 for t in gterms if t in folded)
    return hits >= 1


def distill_block(
    label: str,
    raw_text: str,
    max_block_tokens: int,
    goal_terms: set = None,
    keep_head: int = 8,
    keep_tail: int = 8,
) -> dict:
    cleaned = ANSI_ESCAPE_RE.sub("", str(raw_text or "")).replace("\r\n", "\n")
    raw_lines = cleaned.split("\n")

    # Collapse consecutive identical or blank lines (deterministic deduplication)
    dedup_lines = []
    dup_dropped = 0
    prev_norm = None
    for ln in raw_lines:
        norm = ln.strip()
        if norm == prev_norm and (norm == "" or len(norm) > 0):
            dup_dropped += 1
            continue
        dedup_lines.append(ln.rstrip())
        prev_norm = norm

    in_tokens = estimate_tokens(cleaned)
    joined_dedup = "\n".join(dedup_lines)
    if estimate_tokens(joined_dedup) <= max_block_tokens:
        return {
            "label": label,
            "action": "KEEP",
            "input_tokens": in_tokens,
            "output_tokens": estimate_tokens(joined_dedup),
            "dropped_lines": dup_dropped,
            "text": joined_dedup,
        }

    # Summarize mode: keep head + high-signal/goal-relevant middle lines + tail
    total = len(dedup_lines)
    head_idx = set(range(min(keep_head, total)))
    tail_idx = set(range(max(0, total - keep_tail), total))

    signal_idx = []
    for idx in range(total):
        if idx in head_idx or idx in tail_idx:
            continue
        ln = dedup_lines[idx]
        if HIGH_SIGNAL_RE.search(ln) or _is_goal_relevant(ln, goal_terms or set()):
            signal_idx.append(idx)

    selected = sorted(head_idx | tail_idx | set(signal_idx))

    # Build condensed lines with omission markers
    out_lines = []
    omitted_total = 0
    last_i = -1
    for idx in selected:
        if last_i != -1 and idx > last_i + 1:
            gap = idx - last_i - 1
            omitted_total += gap
            out_lines.append(f"... [{gap} low-signal lines omitted] ...")
        out_lines.append(dedup_lines[idx])
        last_i = idx

    # Enforce strict per-block token budget by trimming middle non-critical lines if still over budget
    while len(out_lines) > 6 and estimate_tokens("\n".join(out_lines)) > max_block_tokens:
        mid = len(out_lines) // 2
        out_lines.pop(mid)
        omitted_total += 1

    # Hard char cap safeguard for single huge minified lines
    condensed = "\n".join(out_lines)
    max_chars = max(120, int(max_block_tokens * 3.6))
    if len(condensed) > max_chars:
        half = max(40, (max_chars - 48) // 2)
        condensed = condensed[:half] + "\n... [truncated to fit token budget] ...\n" + condensed[-half:]

    return {
        "label": label,
        "action": "SUMMARIZE",
        "input_tokens": in_tokens,
        "output_tokens": estimate_tokens(condensed),
        "dropped_lines": dup_dropped + omitted_total,
        "text": condensed,
    }


def pack_context(
    blocks: list,
    max_tokens: int = 6000,
    goal: str = "",
    keep_head: int = 8,
    keep_tail: int = 8,
) -> dict:
    """Pack a list of (label, raw_text) tuples into a strict token-budgeted Markdown context pack."""
    budget = max(200, int(max_tokens))
    gterms = _goal_terms(goal)
    header_reserve = 120
    usable_budget = max(120, budget - header_reserve)
    count = max(1, len(blocks))

    # Proportional token budget per block (min 100 tokens each)
    raw_sizes = [max(1, estimate_tokens(txt)) for _, txt in blocks]
    total_raw_tokens = sum(raw_sizes)

    results = []
    for (label, txt), sz in zip(blocks, raw_sizes):
        if total_raw_tokens <= usable_budget:
            alloc = sz + 16
        else:
            share = int(usable_budget * (sz / total_raw_tokens))
            alloc = max(80, min(usable_budget // max(1, min(count, 4)), share))
        results.append(distill_block(label, txt, max_block_tokens=alloc, goal_terms=gterms, keep_head=keep_head, keep_tail=keep_tail))

    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    md_parts = [
        "# ATILLAYALCIN_AI_OS — Context Pack (Working-Memory Distiller)",
        "",
        f"- **Generated:** {now}",
        f"- **Token Budget:** `{budget}` (optimized for local `num_ctx` window)",
    ]
    if goal:
        md_parts.append(f"- **Active Goal:** {goal}")
    md_parts.append("")

    for r in results:
        md_parts.append(f"## [{r['action']}] {r['label']} (`{r['input_tokens']} -> {r['output_tokens']}` tok, dropped `{r['dropped_lines']}` lines)")
        md_parts.append("```text")
        md_parts.append(r["text"])
        md_parts.append("```")
        md_parts.append("")

    packed_md = "\n".join(md_parts).strip() + "\n"

    # Final hard budget clamp if markdown overhead slightly exceeded budget
    if estimate_tokens(packed_md) > budget:
        max_chars = int(budget * 3.7)
        packed_md = packed_md[:max(200, max_chars - 50)] + "\n... [context pack clamped to budget] ...\n"

    out_tokens = estimate_tokens(packed_md)
    ratio = round(out_tokens / max(1, total_raw_tokens), 4)
    digest = hashlib.sha256(packed_md.encode("utf-8")).hexdigest()

    return {
        "schema_version": "502.0.0",
        "budget_tokens": budget,
        "input_tokens": total_raw_tokens,
        "output_tokens": out_tokens,
        "within_budget": out_tokens <= budget,
        "compression_ratio": ratio,
        "kept_blocks": sum(1 for r in results if r["action"] == "KEEP"),
        "summarized_blocks": sum(1 for r in results if r["action"] == "SUMMARIZE"),
        "dropped_lines": sum(r["dropped_lines"] for r in results),
        "pack_sha256": digest,
        "blocks": [{k: v for k, v in r.items() if k != "text"} for r in results],
        "packed_markdown": packed_md,
    }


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

        # v502.0.0 Working-Memory Context Pack test
        noisy_lines = ["INFO heartbeat tick 100ms verbose debug filler payload " + str(i) for i in range(400)]
        noisy_lines[180] = "ERROR: SIEM TCO egress multiplier exceeded 2.5x threshold [UNVERIFIED]"
        noisy_lines[250] = "DECISION ADR-0502: Lock local num_ctx to 16384 for 12GB VRAM"
        pack = pack_context([("build.log", "\n".join(noisy_lines))], max_tokens=600, goal="SIEM TCO egress num_ctx")
        assert pack["within_budget"] is True, pack
        assert pack["output_tokens"] <= 600, pack
        assert pack["summarized_blocks"] == 1, pack
        assert "ERROR: SIEM TCO egress multiplier" in pack["packed_markdown"], pack["packed_markdown"]
        assert "DECISION ADR-0502" in pack["packed_markdown"], pack["packed_markdown"]

        print(
            f"[OK] memory_compact.py self-test passed "
            f"(indexed={res['indexed']}, archived={res['archived']}, context_pack={pack['input_tokens']}->{pack['output_tokens']} tok)."
        )
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v502.0.0 Memory Compactor & Context Packer")
    ap.add_argument("--team-dir", default=".team", help="Path to .team directory")
    ap.add_argument("--keep", type=int, default=10, help="Number of recent files to retain per folder")
    ap.add_argument("--pack", nargs="+", default=None, help="Pack one or more files (or '-' for stdin) into a token-budgeted context pack")
    ap.add_argument("--max-tokens", type=int, default=6000, help="Max token budget for --pack (default: 6000)")
    ap.add_argument("--goal", default="", help="Optional active goal text to prioritize relevant lines in --pack")
    ap.add_argument("--out", default="", help="Optional output file path for --pack Markdown")
    ap.add_argument("--json", action="store_true", help="Emit JSON output")
    ap.add_argument("--self-test", action="store_true", help="Run built-in verification test")
    args = ap.parse_args()

    if args.self_test:
        self_test()
    elif args.pack:
        blocks = []
        for target in args.pack:
            if target == "-":
                blocks.append(("stdin", sys.stdin.read()))
            else:
                p = Path(target)
                if not p.is_file():
                    print(f"[ERROR] Pack input not found: {p}", file=sys.stderr)
                    sys.exit(1)
                blocks.append((p.name, p.read_text(encoding="utf-8", errors="replace")))
        pack_res = pack_context(blocks, max_tokens=args.max_tokens, goal=args.goal)
        if args.out:
            Path(args.out).write_text(pack_res["packed_markdown"], encoding="utf-8")
        if args.json:
            print(json.dumps(pack_res, indent=2, ensure_ascii=False))
        else:
            sys.stdout.write(pack_res["packed_markdown"])
    else:
        res = compact_workspace(args.team_dir, keep_recent=args.keep)
        if args.json:
            print(json.dumps(res, indent=2, ensure_ascii=False))
        else:
            print(f"[OK] Compacted {res['indexed']} records ({res['archived']} archived) -> {res['index_path']}")
