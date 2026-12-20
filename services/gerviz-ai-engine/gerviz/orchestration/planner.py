"""Task Planning agent (agent-03): deterministic decomposition of a request
into small, ordered, verifiable operations."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from ..agents.base import Agent
from ..config import CONFIG
from .capabilities import detect_capabilities, looks_like_new_service_request
from .router import RoutingDecision


@dataclass
class PlanStep:
    id: str
    title: str
    agent_id: str
    capability: str
    verify: str  # how this step proves it succeeded
    status: str = "pending"  # pending | running | done | failed | skipped
    result: Optional[Dict[str, Any]] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "title": self.title,
            "agent_id": self.agent_id,
            "capability": self.capability,
            "verify": self.verify,
            "status": self.status,
            "result": self.result,
        }


@dataclass
class Plan:
    request: str
    steps: List[PlanStep] = field(default_factory=list)
    new_service_requested: bool = False

    @property
    def pending(self) -> List[PlanStep]:
        return [s for s in self.steps if s.status == "pending"]

    def to_dict(self) -> Dict[str, Any]:
        return {
            "request": self.request,
            "new_service_requested": self.new_service_requested,
            "steps": [s.to_dict() for s in self.steps],
        }


class TaskPlanner:
    """Decomposition rules are explicit and testable; an LLM can be layered
    on top later by replacing :meth:`decompose`."""

    def __init__(self, max_steps: int = CONFIG.max_plan_steps) -> None:
        self.max_steps = max_steps

    def decompose(self, request: str, routing: RoutingDecision) -> Plan:
        plan = Plan(request=request)
        plan.new_service_requested = looks_like_new_service_request(request) or bool(routing.missing)

        caps = routing.capabilities or ["analysis"]
        agents_by_cap = self._agent_index(routing.agents)

        # Stage 1: understand & confirm requirements (always)
        plan.steps.append(
            PlanStep(
                id="s1",
                title="Understand the objective and produce acceptance criteria",
                agent_id="agent-04",
                capability="requirements",
                verify="acceptance criteria listed for every requested item",
            )
        )

        # Stage 2: missing capability? -> run the capability workflow first
        if plan.new_service_requested:
            plan.steps.append(
                PlanStep(
                    id="s2",
                    title="Detect missing capabilities and open the New Capability Development Workflow",
                    agent_id="agent-30",
                    capability="discovery",
                    verify="service record created in the dynamic service registry",
                )
            )

        # Stage 3..n: one implementation step per detected capability
        n = 3
        for cap in caps:
            if n > self.max_steps:
                break
            agent = agents_by_cap.get(cap) or routing.agents[0]
            plan.steps.append(
                PlanStep(
                    id=f"s{n}",
                    title=f"Implement / handle capability: {cap}",
                    agent_id=agent.id,
                    capability=cap,
                    verify="tool calls succeeded and result inspected",
                )
            )
            n += 1

        # Quality gate step
        plan.steps.append(
            PlanStep(
                id=f"s{n}",
                title="Evaluate answer quality (9 dimensions) and rework if below threshold",
                agent_id="agent-28",
                capability="quality",
                verify="quality score >= delivery threshold",
            )
        )
        n += 1

        # Verification step
        plan.steps.append(
            PlanStep(
                id=f"s{n}",
                title="Verify results (tests / evidence) and assemble delivery",
                agent_id="agent-35",
                capability="testing",
                verify="verification evidence attached to the delivered result",
            )
        )
        return plan

    def _agent_index(self, agents: List[Agent]) -> Dict[str, Agent]:
        index: Dict[str, Agent] = {}
        for a in agents:
            for c in a.capabilities:
                index.setdefault(c, a)
        return index
