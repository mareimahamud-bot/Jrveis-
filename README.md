# JARVIS AI Operating System (Backend Foundation)

JARVIS is a production-oriented, extensible AI Agent Operating System backend. It is designed as the user's primary AI assistant, supreme manager, and central orchestration layer for a workforce of **500 specialized AI agent definitions** organized under **6 department managers**.

This repository delivers a **real, working Phase 1–12 backend** with honest capability reporting: no fake tool execution, no fabricated provider success, and no hidden bypass of approvals/security. Anything that needs a provider key or OAuth grant returns a clear `not_configured` error until it is connected.

> Status date: 2026-12-09

## What is implemented (working now)

### Phase 1 (Foundation) — implemented
- Node.js + TypeScript (strict) backend with Fastify modular API
- Environment validation (`zod`)
- PostgreSQL schema via Prisma (users, sessions, projects, conversations, tasks, plans, agent runs, approvals, memory, files, integrations, devices, notifications, audit logs)
- Redis connection + BullMQ queue wiring
- Structured logging (pino) with secret redaction
- Health endpoints (`/health`, `/health/ready`)
- Bootstrap admin user on first run (env-configured)

### Phase 2 (JARVIS Core) — implemented
- JARVIS chat endpoint (`POST /api/v1/jarvis/chat`)
- Conversation persistence (conversations + messages)
- Deterministic baseline planner that produces structured execution plans
- Task state machine with validated transitions
- Memory service interface + PostgreSQL-backed implementation (user/project/agent/shared scopes)
- Honest LLM behavior: uses configured provider when available; otherwise returns deterministic planning response and clearly reports missing provider configuration

### Phase 3 (Managers + Agent Registry) — implemented
- 6 department managers registered (Development, Creative, Research, Data, Automation, Business)
- Agent Registry loader with search/route/department queries
- **500 specialist agent definitions** generated in `src/agents/definitions/agents.json` (25 departments × 20 agents)
- Agent validation script (`npm run agents:validate`)

### Phase 4 (Orchestration foundation) — implemented
- Task creation + plan persistence + state transitions
- BullMQ queue (`jarvis-tasks`) and worker process (`src/worker.ts`)
- Dependency graph model (`TaskDependency`) and parallel-group estimation in plans
- Approval records and approval-gated task flow
- Real-time Socket.IO events (with Redis pub/sub bridge for cross-process forwarding)
- Failure handling is explicit; worker records orchestration steps honestly (no fake external execution)

### Phase 5 — AI Provider Gateway — implemented
- Real adapters for OpenAI / Anthropic / Gemini / Ollama (real HTTP calls when configured; clear errors when not), with fallback across configured providers
- Provider health reporting (`GET /api/v1/models/health`) that honestly reports unconfigured providers

### Phase 6 — Tool & Integration Registry — implemented
- Tool catalog + integration catalog with connection records
- Real OAuth 2.0 flow (Google / Slack / GitHub): authorize URL with signed state, token exchange, AES-256-GCM encrypted token storage, Google token refresh; real operations (Gmail send/list, Drive list, Calendar list, GitHub repos, Slack channels/messages) once connected

### Phase 7 — Python Services — implemented
- Real FastAPI services: `python-ai` (Ollama/OpenAI chat + embeddings), `python-data` (CSV/JSON stats, cleaning, correlation, forecasting), `python-media` (local image/audio processing, OpenAI TTS/STT when keyed), `python-research` (Semantic Scholar + PubMed + SerpAPI retrieval)

### Phase 8 — C++ Native Module — implemented
- CMake C++20 module: text metrics (sentences, average word length, Flesch reading ease, syllable counting, top-words) with passing CTest suite

### Phase 9 — Files/Workspace & Secure Execution — implemented
- File artifact API with local storage (path-traversal protection) and a real S3-compatible adapter (`STORAGE_DRIVER=s3`, AWS SDK)
- Docker sandbox executor: runs code (node/python/shell) in an isolated container via the Docker Engine API with timeouts, memory/CPU limits, no network by default, and real stdout/stderr/exit-code reporting (`POST /api/v1/tools/sandbox/execute`)

### Phase 10 — Voice/Media — implemented (provider-keyed)
- Real STT (OpenAI Whisper) and TTS (OpenAI, ElevenLabs) adapters; image generation (OpenAI, Stability AI); video generation (Runway, async task + status polling). All return honest `not_configured` until their provider is connected

### Phase 11 — Email/Browser/Computer/Productivity — implemented (OAuth-keyed)
- Gmail / Drive / Calendar / GitHub / Slack operations work end-to-end once OAuth is connected (see Phase 6). Browser automation remains catalog-only (Playwright adapter not bundled)

### Phase 12 — Device Control Gateway — implemented
- Device gateway API (registration, heartbeat, revoke, approval-gated command requests); the Kotlin Android client is not yet built — see `docs/ANDROID_INTEGRATION.md`
- Docker compose for Postgres/Redis/API/Worker (+ optional MinIO and Python services)

## Architecture (high level)

```
User
  -> JARVIS (Supreme Manager / API)
    -> Department Managers
      -> Specialist Agents (definitions + execution records)
        -> Tools / Models / APIs / Execution Engines
      <- Validated results
    <- Assembled response
  <- User
```

See: `docs/ARCHITECTURE.md`, `docs/JARVIS_SYSTEM.md`, `docs/AGENT_SYSTEM.md`.

