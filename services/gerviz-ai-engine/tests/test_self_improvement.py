"""Section 7 + 12: failure analysis and the autonomous improvement loop."""

from gerviz.metrics.store import MetricsStore
from gerviz.security.approvals import ApprovalGate
from gerviz.self_improvement.analyzer import FailureAnalyzer, error_signature
from gerviz.self_improvement.loop import EVAL_DATASET, ImprovementLoop
from gerviz.quality.evaluator import ResponseQualityEvaluator


def _analyzer(engine):
    return FailureAnalyzer(engine.metrics, engine.agents)


def test_error_signature_classification():
    assert error_signature("permission denied for file_write") == "permission_denied"
    assert error_signature("status: capability_missing") == "missing_capability"
    assert error_signature("request timeout after 30s") == "timeout"
    assert error_signature("quality_below_threshold:0.41") == "quality_below_threshold"
    assert error_signature("tests failed: 3 errors") == "tests_failed"
    assert error_signature("something odd") == "unclassified"


def test_identify_gaps_from_failures(engine):
    engine.metrics.record("task", task_id="t1", status="failed",
                          error="capability_missing in payments step")
    engine.metrics.record("task", task_id="t2", status="failed",
                          error="capability_missing again")
    engine.metrics.record("quality", task_id="t3", score=0.4)
    gaps = _analyzer(engine).identify_gaps()
    types = {g["type"] for g in gaps}
    assert "recurring_error" in types
    assert "quality_regression" in types


def test_weak_agent_detection(engine):
    a = engine.agents.get("agent-19")
    a.record_task("t1", success=False, quality=0.3, latency_ms=10)
    a.record_task("t2", success=False, quality=0.2, latency_ms=10)
    gaps = _analyzer(engine).identify_gaps()
    assert any(g["type"] == "weak_agent" and g["id"] == "agent-19" for g in gaps)


def test_proposals_are_measurable_and_targeted(engine):
    engine.metrics.record("task", task_id="t1", status="failed",
                          error="capability_missing in payments step")
    props = _analyzer(engine).propose()
    assert props
    for p in props:
        assert p.rationale and p.expected_effect
        assert p.kind in {"prompt", "workflow", "tool", "routing", "agent"}
        assert p.status == "proposed"


def test_improvement_cycle_full_path(engine):
    # seed gaps so the cycle has work to do
    engine.metrics.record("task", task_id="t1", status="failed",
                          error="capability_missing in step s3")
    engine.metrics.record("quality", task_id="t0", score=0.42)
    cycle = engine.improvement.run_cycle(max_proposals=3)

    assert cycle.gaps, "cycle must analyze real gaps"
    assert cycle.proposals, "cycle must plan proposals"
    assert cycle.tested, "every proposal must be tested on the eval dataset"
    for t in cycle.tested:
        assert "score_before" in t and "score_after" in t
    # validation is metric-based, not vibes-based
    for p in cycle.proposals:
        if p.status == "rejected":
            assert p.score_after < 0.6 or p.score_after < p.score_before
    # autonomous deploys stay behind the owner approval gate
    assert cycle.blocked, "without owner approval nothing should deploy"
    assert all(b["reason"] in ("owner_approval", "validation_failed")
               for b in cycle.blocked)
    # after owner approval, a re-cycle can actually deploy
    engine.approve_pending()
    cycle2 = engine.improvement.run_cycle(max_proposals=3)
    assert cycle2.deployed, "approved improvements must deploy on re-run"
    for d in cycle2.deployed:
        assert d["score"] >= 0.6


def test_eval_dataset_is_substantial():
    assert len(EVAL_DATASET) >= 3
    for case in EVAL_DATASET:
        assert case["input"] and case["must_contain"] and case["min_score"] > 0.5


def test_cycle_report_shape(engine):
    r = engine.run_improvement_cycle()
    assert set(r) >= {"cycle_id", "observations", "gaps", "proposals",
                      "tested", "deployed", "blocked"}
    assert r["observations"]["tasks_total"] >= 0
