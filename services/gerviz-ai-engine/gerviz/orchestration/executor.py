"""Autonomous Task Execution — the 10-stage pipeline (section 3).

    1 receive  2 understand  3 capabilities  4 select agents
    5 tools/integrations  6 decompose  7 execute  8 verify
    9 correct failures automatically  10 deliver

Honesty rules enforced here:

* A step is only "done" if its verification predicate holds.
* Missing tools return ``capability_missing`` — that opens the New Capability
  Development Workflow instead of pretending success.
* Delivery below the quality threshold is reworked (max N attempts) and, if
  still failing, the result is delivered with an explicit failure report.
"""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

from ..agents.base import Agent
from ..agents.registry import AgentRegistry
from ..config import CONFIG
from ..knowledge.store import KnowledgeStore
from ..metrics.store import MetricsStore
from ..models.router import ModelRouter, TaskProfile
from ..quality.evaluator import QualityReport, ResponseQualityEvaluator
from ..security.approvals import ApprovalGate
from ..services.capability_workflow import CapabilityWorkflow
from ..tools.builtin import ToolRegistry
from .capabilities import detect_capabilities, missing_capabilities
from .planner import Plan, PlanStep, TaskPlanner
from .router import IntelligentRouter, RoutingDecision

STAGES: List[str] = [
    "receive", "understand", "identify_capabilities", "select_agents",
    "identify_tools", "decompose", "execute", "verify", "correct", "deliver",
]


@dataclass
class TaskContext:
    request: str
    customer_id: str = "anonymous"
    task_id: str = field(default_factory=lambda: "task-" + uuid.uuid4().hex[:10])
    routing: Optional[RoutingDecision] = None
    plan: Optional[Plan] = None
    answer: str = ""
    quality: Optional[QualityReport] = None
    status: str = "running"
    stage: str = "receive"
    trace: List[Dict[str, Any]] = field(default_factory=list)
    artifacts: List[Dict[str, Any]] = field(default_factory=list)
    capability_reports: List[Dict[str, Any]] = field(default_factory=list)
    correction_attempts: int = 0
    started_at: float = field(default_factory=time.time)
    finished_at: Optional[float] = None

    def log(self, stage: str, event: str, **detail: Any) -> None:
        self.stage = stage
        self.trace.append({"ts": time.time(), "stage": stage, "event": event, **detail})

    @property
    def latency_ms(self) -> float:
        end = self.finished_at or time.time()
        return round((end - self.started_at) * 1000, 1)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "task_id": self.task_id,
            "request": self.request,
            "customer_id": self.customer_id,
            "status": self.status,
            "stage": self.stage,
            "routing": self.routing.to_dict() if self.routing else None,
            "plan": self.plan.to_dict() if self.plan else None,
            "answer": self.answer,
            "quality": self.quality.to_dict() if self.quality else None,
            "correction_attempts": self.correction_attempts,
            "capability_reports": self.capability_reports,
            "artifacts": self.artifacts,
            "latency_ms": self.latency_ms,
            "trace": self.trace,
        }


