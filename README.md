# JARVIS AI Operating System (Backend Foundation)

JARVIS is a production-oriented, extensible AI Agent Operating System backend. It is designed as the user's primary AI assistant, supreme manager, and central orchestration layer for a workforce of **500 specialized AI agent definitions** organized under **6 department managers**.

This repository delivers a **real, working Phase 1–4 foundation** (plus scaffolds for later phases) with honest capability reporting: no fake tool execution, no fabricated provider success, and no hidden bypass of approvals/security.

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

### Phase 5+ scaffolds (honest, not falsely "fully functional")
- AI Provider Gateway with real adapters for OpenAI / Anthropic / Gemini / Ollama (real HTTP calls when configured; clear errors when not)
- Tool & Integration registries (catalog + connection records; OAuth/secret-manager integration requires configuration)
- Voice/creative/research endpoints with explicit `not_configured` responses until real providers are connected
- Python FastAPI service skeletons (`python-ai`, `python-research`, `python-data`, `python-media`)
- Optional C++ native module skeleton (`native/cpp`)
- Device gateway API for future Kotlin Android client (registration, heartbeat, approval-gated command requests)
- Docker compose for Postgres/Redis/API/Worker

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
- **Python services:** FastAPI skeletons for AI/research/data/media
- **C++:** optional CMake module skeleton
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
- `GET /api/v1/voice/status` (STT/TTS require provider config)
- `GET /api/v1/creative/status` (image/video/audio require provider config)
- `GET /api/v1/research/status`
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
- `src/jarvis/` — JARVIS core (planner, conversation, memory)
- `src/managers/` — 6 department managers
- `src/agents/` — registry + 500 definitions
- `src/providers/` — AI provider gateway/adapters
- `src/workflows/` — task state machine + task service
- `src/queues/` — Redis/BullMQ
- `src/api/` — REST routes + WebSocket events
- `services/python-*` — Python service skeletons
- `native/cpp` — optional C++ module skeleton
- `docs/` — system documentation

## Known limitations (current foundation)
- LLM-backed conversation requires a configured provider (OpenAI/Anthropic/Gemini/Ollama). Without it, JARVIS responds in deterministic planning mode.
- External tool execution (GitHub, Gmail, browser automation, image/video generation, etc.) is cataloged but not fully wired; connections require credentials and adapter implementation.
- Worker currently records orchestration/plan execution honestly and enforces approval/tool gates; it does not perform unsafe autonomous side effects.
- Voice/media endpoints are API-ready but return `not_configured` until real providers are connected.
- Android device control is backend-gateway-only; the Kotlin client must implement device-side actions using official Android APIs.

## License
Internal / project-defined. Add a license before public distribution.
