#!/usr/bin/env python3
"""Auto-generates VitePress-compatible reference docs directly from agents/, commands/, and skills/.

Use --check in CI to guarantee documentation never drifts from source definitions.
"""
import argparse
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS_DIR = os.path.join(ROOT, "docs")


def parse_frontmatter(path: str) -> dict:
    raw = open(path, "r", encoding="utf-8").read()
    m = re.match(r"^---\n(.*?)\n---", raw, re.S)
    data = {}
    if not m:
        return data
    for line in m.group(1).splitlines():
        if ":" in line and not line.startswith(" ") and not line.startswith("#"):
            k, v = line.split(":", 1)
            data[k.strip()] = v.strip().strip('"').strip("'")
    return data


def build_agents_md() -> str:
    rows = [
        "# Agents Reference (Auto-Generated)",
        "",
        "> Generated automatically by `scripts/generate_docs.py` from `agents/*.md`.",
        "",
        "| Agent | Mode | Description |",
        "| :--- | :--- | :--- |",
    ]
    agents_dir = os.path.join(ROOT, "agents")
    for fn in sorted(f for f in os.listdir(agents_dir) if f.endswith(".md")):
        fm = parse_frontmatter(os.path.join(agents_dir, fn))
        name = fn[:-3]
        mode = fm.get("mode", "all")
        desc = fm.get("description", "").replace("|", "\\|")
        rows.append(f"| `@{name}` | `{mode}` | {desc} |")
    return "\n".join(rows) + "\n"


def build_commands_md() -> str:
    rows = [
        "# Slash Commands Reference (Auto-Generated)",
        "",
        "> Generated automatically by `scripts/generate_docs.py` from `commands/*.md`.",
        "",
        "| Command | Routed Agent | Description |",
        "| :--- | :--- | :--- |",
    ]
    cmd_dir = os.path.join(ROOT, "commands")
    for fn in sorted(f for f in os.listdir(cmd_dir) if f.endswith(".md")):
        fm = parse_frontmatter(os.path.join(cmd_dir, fn))
        name = "/" + fn[:-3]
        agent = fm.get("agent", "orchestrator")
        desc = fm.get("description", "").replace("|", "\\|")
        rows.append(f"| `{name}` | `@{agent}` | {desc} |")
    return "\n".join(rows) + "\n"


def build_skills_md() -> str:
    rows = [
        "# Skills Reference (Auto-Generated)",
        "",
        "> Generated automatically by `scripts/generate_docs.py` from `skills/*/SKILL.md`.",
        "",
        "| Skill | Description |",
        "| :--- | :--- |",
    ]
    skills_dir = os.path.join(ROOT, "skills")
    for d in sorted(os.listdir(skills_dir)):
        s_md = os.path.join(skills_dir, d, "SKILL.md")
        if os.path.isfile(s_md):
            fm = parse_frontmatter(s_md)
            desc = fm.get("description", "").replace("|", "\\|")
            rows.append(f"| `{d}` | {desc} |")
    return "\n".join(rows) + "\n"


def sync_file(rel_path: str, content: str, check_only: bool) -> bool:
    full = os.path.join(ROOT, rel_path)
    if check_only:
        if not os.path.isfile(full):
            print(f"[DRIFT] Missing generated doc: {rel_path}", file=sys.stderr)
            return False
        existing = open(full, "r", encoding="utf-8").read()
        if existing != content:
            print(f"[DRIFT] Out-of-date doc: {rel_path} (run python3 scripts/generate_docs.py)", file=sys.stderr)
            return False
        return True
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="Fail if generated docs are out of sync")
    args = ap.parse_args()

    targets = [
        ("docs/reference/agents.md", build_agents_md()),
        ("docs/reference/commands.md", build_commands_md()),
        ("docs/reference/skills.md", build_skills_md()),
    ]
    ok = True
    for rel, content in targets:
        ok = sync_file(rel, content, args.check) and ok

    if not ok:
        sys.exit(1)
    mode = "verified in sync" if args.check else "generated"
    print(f"[OK] Reference docs {mode} ({len(targets)} files).")


if __name__ == "__main__":
    main()
