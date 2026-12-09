"""JARVIS Python Media Service — real LOCAL media processing.

Real (no key needed):
  * POST /v1/media/image/info — image metadata via Pillow.
  * POST /v1/media/image/transform — resize / convert / re-encode via
    Pillow; returns the processed image bytes.
  * POST /v1/media/audio/info — WAV metadata via stdlib `wave`
    (channels, sample rate, duration, bit depth).

Provider-gated (honest not_configured without a key):
  * POST /v1/media/tts — OpenAI audio/speech when OPENAI_API_KEY is set.
  * POST /v1/media/stt — OpenAI audio/transcriptions when OPENAI_API_KEY
    is set.

Image/video/3D *generation* is not implemented: /v1/media/jobs returns
an honest not_configured for generation kinds and points callers at the
real endpoints. Nothing is ever claimed to be generated that was not.
"""
import io
import os
import wave

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from PIL import Image
from pydantic import BaseModel
from typing import Optional

load_dotenv()

# httpx 0.29 crashes (InvalidURL) while parsing NO_PROXY entries that are
# bracketed IPv6 literals such as "[::1]". Strip those at import time,
# before any httpx.Client is created; plain host entries are kept.
for _var in ("NO_PROXY", "no_proxy"):
    _val = os.environ.get(_var)
    if _val:
        os.environ[_var] = ",".join(
            e for e in _val.split(",") if not e.strip().startswith("[")
        )

app = FastAPI(title="JARVIS Python Media Service", version="0.2.0")

MAX_UPLOAD_BYTES = 20 * 1024 * 1024
OPENAI_TIMEOUT = float(os.environ.get("OPENAI_TIMEOUT_SECONDS", "60"))

SUPPORTED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP", "BMP", "GIF", "TIFF"}


def _openai_base() -> str:
    return os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")


def _openai_configured() -> bool:
    return bool(os.environ.get("OPENAI_API_KEY"))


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


async def _read_upload(file: UploadFile) -> bytes:
    raw = await file.read()
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail={
                "status": "error",
                "message": f"Upload exceeds the {MAX_UPLOAD_BYTES // (1024 * 1024)} MB limit.",
            },
        )
    if not raw:
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": "Uploaded file is empty."},
        )
    return raw


class MediaJobRequest(BaseModel):
    kind: str  # image|video|audio|tts|stt|3d
    prompt: Optional[str] = None
    input_ref: Optional[str] = None
    options: dict = {}


class TTSRequest(BaseModel):
    text: str
    model: str = "tts-1"
    voice: str = "alloy"
    format: str = "mp3"


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "python-media",
        "tts_configured": _openai_configured(),
        "stt_configured": _openai_configured(),
    }


@app.get("/v1/capabilities")
def capabilities():
    return {
        "capabilities": [
            "image_info",
            "image_transform",
            "audio_info_wav",
            "tts_adapter",
            "stt_adapter",
        ],
        "configured": True,
        "local": {
            "image_processing": True,
            "audio_info": "WAV only (stdlib wave)",
            "note": "Image info/transform and WAV metadata run locally with "
            "no key. TTS/STT need OPENAI_API_KEY. Image/video/3D "
            "generation is not implemented.",
        },
        "providers": {
            "openai_audio": {
                "configured": _openai_configured(),
                "required_env": ["OPENAI_API_KEY"],
            }
        },
    }


@app.post("/v1/media/image/info")
async def image_info(file: UploadFile = File(...)):
    raw = await _read_upload(file)
    try:
        with Image.open(io.BytesIO(raw)) as img:
            img.load()
            info = {
                "status": "ok",
                "filename": file.filename,
                "format": img.format,
                "mode": img.mode,
                "width": img.width,
                "height": img.height,
                "size_bytes": len(raw),
                "has_transparency": img.mode in ("RGBA", "LA")
                or (img.mode == "P" and "transparency" in img.info),
            }
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": f"Could not read image: {e}"},
        )
    return info


@app.post("/v1/media/image/transform")
async def image_transform(
    file: UploadFile = File(...),
    width: Optional[int] = Form(default=None),
    height: Optional[int] = Form(default=None),
    format: Optional[str] = Form(default=None),
    quality: int = Form(default=85),
):
    raw = await _read_upload(file)
    try:
        with Image.open(io.BytesIO(raw)) as img:
            img.load()
            out_format = (format or img.format or "PNG").upper()
            if out_format == "JPG":
                out_format = "JPEG"
            if out_format not in SUPPORTED_IMAGE_FORMATS:
                raise HTTPException(
                    status_code=400,
                    detail={
                        "status": "error",
                        "message": f"Unsupported output format '{out_format}'. "
                        f"Supported: {sorted(SUPPORTED_IMAGE_FORMATS)}.",
                    },
                )
            if width or height:
                w = width or round(img.width * (height / img.height))
                h = height or round(img.height * (width / img.width))
                if w < 1 or h < 1 or w > 8192 or h > 8192:
                    raise HTTPException(
                        status_code=400,
                        detail={"status": "error", "message": "width/height must be between 1 and 8192."},
                    )
                img = img.resize((w, h), Image.LANCZOS)
            if out_format == "JPEG" and img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGB")
            buf = io.BytesIO()
            save_kwargs: dict = {}
            if out_format == "JPEG":
                save_kwargs["quality"] = max(1, min(100, quality))
            img.save(buf, format=out_format, **save_kwargs)
            out_bytes = buf.getvalue()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": f"Could not transform image: {e}"},
        )
    media_type = f"image/{out_format.lower()}"
    return StreamingResponse(
        io.BytesIO(out_bytes),
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="transformed.{out_format.lower()}"',
            "X-Output-Width": str(img.width),
            "X-Output-Height": str(img.height),
            "X-Output-Format": out_format,
        },
    )


