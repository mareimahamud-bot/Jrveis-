"""Section 2: exactly 40 specialized agents, fully specified."""

from gerviz.agents.base import PERMISSION_LEVELS, Agent
from gerviz.agents.catalog import AGENTS
from gerviz.agents.registry import AgentRegistry, default_registry

GROUPS = {
    "A. AI Management and Orchestration": 5,
    "B. Software Engineering": 10,
    "C. Code Intelligence": 8,
    "D. AI and Knowledge Engineering": 6,
    "E. Service and Capability Development": 5,
    "F. Security and Quality": 6,
}


def test_exactly_40_agents():
    assert len(AGENTS) == 40
    assert len(AgentRegistry()) == 40


def test_unique_ids_and_expected_groups():
    ids = [a.id for a in AGENTS]
    assert len(set(ids)) == 40
    assert ids == [f"agent-{i:02d}" for i in range(1, 41)]
    counts = {}
    for a in AGENTS:
        counts[a.group] = counts.get(a.group, 0) + 1
    assert counts == GROUPS


def test_every_agent_is_well_formed():
    for spec in AGENTS:
        assert spec.description.strip(), spec.id
        assert len(spec.responsibilities) >= 3, spec.id
        assert spec.capabilities, spec.id
        assert spec.tools, spec.id
        assert spec.permissions, spec.id
        for p in spec.permissions:
            assert p in PERMISSION_LEVELS, f"{spec.id}: bad permission {p}"
        assert spec.model_tier in {"fast", "standard", "coding", "reasoning"}


def test_system_prompt_is_specialized():
    reg = default_registry()
    chief = reg.get("agent-01")
    orchestrator = reg.get("agent-02")
    p1, p2 = chief.system_prompt(), orchestrator.system_prompt()
    assert p1 != p2
    assert "Chief AI Architect" in p1
    assert "Master Orchestrator" in p2
    assert "RESPONSIBILITIES" in p1 and "OPERATING RULES" in p1
    # prompt lists the agent's own tools
    assert "file_read" in p1


def test_registry_capability_routing():
    reg = default_registry()
    front = reg.select_for_task(["frontend", "css"], limit=3)
    assert front and front[0].id == "agent-06"
    sec = reg.matching(["security"])
    assert any(a.id == "agent-36" for a in sec)
    # inactive agents are excluded
    reg.deactivate("agent-06")
    assert all(a.id != "agent-06" for a in reg.select_for_task(["frontend"], limit=5))
    reg.activate("agent-06")


def test_agent_lifecycle_and_metrics():
    spec = AGENTS[0]
    agent = Agent(spec)
    assert agent.status == "active"
    assert agent.success_rate == 1.0
    agent.record_task("t1", success=True, quality=0.9, latency_ms=12.0)
    agent.record_task("t2", success=False, quality=0.4, latency_ms=30.0)
    assert agent.success_rate == 0.5
    d = agent.to_dict()
    assert d["tasks_completed"] == 1 and d["tasks_failed"] == 1


def test_all_six_groups_present():
    reg = default_registry()
    for g in GROUPS:
        assert reg.by_group(g), g
    stats = reg.stats()
    assert stats["total"] == 40 and stats["active"] == 40 and stats["groups"] == 6
