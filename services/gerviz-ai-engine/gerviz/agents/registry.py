"""Agent registry: loads all 40 agents and routes capabilities to them."""

from __future__ import annotations

from typing import Dict, Iterable, List, Optional

from .base import Agent, AgentSpec
from .catalog import AGENTS


class AgentRegistry:
    """Holds every :class:`Agent` and answers capability-based lookups."""

    def __init__(self, specs: Optional[List[AgentSpec]] = None) -> None:
        specs = specs if specs is not None else AGENTS
        self._agents: Dict[str, Agent] = {}
        for spec in specs:
            if spec.id in self._agents:
                raise ValueError(f"duplicate agent id: {spec.id}")
            self._agents[spec.id] = Agent(spec)

    # -- basic access -----------------------------------------------------
    def __len__(self) -> int:
        return len(self._agents)

    def __iter__(self):
        return iter(self._agents.values())

    def get(self, agent_id: str) -> Agent:
        if agent_id not in self._agents:
            raise KeyError(f"unknown agent: {agent_id}")
        return self._agents[agent_id]

    def all(self) -> List[Agent]:
        return list(self._agents.values())

    def by_group(self, group: str) -> List[Agent]:
        return [a for a in self._agents.values() if a.group == group]

    def activate(self, agent_id: str) -> None:
        self.get(agent_id).status = "active"

    def deactivate(self, agent_id: str) -> None:
        self.get(agent_id).status = "inactive"

    # -- capability routing ----------------------------------------------
    def matching(self, capabilities: Iterable[str]) -> List[Agent]:
        """Active agents whose capability tags intersect `capabilities`,
        ranked by number of matched tags then by historical success rate."""
        wanted = {c.lower() for c in capabilities}
        scored: List[tuple] = []
        for agent in self._agents.values():
            if agent.status != "active":
                continue
            overlap = wanted & {c.lower() for c in agent.capabilities}
            if overlap:
                scored.append((len(overlap), agent.success_rate, agent))
        scored.sort(key=lambda t: (-t[0], -t[1]))
        return [a for _, _, a in scored]

    def select_for_task(
        self,
        capabilities: Iterable[str],
        limit: int = 4,
        exclude: Optional[Iterable[str]] = None,
    ) -> List[Agent]:
        excluded = set(exclude or [])
        return [a for a in self.matching(capabilities) if a.id not in excluded][:limit]

    def stats(self) -> Dict[str, int]:
        groups: Dict[str, int] = {}
        active = 0
        for a in self._agents.values():
            groups[a.group] = groups.get(a.group, 0) + 1
            if a.status == "active":
                active += 1
        return {"total": len(self._agents), "active": active, "groups": len(groups)}


# Module-level default registry (lazy singleton) --------------------------
_DEFAULT: Optional[AgentRegistry] = None


def default_registry() -> AgentRegistry:
    global _DEFAULT
    if _DEFAULT is None:
        _DEFAULT = AgentRegistry()
    return _DEFAULT