@app.post("/v1/media/audio/info")
async def audio_info(file: UploadFile = File(...)):
    raw = await _read_upload(file)
    try:
        with wave.open(io.BytesIO(raw), "rb") as w:
            n_frames = w.getnframes()
            rate = w.getframerate()
            duration = n_frames / rate if rate else 0.0
            return {
                "status": "ok",
                "filename": file.filename,
                "format": "WAV",
                "channels": w.getnchannels(),
                "sample_width_bytes": w.getsampwidth(),
                "bit_depth": w.getsampwidth() * 8,
                "sample_rate_hz": rate,
                "frames": n_frames,
                "duration_seconds": round(duration, 3),
                "size_bytes": len(raw),
            }
    except wave.Error as e:
        raise HTTPException(
            status_code=415,
            detail={
                "status": "error",
                "message": f"Only WAV audio metadata is supported locally: {e}. "
                "For other formats, use a provider-backed endpoint.",
            },
        )


@app.post("/v1/media/tts")
async def tts(req: TTSRequest):
    if not req.text.strip():
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": "text must not be empty."},
        )
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise _NotConfigured(
            "No TTS provider is configured. Set OPENAI_API_KEY to use "
            "OpenAI text-to-speech.",
            ["OPENAI_API_KEY"],
        )
    try:
        r = httpx.post(
            f"{_openai_base()}/audio/speech",
            json={
                "model": req.model,
                "input": req.text,
                "voice": req.voice,
                "response_format": req.format,
            },
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=OPENAI_TIMEOUT,
        )
    except httpx.RequestError as e:
        raise HTTPException(
            status_code=502,
            detail={"status": "provider_error", "message": f"Could not reach {_openai_base()}: {e}"},
        )
    if r.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail={
                "status": "provider_error",
                "message": f"Provider returned HTTP {r.status_code}: {r.text[:500]}",
            },
        )
    return StreamingResponse(
        io.BytesIO(r.content),
        media_type=f"audio/{req.format}",
        headers={"Content-Disposition": f'attachment; filename="speech.{req.format}"'},
    )


@app.post("/v1/media/stt")
async def stt(
    file: UploadFile = File(...),
    model: str = Form(default="whisper-1"),
    language: Optional[str] = Form(default=None),
):
    raw = await _read_upload(file)
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise _NotConfigured(
            "No STT provider is configured. Set OPENAI_API_KEY to use "
            "OpenAI speech-to-text.",
            ["OPENAI_API_KEY"],
        )
    try:
        r = httpx.post(
            f"{_openai_base()}/audio/transcriptions",
            files={"file": (file.filename or "audio.wav", raw)},
            data={"model": model, **({"language": language} if language else {})},
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=OPENAI_TIMEOUT,
        )
    except httpx.RequestError as e:
        raise HTTPException(
            status_code=502,
            detail={"status": "provider_error", "message": f"Could not reach {_openai_base()}: {e}"},
        )
    if r.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail={
                "status": "provider_error",
                "message": f"Provider returned HTTP {r.status_code}: {r.text[:500]}",
            },
        )
    data = r.json()
    return {
        "status": "ok",
        "provider": "openai",
        "model": model,
        "text": data.get("text"),
        "language": data.get("language"),
        "duration": data.get("duration"),
    }


@app.post("/v1/media/jobs")
def create_job(req: MediaJobRequest):
    kind = req.kind.lower()
    if kind in ("image_generation", "image", "video", "3d"):
        return {
            "status": "not_configured",
            "message": f"Media generation ({kind}) is not implemented in this "
            "service. No image/video was generated. Use "
            "POST /v1/media/image/transform for local image processing.",
            "kind": req.kind,
        }
    if kind in ("tts", "stt"):
        if not _openai_configured():
            raise _NotConfigured(
                f"No {kind.upper()} provider is configured. Set OPENAI_API_KEY.",
                ["OPENAI_API_KEY"],
            )
        return {
            "status": "not_configured",
            "message": f"Use the dedicated endpoint instead: "
            f"/v1/media/{kind} (provider is configured).",
            "kind": req.kind,
        }
    if kind == "audio":
        return {
            "status": "not_configured",
            "message": "Use POST /v1/media/audio/info for local WAV metadata.",
            "kind": req.kind,
        }
    raise HTTPException(
        status_code=400,
        detail={
            "status": "error",
            "message": f"Unknown media kind '{req.kind}'. "
            "Use image, video, audio, tts, stt, or 3d.",
        },
    )
