"""Section 11: administrator dashboard API."""

from fastapi.testclient import TestClient

from gerviz.dashboard.api import create_app


def _client(engine):
    return TestClient(create_app(engine))


def test_health(engine):
    c = _client(engine)
    assert c.get("/api/health").json() == {"status": "ok"}


def test_agents_endpoint_lists_all_40(engine):
    data = _client(engine).get("/api/agents").json()
    assert data["stats"]["total"] == 40
    assert len(data["agents"]) == 40
    assert data["agents"][0]["status"] == "active"


def test_agent_toggle(engine):
    c = _client(engine)
    r = c.post("/api/agents/agent-06/status", params={"active": "false"})
    assert r.json()["status"] == "inactive"
    r2 = c.post("/api/agents/agent-06/status", params={"active": "true"})
    assert r2.json()["status"] == "active"


def test_run_task_through_api(engine):
    c = _client(engine)
    r = c.post("/api/tasks", json={"request": "fix this backend api bug",
                                   "customer_id": "acme"})
    body = r.json()
    assert body["status"] in ("completed", "completed_with_warnings")
    assert body["plan"]["steps"]
    tasks = c.get("/api/tasks").json()["tasks"]
    assert any(t["task_id"] == body["task_id"] for t in tasks)


def test_services_and_discovery(engine):
    c = _client(engine)
    c.post("/api/tasks", json={"request": "payment system integration"})
    services = c.get("/api/services").json()["services"]
    assert services, "capability workflow should register a service"
    found = c.get("/api/services/discover", params={"q": "payments"}).json()
    assert isinstance(found["results"], list)


def test_metrics_quality_tools_endpoints(engine):
    c = _client(engine)
    c.post("/api/tasks", json={"request": "refactor frontend ui"})
    m = c.get("/api/metrics").json()
    assert m["tasks_total"] >= 1
    q = c.get("/api/quality").json()
    assert q["samples"] >= 1 and 0 <= (q["avg"] or 0) <= 1
    t = c.get("/api/tools").json()
    assert "file_read" in t["available"] and "db_query" in t["declared"]


def test_approvals_flow(engine):
    c = _client(engine)
    # create a pending approval via the capability workflow
    c.post("/api/tasks", json={"request": "payment system for my store"})
    pending = c.get("/api/approvals").json()["pending"]
    assert pending, "high-risk activation must require approval"
    r = c.post(f"/api/approvals/{pending[0]['id']}",
               json={"approved": True, "decided_by": "owner"})
    assert r.json()["status"] == "approved"
    assert c.get("/api/approvals").json()["pending"] == []


def test_improvement_cycle_endpoint(engine):
    c = _client(engine)
    engine.metrics.record("task", task_id="t1", status="failed",
                          error="capability_missing in step")
    r = c.post("/api/improvement/cycle").json()
    assert r["cycle_id"].startswith("cyc-")


def test_dashboard_payload(engine):
    data = _client(engine).get("/api/dashboard").json()
    for key in ("agents", "tasks", "services", "metrics", "quality",
                "tools", "approvals_pending", "model_usage"):
        assert key in data
    assert len(data["agents"]) == 40


def test_audit_endpoint(engine):
    c = _client(engine)
    c.post("/api/tasks", json={"request": "payment system integration"})
    audit = c.get("/api/audit").json()["audit"]
    assert isinstance(audit, list)
