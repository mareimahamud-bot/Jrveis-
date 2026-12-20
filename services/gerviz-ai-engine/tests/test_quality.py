"""Section 6: the nine-dimension response quality engine."""

from gerviz.quality.evaluator import DIMENSIONS, ResponseQualityEvaluator


def test_dimensions_complete():
    assert DIMENSIONS == [
        "accuracy", "relevance", "completeness", "logical_consistency",
        "technical_correctness", "clarity", "language_quality",
        "instruction_compliance", "hallucination_risk",
    ]


def _ev():
    return ResponseQualityEvaluator()


def test_strong_answer_scores_high():
    q = "How do I verify a code change before deploying it?"
    a = (
        "## Verification before deploy\n"
        "1. Run the automated tests and confirm they pass (see tests/test_deploy.py line 12).\n"
        "2. Inspect the diff for unintended changes.\n"
        "3. Deploy to a canary and monitor metrics; roll back on regression.\n"
        "This estimate assumes a staging environment; the exact window may vary."
    )
    r = _ev().evaluate(q, a, verified=True)
    assert r.overall >= 0.7, r.to_dict()
    assert all(0.0 <= v <= 1.0 for v in r.dimensions.values())


def test_irrelevant_answer_scores_low():
    q = "How do I add authentication to my API?"
    a = "The weather in Cairo is usually warm in June."
    r = _ev().evaluate(q, a, verified=False)
    assert r.overall < 0.6
    assert r.dimensions["relevance"] < 0.5
    assert r.issues


def test_hallucination_risk_detected_for_unsupported_numbers():
    q = "What is our error rate?"
    a = "Your error rate is exactly 0.0001% and it improved by 47.3% last week."
    r = _ev().evaluate(q, a, verified=False)
    assert r.dimensions["hallucination_risk"] < 0.7
    assert any("hallucination" in i for i in r.issues)


def test_broken_code_fence_penalized():
    q = "give me a python function to zip files"
    a = "```python\ndef z(path):\n    return zipfile.ZipFile(path)"
    r = _ev().evaluate(q, a, verified=False)
    assert r.dimensions["technical_correctness"] < 0.8
    assert any("fence" in i for i in r.issues)


def test_instruction_compliance_with_explicit_instruction():
    q = 'List the steps and say "deploy gated" at the end'
    a = "Step 1: build. Step 2: test. Step 3: ship. deploy gated"
    r = _ev().evaluate(q, a, verified=True)
    assert r.dimensions["instruction_compliance"] >= 0.6


def test_repetition_hurts_language_quality():
    q = "summarize the release process"
    a = "The release process is the process. The release process needs process checks. " * 6
    r = _ev().evaluate(q, a, verified=True)
    assert r.dimensions["language_quality"] < 0.7


def test_rework_prompt_contains_actionable_fixes():
    r = _ev().evaluate("fix the bug", "ok", verified=False)
    prompt = _ev().rework_prompt("fix the bug", "ok", r)
    assert "Required corrections" in prompt
    assert "Original request" in prompt


def test_llm_judge_hybrid_path():
    def judge(q, a):
        return {"accuracy": 1.0, "relevance": 1.0}

    ev = ResponseQualityEvaluator(llm_judge=judge)
    r = ev.evaluate("deploy steps", "1. test 2. deploy", verified=True)
    assert r.method == "hybrid_llm"
    assert r.dimensions["accuracy"] >= 0.7
