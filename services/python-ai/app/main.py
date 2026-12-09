from fastapi import FastAPI
from pydantic import BaseModel
from typing import Any, Optional
import os

app = FastAPI(title="JARVIS Python AI Service", version="0.1.0")


class ChatRequest(BaseModel):
    model: str
    messages: list[dict[str, Any]]
    temperature: Optional[float] = 0.2
    max_tokens: Optional[int] = None


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "python-ai",
        "note": "AI service skeleton. Configure models/providers before marking inference functional.",
    }


@app.post("/v1/inference/chat")
def chat(req: ChatRequest):
    # Honest placeholder: no model is loaded by default.
    return {
        "status": "not_configured",
        "message": "No local model/provider is configured in python-ai service. Install and load a model, then implement the inference path.",
        "requested_model": req.model,
    }


@app.get("/v1/capabilities")
def capabilities():
    return {
        "capabilities": ["chat_inference_adapter", "embeddings_adapter", "model_evaluation"],
        "configured": False,
        "required_env": ["MODEL_PROVIDER", "MODEL_NAME"],
    }
