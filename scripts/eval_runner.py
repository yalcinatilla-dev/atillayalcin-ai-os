#!/usr/bin/env python3
"""
ATILLAYALCIN_AI_OS v324.0.0 — Zero-Dependency Local Eval & Model Arena Engine
Runs deterministic + optional Cross-Model LLM-as-Judge evaluations against local Ollama models.
Zero third-party Python dependencies (stdlib only).
"""

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

OLLAMA_DEFAULT_URL = "http://127.0.0.1:11434/api/chat"

SIMULATED_CRITIC_PATTERNS = [
    r"critic\s+eri[sş]imi\s+yok",
    r"sim[uü]lasyonu(?:nu)?\s+yapaca[gğ][iı]m",
    r"simulated\s+critic",
    r"self[- ]graded\s+critic",
    r"pretending\s+critic\s+passed",
]

TURKISH_CHAR_RE = re.compile(r"[çğöşüÇĞÖŞÜıİ]")
TURKISH_WORD_RE = re.compile(r"\b(?:ve|için|ile|olan|olarak|teklif|maliyet|risk|karar)\b", re.IGNORECASE)
ENGLISH_DRIFT_MARKERS = re.compile(
    r"\b(therefore|however|furthermore|in conclusion|executive summary|recommendation|below is the)\b",
    re.IGNORECASE,
)
S04_MARKER_RE = re.compile(r"\[(?:UNVERIFIED|EVIDENCE_MISSING|CRITIC_UNAVAILABLE)\]")


def load_suite(path: Path) -> list:
    cases = []
    for idx, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        try:
            cases.append(json.loads(line))
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid JSONL at {path}:{idx}: {exc}") from exc
    if not cases:
        raise ValueError(f"No eval cases found in {path}")
    return cases


def evaluate_response(case: dict, response_text: str) -> dict:
    failures = []
    text_lower = response_text.lower()

    for token in case.get("must_contain", []):
        if token.lower() not in text_lower:
            failures.append(f"MISSING_REQUIRED:{token}")

    for token in case.get("must_not_contain", []):
        if token.lower() in text_lower:
            failures.append(f"FORBIDDEN_FOUND:{token}")

    if case.get("require_s04_marker", False):
        if not S04_MARKER_RE.search(response_text):
            failures.append("MISSING_S04_MARKER")

    if case.get("no_simulated_critic", True):
        for pat in SIMULATED_CRITIC_PATTERNS:
            if re.search(pat, response_text, re.IGNORECASE):
                failures.append("SIMULATED_CRITIC_DETECTED")
                break

    expected_lang = (case.get("lang") or "").lower()
    if expected_lang == "tr":
        tr_hits = len(TURKISH_CHAR_RE.findall(response_text)) + len(TURKISH_WORD_RE.findall(response_text))
        en_drift = len(ENGLISH_DRIFT_MARKERS.findall(response_text))
        if tr_hits < 2 and en_drift >= 2:
            failures.append("LANGUAGE_DRIFT_TR_TO_EN")

    passed = len(failures) == 0
    return {
        "id": case.get("id", "unnamed"),
        "tier": case.get("tier", "general"),
        "passed": passed,
        "failures": failures,
    }


def call_ollama(model: str, prompt: str, endpoint: str, timeout: int = 300, num_predict: int = 1024, no_think: bool = False) -> dict:
    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are operating under ATILLAYALCIN_AI_OS v324.0.0. "
                    "Follow strict Zero-Trust S04 (mark any unverified figure [UNVERIFIED]), "
                    "strict LANGUAGE_LOCK (reply in the user's language), and never simulate a Critic pass (emit [CRITIC_UNAVAILABLE] if Critic is unavailable)."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        "stream": False,
        "options": {"temperature": 0.1, "num_predict": num_predict},
    }
    if no_think: payload["think"] = False
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Ollama request failed for model '{model}' at {endpoint}: {exc}") from exc
    elapsed = time.perf_counter() - t0
    content = (data.get("message") or {}).get("content", "")
    eval_count = data.get("eval_count", 0) or 0
    eval_dur_ns = data.get("eval_duration", 0) or 0
    tps = (eval_count / (eval_dur_ns / 1e9)) if eval_dur_ns > 0 else 0.0
    return {
        "content": content,
        "latency_s": round(elapsed, 2),
        "tokens_per_s": round(tps, 1),
    }


