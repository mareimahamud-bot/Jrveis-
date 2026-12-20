"""Section 10: permissions, approval gates and the audit trail."""

from gerviz.security.approvals import ApprovalGate
from gerviz.security.permissions import SENSITIVE_CATEGORIES, grant


def test_permission_ladder():
    assert grant(["read"], "read")
    assert not grant(["read"], "write")
    assert grant(["read", "write"], "read")
    assert grant(["write"], "read")  # higher rung covers lower
    assert grant(["execute"], "read")
    assert not grant(["execute"], "deploy")
    assert grant(["admin"], "deploy")
    assert grant(["deploy"], "execute")


def test_sensitive_categories_from_master_prompt():
    assert SENSITIVE_CATEGORIES.keys() >= {
        "destructive_db", "auth_change", "payment_change",
        "security_change", "infra_spend", "high_risk_deploy",
    }


def test_gate_blocks_until_owner_approves(tmp_path):
    gate = ApprovalGate(audit_path=tmp_path / "audit.jsonl")
    executed = {"ran": False}

    allowed, payload = gate.execute(
        category="destructive_db",
        description="drop legacy table customers_old",
        requested_by="agent-09",
        action=lambda: executed.update(ran=True),
    )
    assert not allowed                      # blocked autonomously
    assert payload.status == "pending"      # approval request created
    assert not executed["ran"]              # action did NOT run

    gate.decide(payload.id, True, decided_by="owner")
    allowed2, result = gate.execute(
        category="destructive_db",
        description="drop legacy table customers_old",
        requested_by="agent-09",
        action=lambda: executed.update(ran=True),
    )
    assert allowed2 and executed["ran"]     # runs only after approval


def test_rejection_stays_blocked(tmp_path):
    gate = ApprovalGate()
    allowed, req = gate.execute(
        category="payment_change", description="change stripe keys",
        requested_by="agent-31", action=lambda: True,
    )
    assert not allowed
    gate.decide(req.id, False, decided_by="owner")
    allowed2, _ = gate.execute(
        category="payment_change", description="change stripe keys",
        requested_by="agent-31", action=lambda: True,
    )
    assert not allowed2  # rejected request does not authorize execution


def test_non_sensitive_ops_pass_freely(tmp_path):
    gate = ApprovalGate()
    allowed, result = gate.execute(
        category="not_sensitive", description="read config",
        requested_by="agent-01", action=lambda: {"ok": True},
    )
    assert allowed and result == {"ok": True}
    assert gate.requires_approval("not_sensitive") is False


def test_audit_log_is_written(tmp_path):
    path = tmp_path / "audit.jsonl"
    gate = ApprovalGate(audit_path=path)
    _, req = gate.execute(category="infra_spend", description="new gpu node",
                          requested_by="agent-14", action=None)
    gate.decide(req.id, True, decided_by="owner")
    lines = path.read_text().strip().splitlines()
    assert len(lines) == 2  # requested + approved
    assert "requested" in lines[0] and "approved" in lines[1]
    assert len(gate.audit_log) == 2


def test_preauthorized_category_skips_gate():
    gate = ApprovalGate(preauthorized={"infra_spend"})
    assert gate.requires_approval("infra_spend") is False
