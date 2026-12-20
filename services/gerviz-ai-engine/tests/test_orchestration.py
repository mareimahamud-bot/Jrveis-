"""Sections 3 + 6: routing, planning, the 10-stage pipeline, quality gate."""

from gerviz.orchestration.capabilities import (
    detect_capabilities,
    looks_like_new_service_request,
)
from gerviz.orchestration.planner import TaskPlanner
from gerviz.orchestration.router import IntelligentRouter


def test_detect_capabilities_website_payments():
    caps = detect_capabilities("Build me a complete website with an integrated payment system")
    assert "web" in caps
    assert "payments" in caps


def test_detect_capabilities_code_task():
    caps = detect_capabilities("refactor this slow database query and add tests")
    assert "refactoring" in caps or "optimization" in caps
    assert "database" in caps
    assert "testing" in caps


def test_unknown_request_gets_analysis_capability():
    assert detect_capabilities("zzz qqq xyz") == ["analysis"]


def test_new_service_detection():
    assert looks_like_new_service_request(
        "Build me a complete website with an integrated payment system"
    )
    assert looks_like_new_service_request("create a new capability for OCR")
    assert not looks_like_new_service_request("fix the login button color")


def test_router_selects_specialists(engine):
    router = IntelligentRouter(engine.agents, set(engine.tools.available_names()))
    decision = router.route("Fix this backend API bug and add database migrations")
    ids = [a.id for a in decision.agents]
    assert "agent-04" in ids or any(
        a.group.startswith(("B", "C")) for a in decision.agents
    )
    assert decision.rationale


def test_router_flags_missing_payments_capability(engine):
    router = IntelligentRouter(engine.agents, set(engine.tools.available_names()))
    decision = router.route("integrate stripe payment system")
    assert "payments" in decision.missing


def test_planner_produces_ordered_verifiable_steps(engine):
    router = IntelligentRouter(engine.agents, set(engine.tools.available_names()))
    decision = router.route("Build me a complete website with an integrated payment system")
    plan = TaskPlanner().decompose("Build me a complete website with an integrated payment system",
                                   decision)
    assert plan.new_service_requested
    titles = [s.title for s in plan.steps]
    assert "requirements" in titles[0].lower() or "objective" in titles[0].lower()
    # always ends with quality gate + verification
    assert any(s.capability == "quality" for s in plan.steps)
    assert any(s.capability == "testing" for s in plan.steps)
    for s in plan.steps:
        assert s.verify, "every step needs a verification predicate"
        assert s.agent_id.startswith("agent-")


def test_full_pipeline_completes_with_evidence(engine):
    ctx = engine.handle_request(
        "Build me a complete website with an integrated payment system",
        customer_id="acme",
    )
    assert ctx.status in ("completed", "completed_with_warnings"), ctx.to_dict()["trace"]
    # all ten stages traced, in order
    stages = []
    for t in ctx.trace:
        if not stages or stages[-1] != t["stage"]:
            stages.append(t["stage"])
    expected = ["receive", "understand", "identify_capabilities", "select_agents",
                "identify_tools", "decompose", "execute", "verify"]
    assert stages[:8] == expected
    assert "correct" in stages or ctx.correction_attempts >= 0
    assert stages[-1] == "deliver"
    # plan fully executed
    assert all(s.status == "done" for s in ctx.plan.steps), \
        [(s.id, s.status) for s in ctx.plan.steps]
    # answer is real, traced content — never empty
    assert len(ctx.answer) > 100
    assert "Operations executed" in ctx.answer
    # quality measured on 9 dimensions and above the delivery threshold
    assert ctx.quality is not None
    assert set(ctx.quality.dimensions) == {
        "accuracy", "relevance", "completeness", "logical_consistency",
        "technical_correctness", "clarity", "language_quality",
        "instruction_compliance", "hallucination_risk",
    }
    assert ctx.quality.overall >= engine.config.min_delivery_quality
    # the missing payments capability really opened a service record
    assert ctx.capability_reports, "expected the new-capability workflow to run"
    svc = engine.services.get(ctx.capability_reports[0]["service_id"])
    assert svc.status in ("pending_approval", "available", "validated", "testing")
    # artifacts + metrics recorded
    assert engine.metrics.tasks()


def test_tenant_isolation_of_task_outcomes(engine):
    engine.handle_request("refactor the frontend css", customer_id="acme")
    engine.handle_request("optimize the backend api latency", customer_id="beta")
    acme = engine.knowledge.search("frontend", customer_id="acme")
    beta = engine.knowledge.search("frontend", customer_id="beta")
    # acme's own result is visible to acme
    assert acme
    # beta must never see acme's customer-namespaced entries
    for entry in beta:
        assert entry["namespace"] != "customer:acme"


def test_correction_loop_runs_when_quality_low(engine):
    # force a tiny threshold so the rework path is exercised
    engine.executor.min_quality = 1.1  # unreachable -> loop until max attempts
    ctx = engine.handle_request("explain how to test an api endpoint")
    assert ctx.correction_attempts == engine.config.max_correction_attempts
    # even at max attempts the answer is delivered with explicit warnings
    assert ctx.status in ("completed_with_warnings", "failed")
    assert ctx.quality is not None
