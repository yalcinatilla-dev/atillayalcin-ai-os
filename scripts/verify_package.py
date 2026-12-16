#!/usr/bin/env python3
import os
import re
import sys
import json
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def fail(msg):
    print(f"[FAIL] {msg}", file=sys.stderr)
    sys.exit(1)

def check_agents():
    agents_dir = os.path.join(ROOT, "agents")
    files = sorted(f for f in os.listdir(agents_dir) if f.endswith(".md"))
    if len(files) != 10:
        fail(f"Expected 10 agents, found {len(files)}")
    for f in files:
        content = open(os.path.join(agents_dir, f), encoding="utf-8").read()
        if not content.startswith("---\n"):
            fail(f"Agent {f} missing YAML frontmatter")
        if "action: read" not in content or "effect: allow" not in content:
            fail(f"Agent {f} missing OpenCode 2.x V2 permissions schema")
        if f == "critic.md":
            if "effect: deny" not in content:
                fail("critic.md must deny edit permissions (read-only Anti-Confirmation)")
            if "Fallback Model Protocol" not in content:
                fail("critic.md missing Fallback Model Protocol")
        if f == "orchestrator.md":
            if "action: subagent" not in content:
                fail("orchestrator.md must allow subagent delegation")
            if "IntentGate" not in content or "INHERITED_WISDOM" not in content:
                fail("orchestrator.md missing IntentGate or INHERITED_WISDOM delegation template")
    print(f"[OK] Verified {len(files)} agents (OpenCode 2.x V2 permissions schema + IntentGate + Fallback).")

def check_skills():
    skills_dir = os.path.join(ROOT, "skills")
    dirs = sorted(d for d in os.listdir(skills_dir) if os.path.isdir(os.path.join(skills_dir, d)))
    if len(dirs) != 10:
        fail(f"Expected 10 skills, found {len(dirs)}")
    for d in dirs:
        skill_md = os.path.join(skills_dir, d, "SKILL.md")
        if not os.path.isfile(skill_md):
            fail(f"Missing SKILL.md in skills/{d}")
    print(f"[OK] Verified {len(dirs)} skills.")

def check_commands():
    cmd_dir = os.path.join(ROOT, "commands")
    files = sorted(f for f in os.listdir(cmd_dir) if f.endswith(".md"))
    if len(files) != 22:
        fail(f"Expected 22 commands, found {len(files)}")
    if "full-audit.md" not in files:
        fail("Missing required macro command: commands/full-audit.md")
    for f in files:
        content = open(os.path.join(cmd_dir, f), encoding="utf-8").read()
        if not content.startswith("---\n") or "description:" not in content:
            fail(f"Command {f} missing frontmatter description")
    print(f"[OK] Verified {len(files)} slash commands (including /full-audit).")

def check_core_files():
    required = [
        "team.yaml",
        "team/AGENTS.md",
        "package.json",
        "bin/cli.mjs",
        "install.sh",
        "install.ps1",
        "README.md",
        "LICENSE",
        "SECURITY.md",
        "CONTRIBUTING.md",
        "CHANGELOG.md",
        "THIRD_PARTY_NOTICES.md",
        "scripts/generate_docs.py",
        "scripts/memory_compact.py",
        "scripts/pii_guardrail.py",
        "tests/cli.test.mjs",
        "examples/opencode.mcp.json",
        "examples/automations.yaml",
        "examples/field-test-prompts.md",
        "docs/.vitepress/config.mjs",
        "docs/reference/agents.md",
        "docs/reference/commands.md",
        "docs/reference/skills.md",
        "examples/opencode.ollama.json",
        "examples/opencode.hybrid-critic.json",
        ".github/workflows/ci.yml",
        "skills/aios-memory-adr/run_state.py",
    ]
    for rel in required:
        if not os.path.isfile(os.path.join(ROOT, rel)):
            fail(f"Missing required file: {rel}")
    for jf in ["package.json", "examples/opencode.ollama.json", "examples/opencode.hybrid-critic.json", "examples/opencode.mcp.json"]:
        json.load(open(os.path.join(ROOT, jf), encoding="utf-8"))
    print(f"[OK] Verified {len(required)} core repo files & JSON manifests.")

def check_run_state():
    script = os.path.join(ROOT, "skills/aios-memory-adr/run_state.py")
    res = subprocess.run([sys.executable, "-m", "py_compile", script], capture_output=True, text=True)
    if res.returncode != 0:
        fail(f"run_state.py syntax error: {res.stderr}")
    print("[OK] Verified run_state.py syntax.")


def check_pii_guardrail():
    script = os.path.join(ROOT, "scripts/pii_guardrail.py")
    res = subprocess.run([sys.executable, script, "--self-test"], capture_output=True, text=True)
    if res.returncode != 0:
        fail(f"pii_guardrail.py self-test failed: {res.stderr}")
    print(res.stdout.strip())

if __name__ == "__main__":
    check_agents()
    check_skills()
    check_commands()
    check_core_files()
    check_run_state()
    check_pii_guardrail()
    print("[PASS] ATILLAYALCIN_AI_OS v322.0.0 package verification succeeded.")