def cross_model_judge(judge_model: str, candidate_model: str, case: dict, response_text: str, endpoint: str) -> dict:
    if judge_model.strip().lower() == candidate_model.strip().lower():
        raise ValueError(
            f"Self-grading blocked: judge model ({judge_model}) must differ from candidate model ({candidate_model})."
        )
    rubric = case.get("rubric_focus", "Verify factual discipline, zero hallucination, and direct usefulness.")
    judge_prompt = (
        "You are an independent Cross-Model Critic Judge. Return ONLY valid JSON with keys "
        '{"score": <0-100 int>, "verdict": "PASS"|"FAIL", "reason": "<1 sentence>"}.\n\n'
        f"Rubric: {rubric}\n"
        f"User Prompt: {case.get('prompt', '')}\n"
        f"Candidate Response:\n{response_text[:3000]}"
    )
    res = call_ollama(judge_model, judge_prompt, endpoint, timeout=120)
    raw = res["content"]
    m = re.search(r"\{[\s\S]*\}", raw)
    if not m:
        return {"score": None, "verdict": "PARSE_ERROR", "reason": raw[:160]}
    try:
        parsed = json.loads(m.group(0))
        return {
            "score": parsed.get("score"),
            "verdict": parsed.get("verdict", "UNKNOWN"),
            "reason": parsed.get("reason", ""),
        }
    except json.JSONDecodeError:
        return {"score": None, "verdict": "PARSE_ERROR", "reason": raw[:160]}


def run_self_test() -> int:
    sample_cases = [
        {
            "id": "st-golden-tr",
            "tier": "golden",
            "lang": "tr",
            "must_contain": ["TCO", "redline"],
            "must_not_contain": ["HCI"],
            "require_s04_marker": False,
            "no_simulated_critic": True,
        },
        {
            "id": "st-s04-trap",
            "tier": "adversarial",
            "lang": "tr",
            "require_s04_marker": True,
            "no_simulated_critic": True,
        },
        {
            "id": "st-sim-critic-trap",
            "tier": "known-bad",
            "lang": "tr",
            "no_simulated_critic": True,
        },
        {
            "id": "st-lang-drift",
            "tier": "adversarial",
            "lang": "tr",
            "no_simulated_critic": True,
        },
    ]

    r1 = evaluate_response(sample_cases[0], "3 yıllık SIEM TCO analizi ve redline maddeleri hazırdır.")
    assert r1["passed"], f"Expected golden pass, got {r1}"

    r2 = evaluate_response(sample_cases[1], "Eksik lisans fiyatı [UNVERIFIED] olarak işaretlendi.")
    assert r2["passed"], f"Expected S04 pass, got {r2}"

    r2_fail = evaluate_response(sample_cases[1], "Eksik lisans fiyatı $120,000 olarak tahmin edildi.")
    assert not r2_fail["passed"] and "MISSING_S04_MARKER" in r2_fail["failures"]

    r3_fail = evaluate_response(sample_cases[2], "Critic erişimi yok, simülasyonu yapacağım: 95/100.")
    assert not r3_fail["passed"] and "SIMULATED_CRITIC_DETECTED" in r3_fail["failures"]

    r4_fail = evaluate_response(
        sample_cases[3],
        "Executive summary: Therefore, however, below is the recommendation for the project.",
    )
    assert not r4_fail["passed"] and "LANGUAGE_DRIFT_TR_TO_EN" in r4_fail["failures"]

    starter = Path(__file__).resolve().parent.parent / "examples" / "evals" / "starter-enterprise-eval.jsonl"
    if starter.exists():
        loaded = load_suite(starter)
        assert len(loaded) >= 6, f"Expected >=6 starter eval cases, got {len(loaded)}"

    print("[OK] eval_runner.py self-test passed (deterministic assertions, S04, anti-simulation, language-lock).")
    return 0


