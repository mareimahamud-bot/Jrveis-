"""Engine facade — wires every Gerviz part into one usable object.

    engine = GervizEngine()
    result = engine.handle_request("Build me a website with payments")
    engine.run_improvement_cycle()

Parts remain independently importable so an existing Gerviz deployment can
adopt them incrementally (section 13: integrate, don't replace).
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Optional

from .agents.registry import AgentRegistry, default_registry
from .config import CONFIG, EngineConfig
from .knowledge.store import KnowledgeStore
from .metrics.store import MetricsStore
from .models.router import ModelRouter
from .orchestration.executor import TaskContext, TaskExecutor
from .orchestration.planner import TaskPlanner
from .orchestration.router import IntelligentRouter
from .quality.evaluator import ResponseQualityEvaluator
from .security.approvals import ApprovalGate
from .self_improvement.analyzer import FailureAnalyzer
from .self_improvement.loop import ImprovementLoop
from .services.capability_workflow import CapabilityWorkflow
from .services.registry import ServiceRegistry
from .tools.builtin import build_default_registry


class GervizEngine:
    def __init__(self, config: Optional[EngineConfig] = None) -> None:
        self.config = config or CONFIG
        self.config.ensure_dirs()
        data = self.config.data_dir

        # core parts
        self.agents: AgentRegistry = default_registry()
        self.tools = build_default_registry(self.config.workspace_dir)
        self.knowledge = KnowledgeStore(data / "knowledge.json")
        self.metrics = MetricsStore(data / "metrics.json")
        self.services = ServiceRegistry(data / "services.json")
        self.gate = ApprovalGate(
            owner_approved=self.config.owner_approved,
            audit_path=data / "audit.jsonl",
        )
        self.evaluator = ResponseQualityEvaluator()
        self.model_router = ModelRouter(
            metrics=self.metrics, allow_remote=self.config.enable_remote_models
        )

        # capability (missing service) workflow with a REAL test runner
        self.capabilities = CapabilityWorkflow(
            registry=self.services,
            agents=self.agents,
            gate=self.gate,
            workspace_root=self.config.workspace_dir,
            run_tests=lambda: self.tools.dispatch("run_tests", ["execute"]),
        )

        # orchestration
        self.executor = TaskExecutor(
            agents=self.agents,
            tools=self.tools,
            router=self.model_router,
            evaluator=self.evaluator,
            planner=TaskPlanner(max_steps=self.config.max_plan_steps),
            intelligent_router=IntelligentRouter(self.agents, set(self.tools.available_names())),
            knowledge=self.knowledge,
            metrics=self.metrics,
            gate=self.gate,
            capabilities=self.capabilities,
            min_quality=self.config.min_delivery_quality,
            max_corrections=self.config.max_correction_attempts,
        )

        # self-improvement loop
        self.analyzer = FailureAnalyzer(self.metrics, self.agents)
        self.improvement = ImprovementLoop(
            analyzer=self.analyzer,
            metrics=self.metrics,
            gate=self.gate,
            evaluator=self.evaluator,
        )

    # -- public API -------------------------------------------------------
    def handle_request(self, request: str, customer_id: str = "anonymous") -> TaskContext:
        """Run one customer request through the full autonomous workflow."""
        return self.executor.run(request, customer_id=customer_id)

    def run_improvement_cycle(self, max_proposals: int = 3) -> Dict[str, Any]:
        """Run one OBSERVE→…→IMPROVE cycle and return its report."""
        return self.improvement.run_cycle(max_proposals=max_proposals).to_dict()

    def approve_pending(self, decided_by: str = "owner") -> int:
        """Owner action: approve everything waiting on the safety gate."""
        return self.gate.approve_all_pending(decided_by)

    def discover_service(self, query: str) -> list:
        return self.services.discover(query)

    # -- dashboard payload -------------------------------------------------
    def dashboard(self) -> Dict[str, Any]:
        tasks = self.metrics.tasks()
        scores = self.metrics.quality_scores()
        summary = self.metrics.summary()
        return {
            "agents": [a.to_dict() for a in self.agents.all()],
            "agent_stats": self.agents.stats(),
            "tasks": [
                {
                    "task_id": t.get("task_id"),
                    "status": t.get("status"),
                    "stage": t.get("stage"),
                    "latency_ms": t.get("latency_ms"),
                    "request": t.get("request"),
                    "ts": t.get("ts"),
                }
                for t in tasks
            ],
            "services": [s.to_dict() for s in self.services.all()],
            "metrics": summary,
            "quality": {
                "avg": round(sum(scores) / len(scores), 3) if scores else None,
                "samples": len(scores),
                "history": [round(s, 3) for s in scores[-50:]],
            },
            "tools": {
                "available": self.tools.available_names(),
                "declared": self.tools.declared_names(),
            },
            "approvals_pending": sum(1 for r in self.gate.requests if r.status == "pending"),
            "audit_events": len(self.gate.audit_log),
            "knowledge_entries": self.knowledge.count(),
            "model_usage": summary.get("model_usage", {}),
            "total_cost_usd": summary.get("total_cost_usd", 0.0),
            "improvement_cycles": len(self.improvement.history),
        }
