"""Section 5: dynamic service registry + new-capability development workflow."""

import pytest

from gerviz.services.registry import STATUSES, ServiceRegistry


def test_lifecycle_transitions():
    reg = ServiceRegistry()
    svc = reg.register(name="payments service", description="stripe-like gateway")
    assert svc.status == "proposed"
    reg.transition(svc.id, "developing")
    reg.transition(svc.id, "testing")
    reg.transition(svc.id, "validated")
    reg.transition(svc.id, "pending_approval")
    assert svc.status == "pending_approval"
    # illegal jumps are rejected (cannot skip straight from proposed to live)
    with pytest.raises(ValueError):
        reg2 = ServiceRegistry()
        s2 = reg2.register(name="x", description="y")
        reg2.transition(s2.id, "available")
    reg.transition(svc.id, "available", "owner approved")
    assert svc.status == "available"
    assert len(svc.history) >= 6


def test_discovery_only_returns_available_services():
    reg = ServiceRegistry()
    a = reg.register(name="ocr document service", description="extract text from scans")
    b = reg.register(name="payment gateway", description="accept card payments")
    reg.transition(b.id, "developing")
    # only *available* services are discoverable
    assert reg.discover("ocr") == []
    reg.transition(b.id, "testing")
    reg.transition(b.id, "validated")
    reg.transition(b.id, "pending_approval")
    reg.transition(b.id, "available")
    found = reg.discover("payment")
    assert found and found[0]["id"] == b.id


def test_persistence_roundtrip(tmp_path):
    path = tmp_path / "services.json"
    reg = ServiceRegistry(path)
    svc = reg.register(name="webhook relay", description="forward events")
    reg.transition(svc.id, "developing")
    again = ServiceRegistry(path)
    assert again.get(svc.id).status == "developing"
    assert again.get(svc.id).name == "webhook relay"


def test_capability_workflow_end_to_end(engine):
    """Missing service -> developed, TESTED for real, registered, gated."""
    report = engine.capabilities.run(
        request="I need OCR capability for invoices",
        capability="ocr",
        customer_id="acme",
    )
    svc = engine.services.get(report.service_id)
    # real module + real test were scaffolded into the workspace
    ws = engine.config.workspace_dir
    assert (ws / "capabilities" / "ocr_service.py").exists()
    assert (ws / "test_capability_ocr.py").exists()
    # the automated tests actually executed and passed
    assert svc.test_results.get("executed") is True
    assert svc.test_results.get("passed") is True
    # lifecycle advanced to the approval gate (autonomous deploy is blocked)
    assert svc.status == "pending_approval"
    assert report.blocked_on == "owner_approval"
    # owner approves -> available & discoverable
    status = engine.capabilities.approve_activation(svc.id)
    assert status == "available"
    assert any(s["id"] == svc.id for s in engine.discover_service("ocr"))


def test_capability_workflow_blocked_without_test_runner(engine):
    engine.capabilities.run_tests = None
    report = engine.capabilities.run(
        request="add charts capability", capability="charts", customer_id="acme"
    )
    assert report.blocked_on == "tests_failed"
    assert engine.services.get(report.service_id).status == "developing"


def test_status_set_is_complete():
    assert set(STATUSES) == {
        "proposed", "developing", "testing", "validated",
        "pending_approval", "available", "rejected",
    }