## Tech stack
- **Core backend:** Node.js 20+, TypeScript (strict), Fastify, Socket.IO
- **Data:** PostgreSQL + Prisma, Redis + BullMQ
- **AI adapters:** OpenAI / Anthropic / Gemini / Ollama (configurable)
- **Python services:** FastAPI services for AI/research/data/media (real endpoints, pytest suites)
- **C++:** CMake C++20 text-metrics module with CTest
- **Storage:** local filesystem + S3-compatible adapter; Docker sandbox executor
- **Security:** JWT access/refresh rotation, bcrypt, Helmet, rate limiting, audit logs, RBAC
- **Docs:** OpenAPI/Swagger at `/docs`

## Quick start (local)

### 1) Prerequisites
- Node.js 20+
- Docker + Docker Compose (recommended for Postgres/Redis)
- Python 3.12+ (only if running Python services)

### 2) Configure environment
```bash
cp .env.example .env
# Edit .env (set JWT secrets, DB/Redis URLs, provider keys as needed)
```

### 3) Start Postgres + Redis
```bash
docker compose up -d postgres redis
```

### 4) Install and migrate
```bash
npm install
npx prisma generate
npx prisma migrate dev --name init
```

### 5) Run API and worker
```bash
npm run start:dev      # terminal 1
npm run start:worker   # terminal 2
```

API: `http://localhost:3000`  
Swagger: `http://localhost:3000/docs`  
Health: `http://localhost:3000/health`

## Quick start (Docker)
```bash
cp .env.example .env
docker compose up -d --build postgres redis api worker
```
Then run migrations (one-time):
```bash
docker compose exec api npx prisma migrate deploy
```

## Default bootstrap admin
On first run, if no admin exists, JARVIS creates one using:
- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_PASSWORD`
- `BOOTSTRAP_ADMIN_NAME`

**Change the password immediately after first login.**

## Core API endpoints (v1)
- `POST /api/v1/auth/register` / `login` / `refresh` / `logout` / `GET /me`
- `POST /api/v1/jarvis/chat` (main entry point)
- `GET /api/v1/jarvis/conversations`, `GET /api/v1/jarvis/status`
- `GET/POST /api/v1/projects`
- `GET/POST /api/v1/tasks`, `POST /api/v1/tasks/:id/cancel`
- `GET /api/v1/agents`, `GET /api/v1/agents/:id`, `POST /api/v1/agents/route`
- `GET /api/v1/managers`
- `GET /api/v1/models/providers`, `GET /api/v1/models/health`
- `GET /api/v1/tools`, `GET /api/v1/integrations`
- `GET/POST /api/v1/memory`
- `GET/POST /api/v1/files`
- `GET /api/v1/voice/status` (STT/TTS work when a provider is configured: OpenAI, ElevenLabs)
- `GET /api/v1/creative/status` (image/video work when a provider is configured: OpenAI, Stability AI, Runway)
- `GET /api/v1/research/status` (live retrieval: python-research service, Semantic Scholar, PubMed, SerpAPI)
- `POST /api/v1/tools/sandbox/execute` (Docker sandbox: node/python/shell with limits)
- `GET /api/v1/oauth/:provider/authorize` + `/callback` (Google/Slack/GitHub OAuth); `GET /api/v1/integrations/:id/...` (Gmail/Drive/Calendar/GitHub/Slack operations once connected)
- `GET/POST /api/v1/devices/*` (approval-gated command requests)
- `GET/POST /api/v1/approvals`
- `GET /api/v1/notifications`
- `GET /api/v1/admin/*` (admin role)

See `docs/API_DOCUMENTATION.md` and Swagger UI.

## Testing
```bash
npm test                 # all tests (unit + security + integration smoke)
npm run test:unit
npm run test:security
npm run agents:validate  # validates 500 agent definitions
```

Current tests are real and pass locally without external services. Full DB/Redis integration tests should be run in a compose environment (see `docs/DEPLOYMENT.md`).

## Security & honesty guarantees
- No fake "success" for unconfigured providers/tools
- No raw secret storage in integration connection records (`credentialsRef` only)
- Approval required for sensitive actions (device commands, external sends, etc.)
- Audit logging for auth and sensitive operations
- Path traversal protection for file storage
- Sandboxed execution is **required** for generated code (worker/orchestrator does not execute untrusted code on host)

See `docs/SECURITY.md`.

## Project structure
See the repository tree and `docs/ARCHITECTURE.md`. Key locations:
- `src/jarvis/` — JARVIS core (planner, conversation, memory) + voice/media/research adapters
- `src/managers/` — 6 department managers
- `src/agents/` — registry + 500 definitions
- `src/providers/` — AI provider gateway/adapters
- `src/integrations/` — integration catalog + real OAuth flow
- `src/sandbox/` — Docker sandbox executor
- `src/files/` — local + S3 storage adapters
- `src/workflows/` — task state machine + task service
- `src/queues/` — Redis/BullMQ
- `src/api/` — REST routes + WebSocket events
- `services/python-*` — Python FastAPI services (ai, research, data, media)
- `native/cpp` — C++20 text-metrics module
- `docs/` — system documentation

## Known limitations (current build)
- LLM-backed conversation requires a configured provider (OpenAI/Anthropic/Gemini/Ollama). Without it, JARVIS responds in deterministic planning mode.
- Voice/media/research/OAuth features require their provider keys or OAuth grants (see `.env.example`); until then they return honest `not_configured` errors — nothing is faked.
- The Docker sandbox executor needs a Docker daemon reachable via `/var/run/docker.sock` (the worker container mounts it); it was unit-tested with a mocked transport but not yet run against a live daemon.
- The S3 adapter is verified against a mocked client; a live smoke test against MinIO/AWS is still needed before production use.
- Worker currently records orchestration/plan execution honestly and enforces approval/tool gates; it does not perform unsafe autonomous side effects.
- Android device control is backend-gateway-only; the Kotlin client is not yet built.

## License
Internal / project-defined. Add a license before public distribution.
