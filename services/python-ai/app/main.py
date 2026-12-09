"""JARVIS Python AI Service — real chat inference and embeddings.

Providers (selected by MODEL_PROVIDER, default "ollama"):
  * ollama — local Ollama server, no key. OLLAMA_BASE_URL (default
    http://localhost:11434). MODEL_NAME selects the model.
  * openai — any OpenAI-compatible /v1 API. Requires OPENAI_API_KEY;
    OPENAI_BASE_URL defaults to https://api.openai.com/v1.

Honesty rule: if no provider is reachable/configured, endpoints return
HTTP 503 with status "not_configured" and the exact env vars required.
Nothing is fabricated — responses are the provider's real response.
"""
import os

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Any, Optional

load_dotenv()

# httpx 0.29 crashes (InvalidURL) while parsing NO_PROXY entries that are
# bracketed IPv6 literals such as "[::1]" — it treats each entry as a URL
# pattern. This VM's NO_PROXY contains those entries, so strip them at
# import time, before any httpx.Client is created. Plain "localhost" and
# "127.0.0.1" entries are kept, so local Ollama traffic still bypasses
# the egress proxy; external hosts still use the configured proxy.
for _var in ("NO_PROXY", "no_proxy"):
    _val = os.environ.get(_var)
    if _val:
        _kept = [e for e in _val.split(",") if not e.strip().startswith("[")]
        os.environ[_var] = ",".join(_kept)

app = FastAPI(title="JARVIS Python AI Service", version="0.2.0")

OLLAMA_TIMEOUT = float(os.environ.get("OLLAMA_TIMEOUT_SECONDS", "30"))
OPENAI_TIMEOUT = float(os.environ.get("OPENAI_TIMEOUT_SECONDS", "60"))
REACHABILITY_TIMEOUT = 2.0


def _provider() -> str:
    return os.environ.get("MODEL_PROVIDER", "ollama").strip().lower()


def _model_name(explicit: Optional[str] = None) -> Optional[str]:
    return explicit or os.environ.get("MODEL_NAME") or None


def _ollama_base() -> str:
    return os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")


def _openai_base() -> str:
    return os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")


def _ollama_reachable() -> bool:
    """Cheap reachability probe: GET /api/tags with a short timeout.

    Never blocks startup (only called from /health and /v1/capabilities)
    and never raises — any failure means "not reachable".
    """
    try:
        r = httpx.get(f"{_ollama_base()}/api/tags", timeout=REACHABILITY_TIMEOUT)
        return r.status_code == 200
    except Exception:
        return False


def _openai_configured() -> bool:
    return bool(os.environ.get("OPENAI_API_KEY"))


class ChatRequest(BaseModel):
    model: Optional[str] = None
    messages: list[dict[str, Any]]
    temperature: Optional[float] = 0.2
    max_tokens: Optional[int] = None


class EmbeddingsRequest(BaseModel):
    model: Optional[str] = None
    input: str | list[str]


class _NotConfigured(HTTPException):
    def __init__(self, message: str, required_env: list[str]):
        super().__init__(
            status_code=503,
            detail={
                "status": "not_configured",
                "message": message,
                "required_env": required_env,
            },
        )


@app.get("/health")
def health():
    provider = _provider()
    configured = (
        _openai_configured()
        if provider == "openai"
        else _ollama_reachable()
        if provider == "ollama"
        else False
    )
    return {
        "status": "ok",
        "service": "python-ai",
        "provider": provider,
        "model": _model_name(),
        "configured": configured,
    }


@app.get("/v1/capabilities")
def capabilities():
    provider = _provider()
    ollama_ok = _ollama_reachable()
    openai_ok = _openai_configured()
    return {
        "capabilities": ["chat_inference", "embeddings"],
        "provider": provider,
        "model": _model_name(),
        "configured": (openai_ok if provider == "openai" else ollama_ok),
        "providers": {
            "ollama": {
                "configured": ollama_ok,
                "base_url": _ollama_base(),
                "note": "Local Ollama server; no API key needed. "
                "Start Ollama and pull a model (e.g. ollama pull llama3.1) "
                "if not reachable.",
            },
            "openai": {
                "configured": openai_ok,
                "base_url": _openai_base(),
                "required_env": ["OPENAI_API_KEY"],
            },
        },
        "required_env": ["MODEL_PROVIDER", "MODEL_NAME"]
        + (["OPENAI_API_KEY"] if provider == "openai" else []),
    }


def _chat_ollama(req: ChatRequest, model: str) -> dict:
    payload: dict[str, Any] = {
        "model": model,
        "messages": req.messages,
        "stream": False,
        "options": {"temperature": req.temperature},
    }
    if req.max_tokens is not None:
        payload["options"]["num_predict"] = req.max_tokens
    try:
        r = httpx.post(
            f"{_ollama_base()}/api/chat", json=payload, timeout=OLLAMA_TIMEOUT
        )
    except (httpx.RequestError, ValueError) as e:
        # ValueError covers httpx.InvalidURL for a malformed OLLAMA_BASE_URL.
        raise _NotConfigured(
            f"Ollama server at {_ollama_base()} is not reachable: {e}. "
            "Start Ollama (ollama serve) and set MODEL_NAME to a pulled model.",
            ["OLLAMA_BASE_URL", "MODEL_NAME"],
        )
    if r.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail={
                "status": "provider_error",
                "provider": "ollama",
                "message": f"Ollama returned HTTP {r.status_code}: {r.text[:500]}",
            },
        )
    data = r.json()
    msg = data.get("message") or {}
    return {
        "status": "ok",
        "provider": "ollama",
        "model": data.get("model", model),
        "content": msg.get("content"),
        "role": msg.get("role"),
        "usage": {
            "prompt_tokens": data.get("prompt_eval_count"),
            "completion_tokens": data.get("eval_count"),
        },
        "raw": data,
    }


