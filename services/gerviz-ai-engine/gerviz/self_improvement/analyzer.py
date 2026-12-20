"""Failure & performance analysis feeding the improvement loop."""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from ..agents.registry import AgentRegistry
from ..metrics.store import MetricsStore


@dataclass
class Proposal:
    id: str
    kind: str            # prompt | workflow | tool | routing | agent
    target: str          # agent id / component
    rationale: str
    expected_effect: str
    evidence: List[str] = field(default_factory=list)
    status: str = "proposed"  # proposed | testing | validated | approved | deployed | rejected
    score_before: Optional[float] = None
    score_after: Optional[float] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "kind": self.kind,
            "target": self.target,
            "rationale": self.rationale,
            "expected_effect": self.expected_effect,
            "evidence": self.evidence,
            "status": self.status,
            "score_before": self.score_before,
            "score_after": self.score_after,
        }


_ERROR_SIGNATURES = [
    (r"permission denied|denied", "permission_denied"),
    (r"capability_missing|missing capability", "missing_capability"),
    (r"timeout", "timeout"),
    (r"quality.*(below|<)", "quality_below_threshold"),
    (r"test(s)? (failed|failing)", "tests_failed"),
    (r"provider|model.*(down|unavailable)|no available model", "model_unavailable"),
    (r"unknown tool", "unknown_tool"),
    (r"not found|missing file", "missing_file"),
]


def error_signature(text: str) -> str:
    low = (text or "").lower()
    for pattern, sig in _ERROR_SIGNATURES:
        if re.search(pattern, low):
            return sig
    return "unclassified"


class FailureAnalyzer:
    def __init__(self, metrics: MetricsStore, agents: AgentRegistry) -> None:
        self.metrics = metrics
        self.agents = agents

    def failure_signatures(self) -> Counter:
        sigs: Counter = Counter()
        for e in self.metrics.events:
            if e.get("kind") == "task" and e.get("status") == "failed":
                sigs[error_signature(str(e.get("error", "")))] += 1
            if e.get("kind") == "correction":
                sigs[error_signature(str(e.get("reason", "")))] += 1
        return sigs

    def agent_performance(self) -> List[Dict[str, Any]]:
        rows = []
        for a in self.agents.all():
            hist = a.task_history
            if not hist:
                continue
            rows.append(
                {
                    "id": a.id,
                    "name": a.name,
                    "tasks": len(hist),
                    "success_rate": round(a.success_rate, 3),
                    "avg_quality": round(
                        sum(t["quality"] for t in hist) / len(hist), 3
                    ),
                    "avg_latency_ms": round(
                        sum(t["latency_ms"] for t in hist) / len(hist), 1
                    ),
                }
            )
        rows.sort(key=lambda r: r["success_rate"])
        return rows

    def identify_gaps(self) -> List[Dict[str, Any]]:
        """Recurring mistakes, weak agents and missing capabilities."""
        gaps: List[Dict[str, Any]] = []
        for sig, count in self.failure_signatures().most_common():
            if count >= 1:
                gaps.append({"type": "recurring_error", "signature": sig, "count": count})
        for row in self.agent_performance():
            if row["success_rate"] < 0.8 and row["tasks"] >= 2:
                gaps.append({"type": "weak_agent", **row})
        weak_q = [s for s in self.metrics.quality_scores() if s < 0.65]
        if weak_q:
            gaps.append(
                {"type": "quality_regression", "count": len(weak_q),
                 "avg": round(sum(weak_q) / len(weak_q), 3)}
            )
        return gaps

    def propose(self, counter: int = 1) -> List[Proposal]:
        """Turn gaps into concrete, measurable improvement proposals."""
        proposals: List[Proposal] = []
        for gap in self.identify_gaps():
            pid = f"prop-{counter:03d}"
            counter += 1
            if gap["type"] == "recurring_error":
                sig = gap["signature"]
                if sig == "missing_capability":
                    proposals.append(Proposal(
                        id=pid, kind="tool", target="tool_registry",
                        rationale=f"×{gap['count']} tasks blocked by missing capability",
                        expected_effect="wire the missing tool or open the capability workflow earlier",
                        evidence=[f"signature={sig}"],
                    ))
                elif sig == "quality_below_threshold":
                    proposals.append(Proposal(
                        id=pid, kind="workflow", target="agent-28",
                        rationale=f"×{gap['count']} answers required rework",
                        expected_effect="tighten quality gate & add dimension-specific hints to prompts",
                        evidence=[f"signature={sig}"],
                    ))
                else:
                    proposals.append(Proposal(
                        id=pid, kind="prompt", target="agent-02",
                        rationale=f"recurring failure pattern: {sig} (×{gap['count']})",
                        expected_effect="add explicit handling rule for this failure to the orchestrator prompt",
                        evidence=[f"signature={sig}"],
                    ))
            elif gap["type"] == "weak_agent":
                proposals.append(Proposal(
                    id=pid, kind="prompt", target=gap["id"],
                    rationale=(f"success rate {gap['success_rate']} over {gap['tasks']} tasks "
                               f"(avg quality {gap['avg_quality']})"),
                    expected_effect="specialize prompt with verified step-by-step checklist",
                    evidence=[f"agent={gap['id']}"],
                ))
            elif gap["type"] == "quality_regression":
                proposals.append(Proposal(
                    id=pid, kind="routing", target="model_router",
                    rationale=f"{gap['count']} answers below threshold (avg {gap['avg']})",
                    expected_effect="route hard tasks to higher-capability models / more reasoning steps",
                    evidence=["quality_regression"],
                ))
        return proposals
