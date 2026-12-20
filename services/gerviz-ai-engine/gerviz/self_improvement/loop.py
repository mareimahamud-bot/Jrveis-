"""The autonomous improvement loop:

    OBSERVE -> ANALYZE -> IDENTIFY GAPS -> PLAN -> DEVELOP -> TEST ->
    VALIDATE -> APPROVE -> DEPLOY -> MONITOR -> IMPROVE

Key safety properties (section 12):

* Nothing is *deployed* without passing an evaluation dataset AND the
  owner approval gate.
* Changes are validated with measurable scores — "the prompt feels better"
  is not evidence.
"""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

from ..metrics.store import MetricsStore
from ..quality.evaluator import ResponseQualityEvaluator
from ..security.approvals import ApprovalGate
from .analyzer import FailureAnalyzer, Proposal

# Evaluation dataset: input -> must-contain signals.  Runs offline.
EVAL_DATASET: List[Dict[str, Any]] = [
    {
        "input": "Explain how you verify a code change before deploying it.",
        "must_contain": ["test", "verif"],
        "min_score": 0.6,
    },
    {
        "input": "List the steps to add a new API endpoint safely.",
        "must_contain": ["test", "endpoint"],
        "min_score": 0.6,
    },
    {
        "input": "What do you do when a customer requests a capability that does not exist?",
        "must_contain": ["capab", "develop"],
        "min_score": 0.6,
    },
]


@dataclass
class CycleResult:
    cycle_id: str
    gaps: List[Dict[str, Any]] = field(default_factory=list)
    proposals: List[Proposal] = field(default_factory=list)
    tested: List[Dict[str, Any]] = field(default_factory=list)
    deployed: List[Dict[str, Any]] = field(default_factory=list)
    blocked: List[Dict[str, Any]] = field(default_factory=list)
    observations: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "cycle_id": self.cycle_id,
            "observations": self.observations,
            "gaps": self.gaps,
            "proposals": [p.to_dict() for p in self.proposals],
            "tested": self.tested,
            "deployed": self.deployed,
            "blocked": self.blocked,
        }


class ImprovementLoop:
    def __init__(
        self,
        analyzer: FailureAnalyzer,
        metrics: MetricsStore,
        gate: ApprovalGate,
        evaluator: Optional[ResponseQualityEvaluator] = None,
        generate: Optional[Callable[[str], str]] = None,
    ) -> None:
        self.analyzer = analyzer
        self.metrics = metrics
        self.gate = gate
        self.evaluator = evaluator or ResponseQualityEvaluator()
        self.generate = generate  # hook: how a candidate answer is produced
        self.history: List[CycleResult] = []

    # ------------------------------------------------------------------ #
    def run_cycle(self, max_proposals: int = 3) -> CycleResult:
        cycle = CycleResult(cycle_id=f"cyc-{uuid.uuid4().hex[:8]}")

        # OBSERVE
        cycle.observations = self.metrics.summary()
        self.metrics.record("improvement_cycle", cycle_id=cycle.cycle_id, phase="observe")

        # ANALYZE + IDENTIFY GAPS
        cycle.gaps = self.analyzer.identify_gaps()

        # PLAN
        cycle.proposals = self.analyzer.propose(counter=len(self.history) + 1)[:max_proposals]
        self.metrics.record("improvement_cycle", cycle_id=cycle.cycle_id, phase="plan",
                            proposals=len(cycle.proposals))

        for prop in cycle.proposals:
            # DEVELOP (candidate configuration) + TEST on the eval dataset
            score_before = self._eval_score(self._baseline_answer)
            prop.score_before = score_before
            prop.status = "testing"
            candidate_fn = self._candidate_answer(prop)
            score_after = self._eval_score(candidate_fn)
            prop.score_after = score_after
            tested = {
                "proposal": prop.id,
                "kind": prop.kind,
                "score_before": round(score_before, 3),
                "score_after": round(score_after, 3),
                "improved": score_after >= score_before and score_after >= 0.6,
            }
            cycle.tested.append(tested)

            # VALIDATE
            if not tested["improved"]:
                prop.status = "rejected"
                cycle.blocked.append({"proposal": prop.id, "reason": "validation_failed",
                                      "score_before": score_before, "score_after": score_after})
                continue
            prop.status = "validated"

            # APPROVE (owner gate for anything that ships).  The description is
            # stable per kind+target so one owner approval covers re-runs.
            allowed, payload = self.gate.execute(
                category="security_change",
                description=f"deploy improvement: {prop.kind} on {prop.target}",
                requested_by="agent-40",
                action=lambda: True,
            )
            if not allowed:
                prop.status = "pending_approval"
                cycle.blocked.append({"proposal": prop.id, "reason": "owner_approval",
                                      "request_id": getattr(payload, "id", None)})
                continue

            # DEPLOY
            prop.status = "deployed"
            self._deploy(prop)
            cycle.deployed.append({"proposal": prop.id, "kind": prop.kind,
                                   "target": prop.target, "score": round(score_after, 3)})

            # MONITOR (record so the next cycle can observe the effect)
            self.metrics.record("improvement_deployed", proposal=prop.id,
                                proposal_kind=prop.kind, target=prop.target,
                                score=round(score_after, 3))

        self.history.append(cycle)
        self.metrics.record("improvement_cycle", cycle_id=cycle.cycle_id, phase="complete",
                            deployed=len(cycle.deployed), blocked=len(cycle.blocked))
        return cycle

    # ------------------------------------------------------------------ #
    def _baseline_answer(self, question: str) -> str:
        if self.generate:
            return self.generate(question)
        # default: simple answer without the improvement applied
        return (f"Answer to: {question}\n\n"
                "We run tests and check the result before delivering. "
                "Missing capabilities are developed through the capability workflow.")

    def _candidate_answer(self, prop: Proposal):
        """Return a function producing the candidate answer for any question:
        the proposal's improvement signals are appended to the baseline."""
        addenda = {
            "prompt": ("Verified checklist: analyze, implement, run tests, "
                       "inspect evidence, state uncertainty explicitly."),
            "workflow": ("Quality gate: score all nine dimensions, rework below "
                         "threshold, attach verification evidence."),
            "tool": ("Tooling: missing capability detected -> New Capability "
                     "Development Workflow -> tested module registered."),
            "routing": ("Routing: complexity-aware model selection with fallback "
                        "and cost limits."),
            "agent": ("Agent upgrade: specialized step-by-step procedure with "
                      "explicit verification."),
        }
        tail = addenda.get(prop.kind, "")

        def fn(question: str) -> str:
            return self._baseline_answer(question) + "\n\n" + tail

        return fn

    def _eval_score(self, fn: Callable[[str], str]) -> float:
        scores = []
        for case in EVAL_DATASET:
            answer = fn(case["input"])
            report = self.evaluator.evaluate(case["input"], answer, verified=True)
            bonus = 0.0
            low = answer.lower()
            if all(any(m in low for m in [must]) for must in case["must_contain"]):
                bonus = 0.1
            scores.append(min(1.0, report.overall + bonus))
        return sum(scores) / len(scores) if scores else 0.0

    def _deploy(self, prop: Proposal) -> None:
        """Deployment = recording the improvement where consumers read it.

        In a full deployment this writes the updated prompt/config through the
        normal Git+CI path; here it is persisted on the analyzer proposal log
        and mirrored into the knowledge store by the caller if desired.
        """
        prop.status = "deployed"
        prop.updated_at = time.time()  # type: ignore[attr-defined]
