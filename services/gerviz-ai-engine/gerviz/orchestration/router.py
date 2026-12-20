"""Intelligent Task Routing (agent-05 logic): capabilities -> best agents."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional

from ..agents.base import Agent
from ..agents.registry import AgentRegistry
from .capabilities import detect_capabilities, missing_capabilities


@dataclass
class RoutingDecision:
    capabilities: List[str]
    agents: List[Agent]
    missing: List[str]
    rationale: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict:
        return {
            "capabilities": self.capabilities,
            "agents": [{"id": a.id, "name": a.name, "group": a.group} for a in self.agents],
            "missing_capabilities": self.missing,
            "rationale": self.rationale,
        }


class IntelligentRouter:
    def __init__(self, registry: AgentRegistry, available_tools: Optional[set] = None) -> None:
        self.registry = registry
        self.available_tools = available_tools or set()

    def route(self, request: str, max_agents: int = 5) -> RoutingDecision:
        caps = detect_capabilities(request)
        agents = self.registry.select_for_task(caps, limit=max_agents)
        missing = missing_capabilities(caps, self.available_tools)

        rationale = [f"detected capabilities: {', '.join(caps)}"]
        if agents:
            rationale.append(
                "selected agents: " + ", ".join(f"{a.name} ({a.id})" for a in agents)
            )
        else:
            # fall back to planning/analysis agents when nothing matches
            fallback = [self.registry.get("agent-03"), self.registry.get("agent-04")]
            agents = fallback
            rationale.append("no direct capability match — escalated to planning/requirements")
        if missing:
            rationale.append(
                "missing capabilities will open the New Capability Development Workflow: "
                + ", ".join(missing)
            )
        return RoutingDecision(capabilities=caps, agents=agents, missing=missing, rationale=rationale)
