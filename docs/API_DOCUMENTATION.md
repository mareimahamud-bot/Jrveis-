# API Documentation

## Base URL
- Local: `http://localhost:3000`
- Versioned API prefix: `/api/v1`

## Auth
Use Bearer JWT access token:
```
Authorization: Bearer <accessToken>
```

## Ownership
Every user-scoped endpoint enforces ownership: a project, task, conversation,
memory item, file, or approval may only be read or changed by its owner.
Passing another user's `projectId` / `taskId` / `conversationId` returns
`404 Not Found` (the existence of the foreign resource is not leaked).
This applies to task creation and transitions, JARVIS chat, memory, files,
and approval creation.

## Idempotency
- `POST /api/v1/tasks` accepts an optional `idempotencyKey`. Retrying the
  same request with the same key (same user) returns the original task
  instead of creating a duplicate.

## Notifications
Notifications are created automatically when a task reaches a state that
needs the owner's attention: `COMPLETED`, `FAILED`, `WAITING_FOR_APPROVAL`,
or `WAITING_FOR_TOOLS` (plus a `notification.created` realtime event).

### Auth endpoints
- `POST /api/v1/auth/register` — create user
- `POST /api/v1/auth/login` — login, returns access+refresh tokens
- `POST /api/v1/auth/refresh` — rotate refresh token
- `POST /api/v1/auth/logout` — revoke current session
- `GET /api/v1/auth/me` — current user

## Core endpoints

### Health
- `GET /health`
- `GET /health/ready`

### JARVIS
- `POST /api/v1/jarvis/chat`
  - body: `{ conversationId?, projectId?, message, modality?, mode? }`
  - returns: reply, plan (when actionable), taskId, warnings
- `GET /api/v1/jarvis/conversations`
- `GET /api/v1/jarvis/conversations/:id`
- `GET /api/v1/jarvis/status`

### Projects
- `POST /api/v1/projects`
- `GET /api/v1/projects`
- `GET /api/v1/projects/:id`
- `PATCH /api/v1/projects/:id` (name, description, metadata, `status`: `ACTIVE` | `ARCHIVED` | `COMPLETED` | `FAILED`)

### Tasks
- `POST /api/v1/tasks`
- `GET /api/v1/tasks?projectId=&status=&limit=`
- `GET /api/v1/tasks/:id`
- `POST /api/v1/tasks/:id/cancel`
- `POST /api/v1/tasks/:id/transition`

### Agents & Managers
- `GET /api/v1/agents`
- `GET /api/v1/agents/status`
- `GET /api/v1/agents/departments`
- `GET /api/v1/agents/:id`
- `POST /api/v1/agents/route` `{ goal, department?, managerId?, limit? }`
- `GET /api/v1/managers`
- `GET /api/v1/managers/:id`

### Providers/Models
- `GET /api/v1/models/providers`
- `GET /api/v1/models/health`
- `GET /api/v1/models/configs`
- `POST /api/v1/models/configs` (admin)
- `PATCH /api/v1/models/configs/:id` (admin)

### Tools & Integrations
- `GET /api/v1/tools`
- `GET /api/v1/tools/:id`
- `POST /api/v1/tools/sandbox/execute` — run code (node/python/shell) in an isolated Docker container; returns real stdout/stderr/exitCode/timedOut; 503 `docker_unavailable` when no daemon is reachable; 403 when `SANDBOX_ENABLED=false`
- `GET /api/v1/integrations`
- `GET /api/v1/integrations/:id`
- `GET /api/v1/integrations/connections/me`
- `POST /api/v1/integrations/:id/connect`

### OAuth (Google / Slack / GitHub)
- `GET /api/v1/oauth/:provider/authorize?integration=<id>` — redirects to the provider with a signed state token (10 min expiry)
- `GET /api/v1/oauth/:provider/callback` — exchanges the code for tokens; tokens are AES-256-GCM encrypted and stored in the connection record (raw tokens are never stored in `credentialsRef`); requires `OAUTH_TOKEN_ENCRYPTION_KEY`
- `GET /api/v1/oauth/:provider/status`
- Operations on a connected integration (all require auth + own connection):
  - `GET /api/v1/integrations/gmail/messages`, `POST /api/v1/integrations/gmail/messages` (list / send)
  - `GET /api/v1/integrations/google-drive/files`
  - `GET /api/v1/integrations/google-calendar/events`
  - `GET /api/v1/integrations/github/repos`, `GET /api/v1/integrations/github/repos/:owner/:repo/file`
  - `GET /api/v1/integrations/slack/channels`, `POST /api/v1/integrations/slack/messages`
- Missing connection/token → 503 `oauth_not_connected`; provider 401 → `oauth_token_invalid`

### Memory
- `GET /api/v1/memory?scope=&projectId=&agentId=&key=`
- `POST /api/v1/memory`

### Files
- `GET /api/v1/files`
- `POST /api/v1/files`
- `GET /api/v1/files/:id`
- `GET /api/v1/files/:id/content`

### Voice
- `GET /api/v1/voice/status`
- `POST /api/v1/voice/transcribe` — real STT (OpenAI Whisper) when `STT_PROVIDER=openai` + `OPENAI_API_KEY`; otherwise honest `not_configured`
- `POST /api/v1/voice/synthesize` — real TTS (OpenAI or ElevenLabs) when configured; otherwise honest `not_configured`

### Creative
- `GET /api/v1/creative/status`
- `POST /api/v1/creative/image/generate` — real image generation (OpenAI dall-e-3 / Stability AI) when configured
- `POST /api/v1/creative/video/generate` — starts a real Runway task; returns provider task id + status (async, no finished video is claimed)
- `GET /api/v1/creative/video/tasks/:taskId` — poll a Runway task
- `POST /api/v1/creative/audio/generate` — no provider wired yet; returns `not_configured`

### Research
- `GET /api/v1/research/status`
- `POST /api/v1/research/query` — real retrieval: python-research service first (when reachable), then Semantic Scholar + PubMed (keyless), SerpAPI when `SERPAPI_API_KEY` is set; honest `not_configured` when nothing is reachable

### Devices
- `GET /api/v1/devices`
- `POST /api/v1/devices/register`
- `POST /api/v1/devices/:id/heartbeat`
- `POST /api/v1/devices/:id/revoke`
- `POST /api/v1/devices/:id/commands` (creates approval-gated command request)

### Approvals & Notifications
- `GET /api/v1/approvals`
- `POST /api/v1/approvals`
- `POST /api/v1/approvals/:id/decide`
- `GET /api/v1/notifications`
- `POST /api/v1/notifications/:id/read`

### Admin
- `GET /api/v1/admin/overview`
- `GET /api/v1/admin/users`
- `PATCH /api/v1/admin/users/:id`
- `GET /api/v1/admin/audit-logs`
- `GET /api/v1/admin/agents`

## WebSocket (Socket.IO)
- Path: `/ws`
- Auth: pass JWT in `auth.token` during Socket.IO connect
- Client events:
  - `subscribe:project` (projectId)
  - `unsubscribe:project` (projectId)
- Server events:
  - `task.created`, `task.started`, `task.progress`, `task.waiting_approval`, `task.completed`, `task.failed`
  - `agent.assigned`, `agent.completed`
  - `file.created`
  - `tool.connection_required`
  - `voice.transcription.partial`, `voice.transcription.completed`, `voice.response.ready`
  - `notification.created`

## OpenAPI
Swagger UI: `/docs`  
OpenAPI JSON: `/docs/json`
