"""Self-improving answer-quality engine.

Evaluates every complex answer on the nine dimensions defined by the
Response Quality Agent (agent-28):

    accuracy, relevance, completeness, logical_consistency,
    technical_correctness, clarity, language_quality,
    instruction_compliance, hallucination_risk (inverted: higher = safer)

The default scorer is deterministic and offline (rule-based, evidence-aware).
An optional LLM judge can be plugged in through ``llm_judge=`` for richer
scoring when a model is available; both are validated by the same tests.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional, Tuple

DIMENSIONS: List[str] = [
    "accuracy",
    "relevance",
    "completeness",
    "logical_consistency",
    "technical_correctness",
    "clarity",
    "language_quality",
    "instruction_compliance",
    "hallucination_risk",
]

_WEIGHTS = {
    "accuracy": 1.4,
    "relevance": 1.2,
    "completeness": 1.0,
    "logical_consistency": 1.0,
    "technical_correctness": 1.3,
    "clarity": 0.8,
    "language_quality": 0.7,
    "instruction_compliance": 1.2,
    "hallucination_risk": 1.4,  # already expressed as safety score
}

_TOKEN = re.compile(r"[a-z0-9_]+")
_STOP = {
    "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with",
    "is", "are", "be", "it", "this", "that", "as", "at", "by", "from",
    "you", "your", "we", "our", "me", "my", "i",
}


def _tok(text: str) -> List[str]:
    return [w for w in _TOKEN.findall(text.lower()) if w not in _STOP]


def _clip(x: float) -> float:
    return max(0.0, min(1.0, x))


@dataclass
class QualityReport:
    dimensions: Dict[str, float]
    overall: float
    issues: List[str] = field(default_factory=list)
    suggestions: List[str] = field(default_factory=list)
    method: str = "rule_based"

    @property
    def passed(self) -> bool:
        return self.overall >= 0.65

    @property
    def worst(self) -> Tuple[str, float]:
        return min(self.dimensions.items(), key=lambda kv: kv[1])

    def to_dict(self) -> Dict[str, Any]:
        return {
            "dimensions": {k: round(v, 3) for k, v in self.dimensions.items()},
            "overall": round(self.overall, 3),
            "passed": self.passed,
            "worst_dimension": self.worst[0],
            "issues": self.issues,
            "suggestions": self.suggestions,
            "method": self.method,
        }


class ResponseQualityEvaluator:
    def __init__(self, llm_judge: Optional[Callable[[str, str], Dict[str, float]]] = None) -> None:
        self.llm_judge = llm_judge

    # ------------------------------------------------------------------ #
    def evaluate(
        self,
        question: str,
        response: str,
        evidence: Optional[List[str]] = None,
        instructions: Optional[str] = None,
        verified: bool = False,
    ) -> QualityReport:
        evidence = evidence or []
        issues: List[str] = []
        suggestions: List[str] = []
        d: Dict[str, float] = {}

        q_tokens = set(_tok(question))
        r_tokens = set(_tok(response))

        # -- relevance ------------------------------------------------------
        if q_tokens:
            overlap = len(q_tokens & r_tokens) / len(q_tokens)
        else:
            overlap = 0.8
        d["relevance"] = _clip(0.25 + 0.9 * overlap)
        if overlap < 0.35:
            issues.append("answer barely addresses the question's key terms")
            suggestions.append("restate and directly address each part of the request")

        # -- completeness ---------------------------------------------------
        has_structure = bool(re.search(r"^\s*(\d+[.)]|[-*]\s|#{1,3}\s)", response, re.M))
        length_score = _clip(len(response) / 600.0)
        parts = _clip(len([p for p in re.split(r"[.!?]\s", question) if p.strip()]) / 3.0)
        d["completeness"] = _clip(0.35 + 0.3 * length_score + 0.2 * (1 if has_structure else 0) + 0.25 * parts)
        if d["completeness"] < 0.55:
            issues.append("response looks thin relative to the request")
            suggestions.append("cover every requested item explicitly, with evidence")

        # -- logical consistency --------------------------------------------
        sentences = [s for s in re.split(r"[.!?]+", response) if s.strip()]
        dupes = len(sentences) - len({s.strip().lower() for s in sentences})
        dup_ratio = dupes / max(1, len(sentences))
        markers = len(re.findall(r"\b(however|therefore|because|which means|in contrast|so that)\b",
                                 response, re.I))
        d["logical_consistency"] = _clip(0.9 - 1.5 * dup_ratio + 0.05 * markers)
        if dup_ratio > 0.2:
            issues.append("repetitive sentences suggest incoherent reasoning")
            suggestions.append("remove duplicated statements and keep one clear line of argument")

        # -- technical correctness (static heuristics) -----------------------
        fences = response.count("```")
        score = 0.8
        if fences % 2 != 0:
            score -= 0.35
            issues.append("unbalanced code fence — likely truncated/broken code")
        if re.search(r"\b(lorem ipsum|FIXME: never|placeholder only)\b", response, re.I):
            score -= 0.3
            issues.append("placeholder content detected")
        if re.search(r"\b(always works|guaranteed 100%|cannot fail)\b", response, re.I):
            score -= 0.15
            issues.append("over-absolute claim without evidence")
        if has_structure:
            score += 0.1
        d["technical_correctness"] = _clip(score)
        if d["technical_correctness"] < 0.6:
            suggestions.append("verify code by running tests before delivering")

        # -- accuracy (evidence-driven) --------------------------------------
        cites = len(re.findall(r"(source:|according to|\[\d+\]|https?://|\bfile\b.*\bline\b|\btest(s|ed)?\b)",
                               response, re.I))
        acc = 0.55 + 0.12 * min(cites, 3)
        if verified:
            acc += 0.3
        if evidence:
            acc += 0.1
        d["accuracy"] = _clip(acc)
        if not verified and cites == 0:
            issues.append("no verification evidence attached to the answer")
            suggestions.append("attach test results, file references or sources")

        # -- hallucination risk (scored as SAFETY: high = safe) --------------
        hedges = len(re.findall(r"\b(may|might|uncertain|unverified|estimate|approximate|"
                                r"not verified|pending verification|assumption)\b", response, re.I))
        nums = len(re.findall(r"\b\d+(\.\d+)?%?\b", response))
        supported_nums = cites + (2 if verified else 0)
        unsupported_nums = max(0, nums - supported_nums)
        safety = 0.85 + 0.04 * min(hedges, 4) - 0.15 * unsupported_nums
        if verified:
            safety += 0.1
        d["hallucination_risk"] = _clip(safety)
        if d["hallucination_risk"] < 0.6:
            issues.append("high hallucination risk: numbers/claims without support")
            suggestions.append("mark uncertain claims explicitly or verify them before delivery")

        # -- clarity ---------------------------------------------------------
        word_lens = [len(w) for w in response.split()] or [1]
        avg = sum(word_lens) / len(word_lens)
        long_ratio = sum(1 for L in word_lens if L > 14) / len(word_lens)
        has_headings = bool(re.search(r"^#{1,3}\s|\*\*[A-Z]", response, re.M))
        d["clarity"] = _clip(0.9 - abs(avg - 6.5) * 0.04 - 0.5 * long_ratio + (0.1 if has_headings else 0))
        if d["clarity"] < 0.55:
            suggestions.append("shorten sentences and use headings/bullets")

        # -- language quality -------------------------------------------------
        tokens_all = _tok(response)
        tset = set(tokens_all)
        repetition = 1 - (len(tset) / max(1, len(tokens_all)))
        fillers = len(re.findall(r"\b(basically|actually|very|really|kind of|stuff|things)\b",
                                 response, re.I))
        d["language_quality"] = _clip(0.95 - 0.6 * repetition - 0.03 * fillers)
        if d["language_quality"] < 0.55:
            suggestions.append("reduce filler words and repeated vocabulary")

        # -- instruction compliance -------------------------------------------
        comp = 0.6
        if instructions:
            i_tokens = set(_tok(instructions))
            comp = _clip(0.35 + 0.8 * (len(i_tokens & r_tokens) / max(1, len(i_tokens))))
            for needle in re.findall(r'"([^"]{3,60})"', instructions):
                if needle.lower() in response.lower():
                    comp = _clip(comp + 0.08)
        else:
            # infer simple instructions from the question itself
            if re.search(r"\b(list|give me|show|provide)\b", question, re.I) and has_structure:
                comp += 0.25
            if re.search(r"\b(zip|file|code)\b", question, re.I) and re.search(
                r"\b(file|zip|path|module|class)\b", response, re.I
            ):
                comp += 0.15
        d["instruction_compliance"] = _clip(comp)
        if d["instruction_compliance"] < 0.55:
            issues.append("explicit instructions in the request were not fully honoured")
            suggestions.append("re-read the request and satisfy each explicit instruction")

        # -- optional LLM judge ----------------------------------------------
        method = "rule_based"
        if self.llm_judge is not None:
            try:
                judged = self.llm_judge(question, response)
                for k, v in judged.items():
                    if k in d:
                        d[k] = _clip(0.5 * d[k] + 0.5 * float(v))
                method = "hybrid_llm"
            except Exception:
                method = "rule_based_fallback"

        overall = sum(d[k] * _WEIGHTS[k] for k in DIMENSIONS) / sum(_WEIGHTS.values())
        # relevance gate: an answer that does not address the question cannot
        # pass no matter how well-written it is
        if d["relevance"] < 0.3:
            overall = min(overall, 0.45)
        return QualityReport(
            dimensions=d,
            overall=overall,
            issues=issues,
            suggestions=suggestions,
            method=method,
        )

    # ------------------------------------------------------------------ #
    def rework_prompt(self, question: str, response: str, report: QualityReport) -> str:
        """Build the correction prompt used by the executor's repair loop."""
        fixes = "\n".join(f"- {s}" for s in report.suggestions) or "- improve overall accuracy"
        return (
            f"Your previous answer scored {report.overall:.2f} "
            f"(worst dimension: {report.worst[0]} = {report.worst[1]:.2f}).\n"
            f"Issues found:\n"
            + "\n".join(f"- {i}" for i in report.issues)
            + f"\nRequired corrections:\n{fixes}\n\n"
            f"Original request:\n{question}\n\nPrevious answer:\n{response}\n\n"
            "Produce a corrected answer that fixes every issue above."
        )
