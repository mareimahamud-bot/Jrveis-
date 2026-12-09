# AI Provider Integration

## Goal
A provider-independent gateway so JARVIS can route tasks to configured models without hardcoding a single vendor.

## Supported adapters (foundation)
- OpenAI (`OPENAI_API_KEY`)
- Anthropic (`ANTHROPIC_API_KEY`)
- Google Gemini (`GEMINI_API_KEY`)
- Ollama local models (`OLLAMA_BASE_URL`)

## Current behavior
- Adapters implement a common `AIProviderAdapter` interface (`chat`, `healthCheck`, `isConfigured`).
- `ProviderGateway` selects the default provider (`DEFAULT_LLM_PROVIDER`) if configured; otherwise falls back to the first configured provider.
- If no provider is configured, JARVIS chat returns a deterministic planning response and reports missing configuration.
- Provider calls are real HTTP requests; failures are surfaced honestly.

## Configuration
Set in `.env`:
```env
OPENAI_API_KEY=
OPENAI_BASE_URL=https://api.openai.com/v1
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
OLLAMA_BASE_URL=http://localhost:11434
DEFAULT_LLM_PROVIDER=ollama
DEFAULT_LLM_MODEL=llama3.1
```

## Health
- `GET /api/v1/models/providers` — configured/capabilities view
- `GET /api/v1/models/health` — provider health checks

## Adding a provider
1. Create `src/providers/<name>-adapter.ts` implementing `AIProviderAdapter`
2. Register it in `src/providers/gateway.ts`
3. Add env vars to `src/config/env.ts` and `.env.example`
4. Add tests (mock HTTP) and document limits/capabilities
5. Do not mark as functional until tested

## Safety/cost controls (foundation + planned)
Implemented foundation:
- timeout/error handling
- fallback attempt to configured providers
- auditability via task events/logs

Planned:
- per-user/project token budgets
- rate limiting per provider
- structured output schema enforcement per task type
- model evaluation/benchmark harness
- prompt-injection resistant tool/output handling
