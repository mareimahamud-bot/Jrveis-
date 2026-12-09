"""Tests for python-ai. No network, no keys: the Ollama server is not
running on this VM, so chat/embeddings must fail honestly with 503
not_configured, and health/capabilities must report that state."""
import os

import pytest
from fastapi.testclient import TestClient

from jarvis_ai_main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def _no_providers(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.setenv("MODEL_PROVIDER", "ollama")
    monkeypatch.setenv("MODEL_NAME", "llama3.1")
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://127.0.0.1:9")  # discard port, nothing listens


def test_health_ok_and_reports_provider():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["service"] == "python-ai"
    assert body["provider"] == "ollama"
    assert body["configured"] is False  # nothing listening on port 1


def test_capabilities_reports_ollama_unreachable():
    r = client.get("/v1/capabilities")
    assert r.status_code == 200
    body = r.json()
    assert "chat_inference" in body["capabilities"]
    assert "embeddings" in body["capabilities"]
    assert body["providers"]["ollama"]["configured"] is False
    assert body["providers"]["openai"]["configured"] is False
    assert body["configured"] is False


def test_chat_ollama_unreachable_is_honest_503():
    r = client.post(
        "/v1/inference/chat",
        json={"messages": [{"role": "user", "content": "hello"}]},
    )
    assert r.status_code == 503
    body = r.json()["detail"]
    assert body["status"] == "not_configured"
    assert "OLLAMA_BASE_URL" in body["required_env"]


def test_chat_openai_without_key_is_honest_503(monkeypatch):
    monkeypatch.setenv("MODEL_PROVIDER", "openai")
    r = client.post(
        "/v1/inference/chat",
        json={"messages": [{"role": "user", "content": "hello"}]},
    )
    assert r.status_code == 503
    body = r.json()["detail"]
    assert body["status"] == "not_configured"
    assert "OPENAI_API_KEY" in body["required_env"]


def test_embeddings_openai_without_key_is_honest_503(monkeypatch):
    monkeypatch.setenv("MODEL_PROVIDER", "openai")
    r = client.post("/v1/inference/embeddings", json={"input": "hello"})
    assert r.status_code == 503
    assert r.json()["detail"]["status"] == "not_configured"


def test_chat_empty_messages_rejected():
    r = client.post("/v1/inference/chat", json={"messages": []})
    assert r.status_code == 400


def test_chat_unknown_provider_is_honest_503(monkeypatch):
    monkeypatch.setenv("MODEL_PROVIDER", "bogus")
    r = client.post(
        "/v1/inference/chat",
        json={"messages": [{"role": "user", "content": "hi"}]},
    )
    assert r.status_code == 503
    assert r.json()["detail"]["status"] == "not_configured"


def test_chat_with_mocked_ollama_returns_real_response(monkeypatch):
    """Mock the Ollama HTTP call: the service must surface the provider's
    real content/model/usage, not invent anything."""
    import httpx

    def fake_post(url, json=None, timeout=None, **kwargs):
        assert url.endswith("/api/chat")
        assert json["model"] == "llama3.1"
        return httpx.Response(
            200,
            json={
                "model": "llama3.1",
                "message": {"role": "assistant", "content": "Hello back."},
                "prompt_eval_count": 5,
                "eval_count": 3,
            },
        )

    monkeypatch.setattr(httpx, "post", fake_post)
    r = client.post(
        "/v1/inference/chat",
        json={"messages": [{"role": "user", "content": "hello"}]},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["provider"] == "ollama"
    assert body["content"] == "Hello back."
    assert body["usage"] == {"prompt_tokens": 5, "completion_tokens": 3}