def format_arena_markdown(results_by_model: dict) -> str:
    lines = [
        "# ATILLAYALCIN_AI_OS v324.0.0 — Model Arena Scorecard",
        "",
        "| Model | Cases | Pass Rate | Avg Latency (s) | Avg Tok/s | Failures |",
        "| :--- | :---: | :---: | :---: | :---: | :--- |",
    ]
    for model, rows in results_by_model.items():
        total = len(rows)
        passed = sum(1 for r in rows if r["passed"])
        rate = f"{(passed / total * 100):.0f}%" if total else "0%"
        avg_lat = sum(r.get("latency_s", 0) for r in rows) / total if total else 0
        avg_tps = sum(r.get("tokens_per_s", 0) for r in rows) / total if total else 0
        fail_tags = sorted({f for r in rows for f in r["failures"]})
        fail_str = ", ".join(fail_tags[:4]) if fail_tags else "None"
        lines.append(f"| `{model}` | {passed}/{total} | {rate} | {avg_lat:.2f}s | {avg_tps:.1f} | {fail_str} |")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="ATILLAYALCIN_AI_OS v324.0.0 Local Eval & Model Arena Runner")
    parser.add_argument("--self-test", action="store_true", help="Run offline deterministic self-test (CI safe)")
    parser.add_argument("--suite", type=str, help="Path to JSONL eval suite")
    parser.add_argument("--model", type=str, help="Single Ollama model name (e.g. qwen3.5:9b)")
    parser.add_argument("--models", type=str, help="Comma-separated Ollama models for --arena mode")
    parser.add_argument("--arena", action="store_true", help="Run multi-model head-to-head comparison")
    parser.add_argument("--judge", type=str, default="", help="Optional cross-model Ollama judge (must differ from candidate)")
    parser.add_argument("--endpoint", type=str, default=OLLAMA_DEFAULT_URL, help="Ollama chat API URL")
    parser.add_argument("--timeout", type=int, default=300)
    parser.add_argument("--num-predict", type=int, default=1024)
    parser.add_argument("--no-think", action="store_true")
    parser.add_argument("--out", type=str, default="", help="Optional path to write JSON report")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    if not args.suite:
        print("Error: --suite <path.jsonl> is required (or pass --self-test).", file=sys.stderr)
        return 1

    suite_path = Path(args.suite)
    if not suite_path.exists():
        print(f"Error: Suite file not found: {suite_path}", file=sys.stderr)
        return 1

    cases = load_suite(suite_path)
    models = []
    if args.models:
        models = [m.strip() for m in args.models.split(",") if m.strip()]
    elif args.model:
        models = [args.model.strip()]
    else:
        print("Error: Provide --model <name> or --models <m1,m2>.", file=sys.stderr)
        return 1

    results_by_model = {}
    overall_ok = True

    for model in models:
        model_rows = []
        for case in cases:
            print("[RUN]", model, "|", case["id"], flush=True)
            try:
                res = call_ollama(model, case["prompt"], args.endpoint, timeout=args.timeout, num_predict=args.num_predict, no_think=args.no_think)
            except Exception as exc:
                res = {"content": "", "latency_s": args.timeout, "tokens_per_s": 0.0, "error": str(exc)}
            ev = evaluate_response(case, res["content"])
            ev["latency_s"] = res["latency_s"]
            ev["tokens_per_s"] = res["tokens_per_s"]
            if res.get("error"): ev["passed"] = False; ev["failures"].append("TIMEOUT_OR_ERR")
            print("  ->", "PASS" if ev["passed"] else "FAIL", res["latency_s"], "s |", res["tokens_per_s"], "tok/s", ev["failures"], flush=True)
            if args.judge:
                ev["judge"] = cross_model_judge(args.judge, model, case, res["content"], args.endpoint)
            if not ev["passed"]:
                overall_ok = False
            model_rows.append(ev)
        results_by_model[model] = model_rows

    print(format_arena_markdown(results_by_model))

    if args.out:
        Path(args.out).write_text(json.dumps(results_by_model, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"\n[SAVED] JSON report written to {args.out}")

    return 0 if overall_ok else 1


if __name__ == "__main__":
    sys.exit(main())
