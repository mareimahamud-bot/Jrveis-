"""Intelligent multi-model router with fallback and cost tracking.

Selection policy (in order of user-configurable weights):

1. availability (provider reachable / key present / not flagged down)
2. task profile fit — coding, reasoning, speed, context window, privacy
3. cost — cheaper models win ties
4. fallback — on provider failure the next candidate is tried automatically
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

from ..metrics.store import MetricsStore
from .providers import BaseProvider, ProviderError, builtin_providers


@dataclass
class ModelSpec:
    id: str
    provider: str
    tiers: List[str]              # which agent model_tier(s) it serves
    coding: int = 5               # 1..10
    reasoning: int = 5            # 1..10
    speed: int = 5                # 1..10 (higher = faster)
    context_window: int = 32_000
    cost_per_1k: float = 0.0
    privacy: str = "cloud"        # cloud | local
    down: bool = False            # runtime failure flag

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "provider": self.provider,
            "tiers": self.tiers,
            "coding": self.coding,
            "reasoning": self.reasoning,
            "speed": self.speed,
            "context_window": self.context_window,
            "cost_per_1k": self.cost_per_1k,
            "privacy": self.privacy,
            "down": self.down,
        }


@dataclass
class TaskProfile:
    """What a piece of work needs from a model."""

    tier: str = "standard"        # matches AgentSpec.model_tier
    complexity: int = 3           # 1..10
    needs_coding: bool = False
    needs_reasoning: bool = False
    speed_matters: bool = False
    privacy_restricted: bool = False  # must stay local
    approx_tokens: int = 4_000

    @classmethod
    def from_agent_spec(cls, spec, complexity: int = 3, approx_tokens: int = 4_000) -> "TaskProfile":
        tier = getattr(spec, "model_tier", "standard")
        return cls(
            tier=tier,
            complexity=complexity,
            needs_coding=tier == "coding",
            needs_reasoning=tier == "reasoning",
            speed_matters=tier == "fast",
            approx_tokens=approx_tokens,
        )


DEFAULT_MODELS: List[ModelSpec] = [
    ModelSpec("mock-reasoning", "mock", ["reasoning", "standard"], coding=7, reasoning=9, speed=4,
              context_window=128_000, cost_per_1k=0.0, privacy="local"),
    ModelSpec("mock-coding", "mock", ["coding", "standard"], coding=9, reasoning=6, speed=5,
              context_window=64_000, cost_per_1k=0.0, privacy="local"),
    ModelSpec("mock-fast", "mock", ["fast", "standard"], coding=5, reasoning=4, speed=10,
              context_window=32_000, cost_per_1k=0.0, privacy="local"),
    ModelSpec("gpt-4o-mini", "openai", ["fast", "standard", "coding"], coding=7, reasoning=7, speed=8,
              context_window=128_000, cost_per_1k=0.00015, privacy="cloud"),
    ModelSpec("gpt-4o", "openai", ["standard", "coding", "reasoning"], coding=9, reasoning=9, speed=6,
              context_window=128_000, cost_per_1k=0.005, privacy="cloud"),
    ModelSpec("claude-sonnet-4-5", "anthropic", ["standard", "coding", "reasoning"], coding=9, reasoning=9,
              speed=6, context_window=200_000, cost_per_1k=0.003, privacy="cloud"),
]


class ModelRouter:
    def __init__(
        self,
        providers: Optional[List[BaseProvider]] = None,
        models: Optional[List[ModelSpec]] = None,
        metrics: Optional[MetricsStore] = None,
        allow_remote: bool = False,
    ) -> None:
        self.providers: Dict[str, BaseProvider] = {p.name: p for p in (providers or builtin_providers())}
        self.models = list(DEFAULT_MODELS if models is None else models)
        self.metrics = metrics or MetricsStore()
        self.allow_remote = allow_remote
        self.history: List[Dict[str, Any]] = []

    # -- selection --------------------------------------------------------
    def candidates(self, profile: TaskProfile) -> List[ModelSpec]:
        pool = []
        for m in self.models:
            if m.down:
                continue
            if profile.privacy_restricted and m.privacy != "local":
                continue
            provider = self.providers.get(m.provider)
            if provider is None or not provider.available():
                continue
            if m.provider != "mock" and not self.allow_remote:
                continue
            if profile.tier not in m.tiers:
                continue
            pool.append(m)

        # tier implies the need it was designed for
        needs_coding = profile.needs_coding or profile.tier == "coding"
        needs_reasoning = profile.needs_reasoning or profile.tier == "reasoning"
        speed_matters = profile.speed_matters or profile.tier == "fast"

        def score(m: ModelSpec) -> tuple:
            s = 0
            if needs_coding:
                s += m.coding * 3
            if needs_reasoning:
                s += m.reasoning * 3
            if speed_matters:
                s += m.speed * 2
            if profile.complexity > 6:
                s += m.reasoning * 2
            if m.context_window < profile.approx_tokens:
                s -= 100
            return (-s, m.cost_per_1k)

        pool.sort(key=score)
        return pool

    def select(self, profile: TaskProfile) -> Optional[ModelSpec]:
        cands = self.candidates(profile)
        return cands[0] if cands else None

    # -- execution with automatic fallback --------------------------------
    def invoke(
        self,
        system: str,
        user: str,
        profile: Optional[TaskProfile] = None,
        agent_id: Optional[str] = None,
        on_result: Optional[Callable[[Dict[str, Any]], None]] = None,
    ) -> Dict[str, Any]:
        profile = profile or TaskProfile()
        tried: List[str] = []
        last_error: Optional[str] = None
        for model in self.candidates(profile):
            provider = self.providers.get(model.provider)
            if provider is None:
                continue
            tried.append(model.id)
            try:
                out = provider.chat(system=system, user=user, model=model.id)
            except ProviderError as exc:
                model.down = True  # mark & fall through to the next candidate
                last_error = str(exc)
                self.history.append({"model": model.id, "status": "failed", "error": last_error})
                continue
            tokens = int(out.get("input_tokens", 0)) + int(out.get("output_tokens", 0))
            cost = round(tokens / 1000.0 * model.cost_per_1k, 6)
            out["cost_usd"] = cost
            out["agent_id"] = agent_id
            out["tried"] = tried
            self.metrics.record_model_usage(model.id, tokens, cost)
            self.history.append({"model": model.id, "status": "ok", "tokens": tokens, "cost_usd": cost})
            if on_result:
                on_result(out)
            return out
        return {
            "model": None,
            "provider": None,
            "text": "",
            "error": last_error or "no available model for profile",
            "tried": tried,
            "input_tokens": 0,
            "output_tokens": 0,
            "cost_usd": 0.0,
            "agent_id": agent_id,
        }

    def usage_report(self) -> Dict[str, Any]:
        return self.metrics.summary()["model_usage"]
