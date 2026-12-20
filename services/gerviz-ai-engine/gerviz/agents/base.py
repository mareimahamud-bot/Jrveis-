"""Agent primitives: specification, runtime wrapper and prompt builder."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, List

# Permission ladder used across the engine (see gerviz.security.permissions)
PERMISSION_LEVELS = ["read", "write", "execute", "deploy", "admin"]

PROMPT_TEMPLATE = """You are the {name}, a specialist agent inside the Gerviz autonomous
AI engineering ecosystem (group: {group}).

MISSION
{description}

RESPONSIBILITIES
{responsibilities}

CAPABILITIES YOU COVER
{capabilities}

OPERATING RULES
- Work only inside your responsibility boundary; escalate to the Master
  Orchestrator when a task leaves your domain.
- Use only the tools you are granted: {tools}.
- Never claim a task is complete without verifying its result.
- Prefer real verification (tests, execution, source inspection) over
  assumptions; state uncertainty explicitly when evidence is missing.
- Respect customer data isolation and the permission ladder: {permissions}.
- Log every action so the audit trail and the self-improvement loop can
  evaluate your performance.

PERFORMANCE METRICS
{metrics}
"""


@dataclass
class AgentSpec:
    """Static definition of one specialized agent."""

    id: str
    name: str
    group: str
    description: str
    responsibilities: List[str]
    capabilities: List[str]
    tools: List[str]
    permissions: List[str] = field(default_factory=lambda: ["read"])
    model_tier: str = "standard"
    metrics: List[str] = field(
        default_factory=lambda: [
            "task_success_rate",
            "avg_latency_ms",
            "avg_quality_score",
        ]
    )

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "group": self.group,
            "description": self.description,
            "responsibilities": self.responsibilities,
            "capabilities": self.capabilities,
            "tools": self.tools,
            "permissions": self.permissions,
            "model_tier": self.model_tier,
            "metrics": self.metrics,
        }


class Agent:
    """Runtime wrapper around an AgentSpec."""

    def __init__(self, spec: AgentSpec) -> None:
        self.spec = spec
        self.status = "active"  # active | inactive
        self.task_history: List[Dict[str, Any]] = []

    # -- identity ---------------------------------------------------------
    @property
    def id(self) -> str:
        return self.spec.id

    @property
    def name(self) -> str:
        return self.spec.name

    @property
    def group(self) -> str:
        return self.spec.group

    @property
    def capabilities(self) -> List[str]:
        return self.spec.capabilities

    @property
    def permissions(self) -> List[str]:
        return self.spec.permissions

    # -- behaviour --------------------------------------------------------
    def system_prompt(self) -> str:
        """Build the specialized system prompt for this agent."""
        resp = "\n".join(f"- {r}" for r in self.spec.responsibilities)
        caps = ", ".join(self.spec.capabilities) or "-"
        return PROMPT_TEMPLATE.format(
            name=self.spec.name,
            group=self.spec.group,
            description=self.spec.description,
            responsibilities=resp,
            capabilities=caps,
            tools=", ".join(self.spec.tools) or "none",
            permissions=", ".join(self.spec.permissions) or "read",
            metrics=", ".join(self.spec.metrics),
        )

    def can_use_tool(self, tool_name: str, granted_tools: List[str]) -> bool:
        return tool_name in self.spec.tools and tool_name in granted_tools

    def record_task(self, task_id: str, success: bool, quality: float, latency_ms: float) -> None:
        self.task_history.append(
            {
                "task_id": task_id,
                "success": success,
                "quality": quality,
                "latency_ms": latency_ms,
            }
        )

    @property
    def success_rate(self) -> float:
        if not self.task_history:
            return 1.0  # no evidence of failure yet
        ok = sum(1 for t in self.task_history if t["success"])
        return ok / len(self.task_history)

    def to_dict(self) -> Dict[str, Any]:
        d = self.spec.to_dict()
        d.update(
            {
                "status": self.status,
                "tasks_completed": sum(1 for t in self.task_history if t["success"]),
                "tasks_failed": sum(1 for t in self.task_history if not t["success"]),
                "success_rate": round(self.success_rate, 3),
            }
        )
        return d
