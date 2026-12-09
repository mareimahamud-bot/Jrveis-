# JARVIS AI OS — Architecture

## 1. Mission
JARVIS is the single primary AI assistant and supreme manager. It receives user requests, plans work, delegates to department managers and specialist agents, enforces approvals/security, and returns validated results.

The backend is the system of record. The future Kotlin Android app is a client.

## 2. Core hierarchy
```
USER
  -> JARVIS (Supreme AI Manager)
    -> Department Managers (6)
      -> Specialized AI Agents (500 definitions)
        -> Tools / Models / APIs / Execution Engines
      <- Validated results
    <- Assembled response
  <- USER
```

## 3. Architecture style
- **Modular monolith (core control plane)** in Node.js/TypeScript for orchestration, API, auth, registry, and state.
- **Polyglot service boundaries** for specialized workloads:
  - Python (FastAPI) for AI/research/data/media services
  - C++ optional native modules for profiled performance hotspots
- **Event-driven task execution** via Redis + BullMQ workers.
- **Real-time updates** via Socket.IO (`/ws`) with Redis pub/sub bridge.

## 4. Main components

### 4.1 API layer (`src/api/`)
- Fastify HTTP server
- Swagger/OpenAPI (`/docs`)
- JWT auth + RBAC
- Route modules per domain (jarvis, tasks, agents, tools, providers, devices, etc.)
- Centralized error handling

### 4.2 JARVIS core (`src/jarvis/`)
- **Conversation service:** stores conversations/messages
- **Planner:** deterministic baseline plan builder (schema-validated structure)
- **Memory service:** user/project/agent/shared memory in PostgreSQL
- **JARVIS service:** orchestrates chat -> plan -> task -> response; uses provider gateway when configured

### 4.3 Department managers (`src/managers/`)
Six manager definitions:
- `development-manager`
- `creative-manager`
- `research-manager`
- `data-manager`
- `automation-manager`
- `business-manager`

Managers are routing/ownership units. JARVIS may delegate to a manager or directly to a specialist.

### 4.4 Agent system (`src/agents/`)
- **Agent Registry:** loads/validates/searches/routes 500 agent definitions
- **Definitions:** generated JSON (`agents.json`) with 25 departments × 20 agents
- **Execution model:** shared worker pool + on-demand agent runs (no 500 always-on processes)

### 4.5 Workflows (`src/workflows/`)
- Task state machine (validated transitions)
- Task service (create/transition/cancel/events)
- Dependency graph (`TaskDependency`)
- Approval checkpoints

### 4.6 Providers (`src/providers/`)
- Provider-agnostic adapter interface
- Adapters: OpenAI, Anthropic, Gemini, Ollama
- Gateway supports configured-provider selection and fallback
- Health checks and honest "not configured" behavior

### 4.7 Tools & integrations (`src/tools/`, `src/integrations/`)
- Tool registry (workspace, sandbox-runner, web search, browser automation, etc.)
- Integration catalog (GitHub, Gmail, Drive, Calendar, Slack, etc.)
- Connection records store **`credentialsRef` only** (no raw secrets)

### 4.8 Data layer (`src/database/`, `prisma/`)
- PostgreSQL as primary system of record
- Prisma schema/migrations
- Redis for queue/pubsub/cache

### 4.9 Files/workspace (`src/files/`)
- Local storage adapter (S3-compatible adapter planned)
- Path traversal protection
- File artifacts tracked in DB

### 4.10 Security (`src/security/`)
- Password hashing (bcrypt)
- JWT access + refresh tokens (rotation)
- RBAC
- Audit logging
- Bootstrap admin

### 4.11 Realtime (`src/monitoring/events.ts`, server Socket.IO)
Events:
- `task.created`, `task.started`, `task.progress`, `task.waiting_approval`, `task.completed`, `task.failed`
- `agent.assigned`, `agent.completed`
- `file.created`
- `tool.connection_required`
- `voice.transcription.partial`, `voice.transcription.completed`, `voice.response.ready`
- `notification.created`

## 5. Task lifecycle
States:
`CREATED -> PLANNING -> (WAITING_FOR_TOOLS | WAITING_FOR_APPROVAL | QUEUED) -> RUNNING -> VALIDATING -> COMPLETED`

Failure/cancel:
`FAILED`, `CANCELLED` (FAILED can be retried/replanned).

The state machine enforces valid transitions.

## 6. Execution model
- API creates tasks/plans and persists state.
- Worker consumes BullMQ jobs.
- Worker currently performs **honest orchestration recording** (no fake external execution).
- External side effects (email send, device action, deployment, etc.) require approval and configured integrations.

## 7. Security boundaries
- Backend is the only component holding provider secrets.
- Android client never receives provider secrets.
- External content is untrusted data.
- Generated/untrusted code must run in sandbox (Docker/isolated runtime), never in main process.
- Sensitive actions require explicit approval unless narrowly scoped policy is configured.

## 8. Deployment topology (foundation)
- `api` (Fastify + Socket.IO)
- `worker` (BullMQ consumer)
- `postgres` (pgvector image)
- `redis`
- optional python services (`python-ai/research/data/media`)
- optional minio (S3-compatible storage)

## 9. Extension points
- Add provider adapter: implement `AIProviderAdapter`
- Add tool/integration: register definition + adapter + permission checks
- Add agent definitions: regenerate/validate JSON (or add via admin API in future phase)
- Add execution adapters: plug into worker/orchestrator with sandbox + audit + approvals
- Add vector memory: pgvector embeddings + retrieval service

## 10. Future-phase notes
- Full autonomous execution adapters (sandboxed code runner, browser automation, provider media jobs) require environment-specific credentials and runtime setup.
- Android app will use the same versioned APIs and device gateway contracts.
