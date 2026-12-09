"""Tests for python-media. Image/audio work is fully local (Pillow,
stdlib wave) on generated test media. TTS/STT must fail honestly
without OPENAI_API_KEY. No network, no keys."""
import io
import wave

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from jarvis_media_main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def _no_key(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)


def _png_bytes(width=40, height=30, color=(255, 0, 0)):
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color).save(buf, format="PNG")
    return buf.getvalue()


def _wav_bytes(seconds=1, rate=8000, channels=1):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"\x00\x00" * rate * seconds * channels)
    return buf.getvalue()


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["service"] == "python-media"
    assert body["tts_configured"] is False


def test_capabilities():
    r = client.get("/v1/capabilities")
    assert r.status_code == 200
    caps = r.json()["capabilities"]
    assert "image_info" in caps
    assert "image_transform" in caps
    assert r.json()["providers"]["openai_audio"]["configured"] is False


def test_image_info_reports_real_dimensions():
    r = client.post(
        "/v1/media/image/info",
        files={"file": ("test.png", _png_bytes(40, 30), "image/png")},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["format"] == "PNG"
    assert body["width"] == 40
    assert body["height"] == 30
    assert body["mode"] == "RGB"
    assert body["size_bytes"] == len(_png_bytes(40, 30))


def test_image_info_rejects_non_image():
    r = client.post(
        "/v1/media/image/info",
        files={"file": ("test.txt", b"not an image", "text/plain")},
    )
    assert r.status_code == 400


def test_image_transform_resizes_and_converts():
    r = client.post(
        "/v1/media/image/transform",
        files={"file": ("test.png", _png_bytes(40, 30), "image/png")},
        data={"width": "20", "height": "15", "format": "jpeg"},
    )
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/jpeg"
    out = Image.open(io.BytesIO(r.content))
    assert out.size == (20, 15)
    assert out.format == "JPEG"


def test_image_transform_bad_format_rejected():
    r = client.post(
        "/v1/media/image/transform",
        files={"file": ("test.png", _png_bytes(), "image/png")},
        data={"format": "svg"},
    )
    assert r.status_code == 400


def test_audio_info_reports_real_wav_metadata():
    r = client.post(
        "/v1/media/audio/info",
        files={"file": ("test.wav", _wav_bytes(seconds=2, rate=8000), "audio/wav")},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["format"] == "WAV"
    assert body["channels"] == 1
    assert body["sample_rate_hz"] == 8000
    assert body["bit_depth"] == 16
    assert body["duration_seconds"] == pytest.approx(2.0)


def test_audio_info_rejects_non_wav():
    r = client.post(
        "/v1/media/audio/info",
        files={"file": ("test.mp3", b"ID3garbage", "audio/mpeg")},
    )
    assert r.status_code == 415


def test_tts_without_key_is_honest_503():
    r = client.post("/v1/media/tts", json={"text": "hello"})
    assert r.status_code == 503
    body = r.json()["detail"]
    assert body["status"] == "not_configured"
    assert "OPENAI_API_KEY" in body["required_env"]


def test_stt_without_key_is_honest_503():
    r = client.post(
        "/v1/media/stt",
        files={"file": ("test.wav", _wav_bytes(), "audio/wav")},
    )
    assert r.status_code == 503
    assert r.json()["detail"]["status"] == "not_configured"


def test_generation_job_is_honest_not_configured():
    r = client.post("/v1/media/jobs", json={"kind": "video", "prompt": "a cat"})
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "not_configured"
    assert "not implemented" in body["message"]
