#!/usr/bin/env python3
import os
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
            if "--serial" not in content:
                fail("orchestrator.md missing Adaptive Dispatch (--serial/--parallel) rule")
            if "[CRITIC_UNAVAILABLE]" not in content:
                fail("orchestrator.md missing Zero-Simulation [CRITIC_UNAVAILABLE] guard")
    print(f"[OK] Verified {len(files)} agents (OpenCode 2.x V2 permissions + IntentGate + Adaptive Dispatch + Fallback).")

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
    if len(files) != 31:
        fail(f"Expected 31 commands, found {len(files)}")
    if "mcp-audit.md" not in files:
        fail("Missing required OWASP security command: commands/mcp-audit.md")
    if "drift-guard.md" not in files:
        fail("Missing required runtime drift command: commands/drift-guard.md")
    if "harness-eval.md" not in files:
        fail("Missing required DOM-F harness command: commands/harness-eval.md")
    if "eval-builder.md" not in files:
        fail("Missing required flagship command: commands/eval-builder.md")
    if "model-arena.md" not in files:
        fail("Missing required flagship command: commands/model-arena.md")
    if "red-team.md" not in files:
        fail("Missing required flagship command: commands/red-team.md")
    if "trace-audit.md" not in files:
        fail("Missing required flagship command: commands/trace-audit.md")
    if "deal-desk.md" not in files:
        fail("Missing required flagship command: commands/deal-desk.md")
    if "adr-seal.md" not in files:
        fail("Missing required flagship command: commands/adr-seal.md")
    if "full-audit.md" not in files:
        fail("Missing required macro command: commands/full-audit.md")
    if "kb-search.md" not in files:
        fail("Missing required knowledge pool command: commands/kb-search.md")
    for f in files:
        content = open(os.path.join(cmd_dir, f), encoding="utf-8").read()
        if not content.startswith("---\n") or "description:" not in content:
            fail(f"Command {f} missing frontmatter description")
    print(f"[OK] Verified {len(files)} slash commands (including /full-audit).")

def check_core_files():
    required = [
        "AGENTS.md",
        "GEMINI.md",
        "a2a/agent-cards.json",
        "policies/trust_decay.json",
        "policies/routing_matrix.yaml",
        "policies/mcp_allowlist.json",
        "adr/ADR-0001-v400-deterministic-runtime.md",
        "adr/ADR-0002-v500-v501-enterprise-hardening.md",
        "adr/ADR-0003-v502-drift-guard-and-context-pack.md",
        "adr/ADR-0004-v510-harness-eval-and-external-a2a-jws.md",
        "adr/ADR-0005-v520-governance-dashboard.md",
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
        "scripts/guardrail_engine.py",
        "scripts/memory_compact.py",
        "scripts/pii_guardrail.py",
        "scripts/pii_pretool_hook.py",
        "scripts/posttool_injection_guard.py",
        "scripts/mcp_security_audit.py",
        "scripts/drift_guard.py",
        "scripts/harness_eval.py",
        "scripts/run_tests.mjs",
        "examples/sandbox/Dockerfile.sandbox",
        "examples/sandbox/run-sandbox.ps1",
        "examples/sandbox/run-sandbox.sh",
        "examples/sandbox/README.md",
        "examples/evals/README.md",
        "examples/evals/starter-enterprise-eval.jsonl",
        "examples/evals/v500-behavioral-eval.jsonl",
        "examples/evals/v510-harness-eval.jsonl",
        "lib/a2a-cards.mjs",
        "lib/antigravity-bridge.mjs",
        "lib/context-graph.mjs",
        "lib/dashboard-server.mjs",
        "lib/knowledge-pool.mjs",
        "lib/mcp-server.mjs",
        "lib/model-router.mjs",
        "lib/playbook-curator.mjs",
        "scripts/trace_audit.py",
        "scripts/eval_runner.py",
        "tests/antigravity-bridge.test.mjs",
        "tests/cli.test.mjs",
        "tests/knowledge-pool.test.mjs",
        "tests/v400-runtime.test.mjs",
        "tests/v401-hardening.test.mjs",
        "tests/v410-architecture.test.mjs",
        "tests/v500-enterprise.test.mjs",
        "tests/v501-hardening.test.mjs",
        "tests/v502-drift-and-pack.test.mjs",
        "tests/v510-harness-and-a2a-jws.test.mjs",
        "tests/v520-dashboard.test.mjs",
        "examples/opencode.mcp.json",
        "examples/automations.yaml",
        "examples/field-test-prompts.md",
        "examples/opencode.ollama.json",
        "examples/opencode.hybrid-critic.json",
        "examples/opencode.nvidia-nim-tier2.json",
        "examples/routing_matrix.nvidia-nim-tier2.yaml",
        "examples/opencode.adversarial-swarm.json",
        "examples/opencode.pii-hook.json",
        "examples/benchmarks/README.md",
        "examples/benchmarks/01-hci-vs-nvme-san.md",
        "examples/benchmarks/02-cloud-repatriation.md",
        "examples/benchmarks/03-rfp-vendor-squeeze.md",
        "examples/benchmarks/04-enterprise-rag-tco.md",
        "docs/.vitepress/config.mjs",
        "docs/reference/agents.md",
        "docs/reference/commands.md",
        "docs/reference/skills.md",
        ".github/workflows/ci.yml",
        ".github/workflows/publish.yml",
        "skills/aios-memory-adr/run_state.py",
    ]
    for rel in required:
        if not os.path.isfile(os.path.join(ROOT, rel)):
            fail(f"Missing required file: {rel}")
    for jf in [
        "package.json",
        "a2a/agent-cards.json",
        "policies/trust_decay.json",
        "policies/mcp_allowlist.json",
        "examples/opencode.ollama.json",
        "examples/opencode.hybrid-critic.json",
        "examples/opencode.nvidia-nim-tier2.json",
        "examples/opencode.adversarial-swarm.json",
        "examples/opencode.pii-hook.json",
        "examples/opencode.mcp.json",
    ]:
        json.load(open(os.path.join(ROOT, jf), encoding="utf-8"))
    print(f"[OK] Verified {len(required)} core repo files & JSON manifests.")