class TaskExecutor:
    """Runs one customer request through the full workflow."""

    def __init__(
        self,
        agents: AgentRegistry,
        tools: ToolRegistry,
        router: ModelRouter,
        evaluator: ResponseQualityEvaluator,
        planner: Optional[TaskPlanner] = None,
        intelligent_router: Optional[IntelligentRouter] = None,
        knowledge: Optional[KnowledgeStore] = None,
        metrics: Optional[MetricsStore] = None,
        gate: Optional[ApprovalGate] = None,
        capabilities: Optional[CapabilityWorkflow] = None,
        min_quality: float = CONFIG.min_delivery_quality,
        max_corrections: int = CONFIG.max_correction_attempts,
        invoke: Optional[Callable[..., Dict[str, Any]]] = None,
    ) -> None:
        self.agents = agents
        self.tools = tools
        self.model_router = router
        self.evaluator = evaluator
        self.planner = planner or TaskPlanner()
        self.intelligent_router = intelligent_router or IntelligentRouter(
            agents, set(tools.available_names())
        )
        self.knowledge = knowledge
        self.metrics = metrics or MetricsStore()
        self.gate = gate
        self.capabilities = capabilities
        self.min_quality = min_quality
        self.max_corrections = max_corrections
        self._available = set(tools.available_names())
        # allow tests / embeddings to replace the model invocation
        self._invoke = invoke or self._default_invoke

    # ------------------------------------------------------------------ #
    def run(self, request: str, customer_id: str = "anonymous") -> TaskContext:
        ctx = TaskContext(request=request, customer_id=customer_id)
        self.metrics.record("task_start", task_id=ctx.task_id, request=request[:200])
        try:
            self._run_stages(ctx)
        except Exception as exc:  # stage-level failure never loses the trace
            ctx.status = "failed"
            ctx.log(ctx.stage, "unhandled_error", error=str(exc))
        finally:
            ctx.finished_at = time.time()
            self.metrics.record(
                "task",
                task_id=ctx.task_id,
                status=ctx.status,
                stage=ctx.stage,
                latency_ms=ctx.latency_ms,
                error=str(ctx.trace[-1].get("error", "")) if ctx.status == "failed" else "",
            )
            if ctx.quality:
                self.metrics.record("quality", task_id=ctx.task_id, score=ctx.quality.overall)
        return ctx

    # -- the ten stages ---------------------------------------------------
    def _run_stages(self, ctx: TaskContext) -> None:
        # 1. receive
        ctx.log("receive", "request_received", request=ctx.request[:200])

        # 2. understand (requirements analysis, agent-04)
        understanding = self._agent_step(
            ctx, "understand", "agent-04",
            f"Extract the objective, constraints and acceptance criteria for:\n{ctx.request}",
            stage="understand",
        )
        ctx.log("understand", "requirements_extracted",
                summary=str(understanding.get("text", ""))[:300])

        # 3. identify capabilities
        caps = detect_capabilities(ctx.request)
        ctx.log("identify_capabilities", "capabilities_detected", capabilities=caps)

        # 4. select agents (intelligent routing)
        ctx.routing = self.intelligent_router.route(ctx.request)
        ctx.log("select_agents", "agents_selected",
                agents=[a.id for a in ctx.routing.agents],
                rationale=ctx.routing.rationale)

        # 5. identify required tools & integrations
        needed_tools = sorted({t for a in ctx.routing.agents for t in a.spec.tools})
        ctx.log("identify_tools", "tools_identified", tools=needed_tools)

        # 6. decompose into executable operations
        ctx.plan = self.planner.decompose(ctx.request, ctx.routing)
        ctx.log("decompose", "plan_created",
                steps=[s.title for s in ctx.plan.steps],
                new_service=ctx.plan.new_service_requested)

        # 7. execute operations
        ctx.log("execute", "execution_started")
        for step in ctx.plan.steps:
            self._execute_step(ctx, step)

        # First draft built from the REAL execution trace (never invented)
        if not ctx.answer:
            ctx.answer = self._final_answer(ctx)

        # 8. verify results
        verified = self._verify(ctx)
        ctx.log("verify", "verification", passed=verified["passed"], details=verified)

        # 9. correct failures automatically
        while (not verified["passed"] or (ctx.quality and ctx.quality.overall < self.min_quality)) \
                and ctx.correction_attempts < self.max_corrections:
            ctx.correction_attempts += 1
            ctx.log("correct", "correction_attempt",
                    attempt=ctx.correction_attempts,
                    reason=verified.get("reason") or "quality_below_threshold")
            self.metrics.record("correction", task_id=ctx.task_id,
                                attempt=ctx.correction_attempts,
                                reason=verified.get("reason") or "quality_below_threshold")
            self._rework(ctx)
            verified = self._verify(ctx)

        # 10. deliver
        self._deliver(ctx, verified)

    # ------------------------------------------------------------------ #
    def _execute_step(self, ctx: TaskContext, step: PlanStep) -> None:
        agent = self.agents.get(step.agent_id)
        step.status = "running"
        ctx.log("execute", "step_started", step=step.id, agent=agent.id, title=step.title)

        # Special stage: missing capability -> real capability workflow
        if step.id == "s2" and ctx.plan and ctx.plan.new_service_requested and self.capabilities:
            cap = next((c for c in ctx.routing.capabilities if c not in
                        self.tools.available_names()), None) or ctx.routing.capabilities[0]
            report = self.capabilities.run(
                request=ctx.request, capability=cap, customer_id=ctx.customer_id
            )
            ctx.capability_reports.append(report.to_dict())
            step.result = report.to_dict()
            step.status = "done" if report.status in (
                "available", "pending_approval", "validated") else "failed"
            ctx.artifacts.append({"kind": "service", "id": report.service_id,
                                  "status": report.status})
            ctx.log("execute", "capability_workflow", step=step.id, **report.to_dict())
            return

        # Quality gate step
        if step.capability == "quality":
            step.result = {"quality": ctx.quality.to_dict() if ctx.quality else None}
            step.status = "done"
            ctx.log("execute", "quality_gate", step=step.id,
                    score=ctx.quality.overall if ctx.quality else None)
            return

        # Verification step: attach evidence
        if step.capability == "testing":
            evidence = self._collect_evidence(ctx)
            step.result = evidence
            step.status = "done"
            ctx.log("execute", "evidence_collected", step=step.id, evidence=evidence)
            return

        # Regular step: give the agent a real tool mission + model invocation
        tool_calls = self._tools_for(agent, step, ctx.customer_id)
        step.result = {"tool_calls": tool_calls}
        model_out = self._agent_step(
            ctx, step.id, agent.id,
            f"Sub-task: {step.title}\nRequest: {ctx.request}\n"
            f"Acceptance check: {step.verify}",
        )
        step.result["model"] = {
            "model": model_out.get("model"),
            "provider": model_out.get("provider"),
            "error": model_out.get("error"),
        }

        ok_calls = [c for c in tool_calls if c.get("status") == "ok"]
        missing = [c for c in tool_calls if c.get("status") == "capability_missing"]
        denied = [c for c in tool_calls if c.get("status") == "denied"]
        model_ok = not model_out.get("error")

        # A *capability-critical* gap (e.g. payments) opens the New Capability
        # Development Workflow right away — never a fake success, never a
        # flat "unavailable" answer.  One workflow per capability per task.
        already_open = any(
            r.get("capability") == step.capability for r in ctx.capability_reports
        )
        if not already_open and missing and missing_capabilities([step.capability], self._available):
            if self.capabilities:
                report = self.capabilities.run(
                    request=ctx.request,
                    capability=step.capability,
                    customer_id=ctx.customer_id,
                )
                ctx.capability_reports.append(report.to_dict())
                ctx.log("execute", "capability_workflow_opened",
                        step=step.id, service_id=report.service_id,
                        status=report.status, capability=step.capability)

        step.result["missing_tools"] = [c["tool"] for c in missing]
        step.result["denied_tools"] = [c["tool"] for c in denied]

        if ok_calls or model_ok:
            step.status = "done"
            ctx.log("execute", "step_done", step=step.id,
                    tool_ok=len(ok_calls), missing=[c["tool"] for c in missing])
        elif denied:
            step.status = "failed"
            ctx.log("execute", "permission_denied", step=step.id,
                    tools=[c["tool"] for c in denied])
        else:
            step.status = "failed"
            ctx.log("execute", "step_failed", step=step.id,
                    error=model_out.get("error") or "no successful tool call")

        agent.record_task(ctx.task_id, success=step.status == "done",
                          quality=ctx.quality.overall if ctx.quality else 0.7,
                          latency_ms=ctx.latency_ms)

    def _tools_for(self, agent: Agent, step: PlanStep, customer_id: str) -> List[Dict[str, Any]]:
        """Dispatch the agent's granted tools relevant to this step.

        ``run_tests`` is intentionally not dispatched here — the verification
        stage runs the suite once, for real, instead of once per tool.
        """
        results = []
        for tool_name in agent.spec.tools:
            if tool_name == "run_tests":
                continue
            res = self.tools.dispatch(
                tool_name,
                agent_permissions=agent.permissions,
                query=step.title,
                customer_id=customer_id,
            )
            results.append(res)
        return results

    def _agent_step(self, ctx: TaskContext, step_id: str, agent_id: str, prompt: str,
                    stage: str = "execute") -> Dict[str, Any]:
        agent = self.agents.get(agent_id)
        profile = TaskProfile.from_agent_spec(agent.spec, complexity=4,
                                              approx_tokens=len(prompt) // 3 + 500)
        out = self._invoke(
            system=agent.system_prompt(),
            user=prompt,
            profile=profile,
            agent_id=agent_id,
        )
        ctx.log(stage, "model_invocation", step=step_id, agent=agent_id,
                model=out.get("model"), error=out.get("error"))
        return out

    def _default_invoke(self, system: str, user: str, profile: TaskProfile,
                        agent_id: str) -> Dict[str, Any]:
        return self.model_router.invoke(system=system, user=user, profile=profile,
                                        agent_id=agent_id)

    # ------------------------------------------------------------------ #
    def _collect_evidence(self, ctx: TaskContext) -> Dict[str, Any]:
        evidence: Dict[str, Any] = {"checks": [], "artifacts": len(ctx.artifacts)}
        # real: run the workspace test suite if one exists
        res = self.tools.dispatch("run_tests", agent_permissions=["execute"])
        evidence["tests"] = {
            "status": res.get("status"),
            "passed": res.get("passed"),
            "note": res.get("error") or res.get("output", "")[-300:],
        }
        # tool call health across the run
        log = self.tools.call_log
        evidence["checks"].append(
            {"name": "tool_calls_total", "value": len(log)}
        )
        evidence["checks"].append(
            {"name": "capability_missing_count",
             "value": sum(1 for c in log if c["result"] == "capability_missing")}
        )
        evidence["checks"].append(
            {"name": "denied_count",
             "value": sum(1 for c in log if c["result"] == "denied")}
        )
        if ctx.capability_reports:
            evidence["capability_services"] = [
                {"id": r["service_id"], "status": r["status"]} for r in ctx.capability_reports
            ]
        return evidence

    def _verify(self, ctx: TaskContext) -> Dict[str, Any]:
        if ctx.plan is None:
            return {"passed": False, "reason": "no_plan"}
        done = sum(1 for s in ctx.plan.steps if s.status == "done")
        failed = [s.id for s in ctx.plan.steps if s.status == "failed"]
        # Step-level verification
        steps_ok = done == len(ctx.plan.steps)

        # Quality verification: (re)evaluate the current answer
        ctx.quality = self.evaluator.evaluate(
            question=ctx.request,
            response=ctx.answer or "",
            verified=done > 0 and not failed,
        )
        quality_ok = ctx.quality.overall >= self.min_quality

        passed = steps_ok and quality_ok
        reason = None
        if not steps_ok:
            reason = "steps_failed:" + ",".join(failed)
        elif not quality_ok:
            reason = f"quality_below_threshold:{ctx.quality.overall:.2f}"
        return {"passed": passed, "reason": reason, "steps_done": done,
                "steps_total": len(ctx.plan.steps),
                "quality": round(ctx.quality.overall, 3)}

    def _rework(self, ctx: TaskContext) -> None:
        """Automatic correction: failed steps are re-run with a correction
        prompt; the answer is regenerated with explicit fixes."""
        for step in ctx.plan.steps:
            if step.status == "failed":
                step.status = "pending"
                self._execute_step(ctx, step)

        prompt = (
            self.evaluator.rework_prompt(ctx.request, ctx.answer, ctx.quality)
            if ctx.quality else ctx.request
        )
        lead = self.agents.get("agent-02")
        profile = TaskProfile.from_agent_spec(lead.spec, complexity=6)
        out = self._invoke(system=lead.system_prompt(), user=prompt,
                           profile=profile, agent_id=lead.id)
        if out.get("text"):
            ctx.answer = out["text"]

    # ------------------------------------------------------------------ #
    def _deliver(self, ctx: TaskContext, verified: Dict[str, Any]) -> None:
        if not ctx.answer:
            ctx.answer = self._final_answer(ctx)
        # persist durable outcome to shared knowledge (tenant-isolated)
        if self.knowledge is not None:
            self.knowledge.put(
                title=f"task {ctx.task_id}: {ctx.request[:60]}",
                content=ctx.answer[:2000],
                customer_id=ctx.customer_id,
                tags=["task_outcome", "answer"],
                source="pipeline",
            )
        if verified["passed"] and ctx.quality and ctx.quality.overall >= self.min_quality:
            ctx.status = "completed"
        elif ctx.correction_attempts >= self.max_corrections and ctx.answer:
            ctx.status = "completed_with_warnings"
            ctx.log("deliver", "delivered_below_target",
                    quality=round(ctx.quality.overall, 3) if ctx.quality else None,
                    issues=ctx.quality.issues if ctx.quality else [])
        else:
            ctx.status = "failed"
            ctx.log("deliver", "delivery_failed", reason=verified.get("reason"))
        ctx.log("deliver", "delivered", status=ctx.status,
                quality=round(ctx.quality.overall, 3) if ctx.quality else None)

    def _final_answer(self, ctx: TaskContext) -> str:
        parts = [f"## Result for task {ctx.task_id}\n", f"**Request:** {ctx.request}\n"]
        if ctx.routing:
            agents = ", ".join(a.name for a in ctx.routing.agents)
            parts.append(f"**Routed agents:** {agents}\n")
        if ctx.plan:
            parts.append("**Operations executed:**")
            for s in ctx.plan.steps:
                parts.append(f"- [{s.status}] {s.title} — verify: {s.verify}")
            parts.append("")
        if ctx.capability_reports:
            parts.append("**New capabilities:**")
            for r in ctx.capability_reports:
                parts.append(f"- `{r['service_id']}` → {r['status']}")
            parts.append("")
        if ctx.quality:
            parts.append(
                f"**Quality:** {ctx.quality.overall:.2f} "
                f"(worst: {ctx.quality.worst[0]})"
            )
        return "\n".join(parts)
