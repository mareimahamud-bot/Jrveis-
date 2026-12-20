"""Section 8: multi-model intelligence — selection, privacy, fallback, cost."""

import pytest

from gerviz.metrics.store import MetricsStore
from gerviz.models.providers import BaseProvider, MockProvider, ProviderError
from gerviz.models.router import ModelRouter, ModelSpec, TaskProfile


class FlakyProvider(BaseProvider):
    name = "flaky"

    def available(self) -> bool:
        return True

    def chat(self, system, user, model="x", **kw):
        raise ProviderError("provider exploded")


class GoodProvider(BaseProvider):
    name = "good"

    def available(self) -> bool:
        return True

    def chat(self, system, user, model="x", **kw):
        return {"model": model, "provider": self.name, "text": "ok",
                "input_tokens": 100, "output_tokens": 50, "cost_usd": 0.0}


def _models():
    return [
        ModelSpec("flaky-big", "flaky", ["reasoning", "standard"],
                  reasoning=10, coding=10, cost_per_1k=0.01),
        ModelSpec("good-fast", "good", ["fast", "standard", "reasoning"],
                  speed=10, reasoning=5, cost_per_1k=0.001),
        ModelSpec("good-local", "good", ["standard"],
                  privacy="local", speed=6, cost_per_1k=0.0),
    ]


def test_selects_by_capability_fit():
    router = ModelRouter(providers=[MockProvider()], models=_models()[:0] or None,
                         allow_remote=False)
    # with only mock providers available, mock models are selected per tier
    coding = router.select(TaskProfile(tier="coding", needs_coding=True))
    assert coding is not None and coding.provider == "mock"
    fast = router.select(TaskProfile(tier="fast", speed_matters=True))
    assert fast is not None


def test_privacy_restriction_forces_local_model():
    router = ModelRouter(providers=[MockProvider(), GoodProvider()],
                         models=_models(), allow_remote=True)
    m = router.select(TaskProfile(tier="standard", privacy_restricted=True))
    assert m is not None
    assert m.privacy == "local"


def test_falls_back_when_provider_fails():
    metrics = MetricsStore()
    router = ModelRouter(providers=[FlakyProvider(), GoodProvider()],
                         models=_models(), metrics=metrics, allow_remote=True)
    out = router.invoke(system="s", user="u",
                        profile=TaskProfile(tier="reasoning"))
    assert out["provider"] == "good"           # second candidate served the call
    assert "flaky-big" in out["tried"]         # first was attempted
    assert router.models[0].down is True       # marked unavailable for later


def test_cost_and_usage_tracked():
    metrics = MetricsStore()
    router = ModelRouter(providers=[GoodProvider()],
                         models=[ModelSpec("good-fast", "good", ["standard"],
                                           cost_per_1k=0.01)],
                         metrics=metrics, allow_remote=True)
    router.invoke(system="s", user="u", profile=TaskProfile(tier="standard"))
    usage = metrics.summary()["model_usage"]
    assert usage["good-fast"]["calls"] == 1
    assert usage["good-fast"]["tokens"] == 150
    assert usage["good-fast"]["cost_usd"] == pytest.approx(150 / 1000 * 0.01)


def test_no_available_model_returns_error_shape():
    router = ModelRouter(providers=[MockProvider()], models=[], allow_remote=False)
    out = router.invoke(system="s", user="u", profile=TaskProfile())
    assert out["model"] is None
    assert out["error"]


def test_default_engine_models_never_use_remote_without_flag():
    router = ModelRouter(providers=[MockProvider()], allow_remote=False)
    m = router.select(TaskProfile(tier="coding"))
    assert m.provider == "mock"