def check_run_state():
    script = os.path.join(ROOT, "skills/aios-memory-adr/run_state.py")
    res = subprocess.run([sys.executable, "-m", "py_compile", script], capture_output=True, text=True)
    if res.returncode != 0:
        fail(f"run_state.py syntax error: {res.stderr}")
    print("[OK] Verified run_state.py syntax.")

def check_pii_guardrails():
    for rel in [
        "scripts/pii_guardrail.py",
        "scripts/pii_pretool_hook.py",
        "scripts/posttool_injection_guard.py",
        "scripts/mcp_security_audit.py",
        "scripts/drift_guard.py",
        "scripts/memory_compact.py",
        "scripts/harness_eval.py",
        "scripts/guardrail_engine.py",
        "scripts/eval_runner.py",
        "scripts/trace_audit.py",
    ]:
        script = os.path.join(ROOT, rel)
        res = subprocess.run([sys.executable, script, "--self-test"], capture_output=True, text=True)
        if res.returncode != 0:
            fail(f"{rel} self-test failed: {res.stderr}")
        print(res.stdout.strip())

def check_version_sync():
    pkg_version = json.load(open(os.path.join(ROOT, "package.json"), encoding="utf-8"))["version"]
    checks = [
        ("AGENTS.md", f"v{pkg_version}"),
        ("GEMINI.md", f"v{pkg_version}"),
        ("README.md", f"v{pkg_version}"),
        ("policies/routing_matrix.yaml", f'version: "{pkg_version}"'),
        ("team.yaml", f'version: "{pkg_version}"'),
    ]
    for rel, needle in checks:
        content = open(os.path.join(ROOT, rel), encoding="utf-8").read()
        if needle not in content:
            fail(f"Version drift in {rel}: expected '{needle}'")
    readme_text = open(os.path.join(ROOT, "README.md"), encoding="utf-8").read()
    fence_count = sum(1 for line in readme_text.splitlines() if line.strip().startswith("```"))
    if fence_count % 2 != 0:
        fail(f"README.md has unbalanced markdown code fences ({fence_count})")
    print(f"[OK] Verified single-source version sync (v{pkg_version}) and balanced README fences.")
    return pkg_version

if __name__ == "__main__":
    check_agents()
    check_skills()
    check_commands()
    check_core_files()
    check_run_state()
    check_pii_guardrails()
    pkg_ver = check_version_sync()
    print(f"[PASS] ATILLAYALCIN_AI_OS v{pkg_ver} package verification succeeded.")
