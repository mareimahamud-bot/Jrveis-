from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional

app = FastAPI(title="JARVIS Python Media Service", version="0.1.0")


class MediaJobRequest(BaseModel):
    kind: str  # image|video|audio|tts|stt|3d
    prompt: Optional[str] = None
    input_ref: Optional[str] = None
    options: dict = {}


@app.get("/health")
def health():
    return {"status": "ok", "service": "python-media"}


@app.post("/v1/media/jobs")
def create_job(req: MediaJobRequest):
    return {
        "status": "not_configured",
        "message": "No media provider/model is configured. Connect a real provider (image/video/audio/TTS/STT/3D) before marking generation functional.",
        "kind": req.kind,
    }


@app.get("/v1/capabilities")
def capabilities():
    return {
        "capabilities": ["image_processing", "audio_processing", "video_processing", "stt_adapter", "tts_adapter"],
        "configured": False,
    }