def _chat_openai(req: ChatRequest, model: str) -> dict:
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise _NotConfigured(
            "OPENAI_API_KEY is not set, so the OpenAI-compatible provider "
            "cannot be used.",
            ["OPENAI_API_KEY", "MODEL_NAME"],
        )
    payload: dict[str, Any] = {
        "model": model,
        "messages": req.messages,
        "temperature": req.temperature,
    }
    if req.max_tokens is not None:
        payload["max_tokens"] = req.max_tokens
    try:
        r = httpx.post(
            f"{_openai_base()}/chat/completions",
            json=payload,
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=OPENAI_TIMEOUT,
        )
    except (httpx.RequestError, ValueError) as e:
        raise HTTPException(
            status_code=502,
            detail={
                "status": "provider_error",
                "provider": "openai",
                "message": f"Could not reach {_openai_base()}: {e}",
            },
        )
    if r.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail={
                "status": "provider_error",
                "provider": "openai",
                "message": f"Provider returned HTTP {r.status_code}: {r.text[:500]}",
            },
        )
    data = r.json()
    choice = (data.get("choices") or [{}])[0]
    msg = choice.get("message") or {}
    return {
        "status": "ok",
        "provider": "openai",
        "model": data.get("model", model),
        "content": msg.get("content"),
        "role": msg.get("role"),
        "usage": data.get("usage"),
        "raw": data,
    }


@app.post("/v1/inference/chat")
def chat(req: ChatRequest):
    if not req.messages:
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": "messages must not be empty."},
        )
    provider = _provider()
    model = _model_name(req.model)
    if not model:
        raise _NotConfigured(
            "No model selected. Set MODEL_NAME (or pass 'model' in the request).",
            ["MODEL_NAME"],
        )
    if provider == "ollama":
        return _chat_ollama(req, model)
    if provider == "openai":
        return _chat_openai(req, model)
    raise _NotConfigured(
        f"Unknown MODEL_PROVIDER '{provider}'. Use 'ollama' or 'openai'.",
        ["MODEL_PROVIDER"],
    )


def _embeddings_ollama(req: EmbeddingsRequest, model: str) -> dict:
    prompt = req.input if isinstance(req.input, str) else "\n".join(req.input)
    try:
        r = httpx.post(
            f"{_ollama_base()}/api/embeddings",
            json={"model": model, "prompt": prompt},
            timeout=OLLAMA_TIMEOUT,
        )
    except (httpx.RequestError, ValueError) as e:
        raise _NotConfigured(
            f"Ollama server at {_ollama_base()} is not reachable: {e}.",
            ["OLLAMA_BASE_URL", "MODEL_NAME"],
        )
    if r.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail={
                "status": "provider_error",
                "provider": "ollama",
                "message": f"Ollama returned HTTP {r.status_code}: {r.text[:500]}",
            },
        )
    data = r.json()
    return {
        "status": "ok",
        "provider": "ollama",
        "model": data.get("model", model),
        "embedding": data.get("embedding"),
        "dimensions": len(data.get("embedding") or []),
    }


def _embeddings_openai(req: EmbeddingsRequest, model: str) -> dict:
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise _NotConfigured(
            "OPENAI_API_KEY is not set, so the OpenAI-compatible provider "
            "cannot be used.",
            ["OPENAI_API_KEY", "MODEL_NAME"],
        )
    try:
        r = httpx.post(
            f"{_openai_base()}/embeddings",
            json={"model": model, "input": req.input},
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=OPENAI_TIMEOUT,
        )
    except (httpx.RequestError, ValueError) as e:
        raise HTTPException(
            status_code=502,
            detail={
                "status": "provider_error",
                "provider": "openai",
                "message": f"Could not reach {_openai_base()}: {e}",
            },
        )
    if r.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail={
                "status": "provider_error",
                "provider": "openai",
                "message": f"Provider returned HTTP {r.status_code}: {r.text[:500]}",
            },
        )
    data = r.json()
    item = (data.get("data") or [{}])[0]
    emb = item.get("embedding") or []
    return {
        "status": "ok",
        "provider": "openai",
        "model": data.get("model", model),
        "embedding": emb,
        "dimensions": len(emb),
        "usage": data.get("usage"),
    }


@app.post("/v1/inference/embeddings")
def embeddings(req: EmbeddingsRequest):
    provider = _provider()
    model = _model_name(req.model)
    if not model:
        raise _NotConfigured(
            "No model selected. Set MODEL_NAME (or pass 'model' in the request).",
            ["MODEL_NAME"],
        )
    if provider == "ollama":
        return _embeddings_ollama(req, model)
    if provider == "openai":
        return _embeddings_openai(req, model)
    raise _NotConfigured(
        f"Unknown MODEL_PROVIDER '{provider}'. Use 'ollama' or 'openai'.",
        ["MODEL_PROVIDER"],
    )
