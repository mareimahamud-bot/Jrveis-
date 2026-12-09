# Voice & Multimodal

## Current foundation
The backend exposes voice/media endpoints and status reporting, but **does not claim STT/TTS/image/video generation works** until a real provider is configured and tested.

## Voice endpoints
- `GET /api/v1/voice/status`
- `POST /api/v1/voice/transcribe` (STT)
- `POST /api/v1/voice/synthesize` (TTS)

### Behavior
- If `STT_PROVIDER=none` or `TTS_PROVIDER=none`, endpoints return `503 not_configured` with clear next steps.
- If a provider is selected but adapter not wired, endpoint returns `501 provider_adapter_not_implemented_for_runtime` (honest).

## Multimodal inputs
Supported by design:
- text
- audio (transcription endpoint / uploads)
- images/documents (file APIs + future analysis adapters)
- video (future analysis adapters)

Routing is handled by JARVIS/planner and tool registry based on available configured services.

## WebSocket events (voice)
- `voice.transcription.partial`
- `voice.transcription.completed`
- `voice.response.ready`

## Android readiness
The Kotlin app should:
- request microphone permission explicitly
- show clear recording indicator
- stream/upload audio to backend voice endpoints
- play TTS audio returned by backend
- handle interruption/cancellation via task/control endpoints

## To make voice functional (required)
1. Choose STT provider (e.g., Whisper-compatible/OpenAI audio/Faster-Whisper service)
2. Choose TTS provider (e.g., OpenAI TTS/ElevenLabs/local)
3. Set env vars and secrets in backend
4. Implement provider adapters in `src/jarvis/voice/`
5. Add integration tests with real credentials in a secure environment
6. Only then mark voice as functional
