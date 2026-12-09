# API Documentation

## Base URL
- Local: `http://localhost:3000`
- Versioned API prefix: `/api/v1`

## Auth
Use Bearer JWT access token:
```
Authorization: Bearer <accessToken>
```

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
- `PATCH /api/v1/projects/:id`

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
- `GET /api/v1/integrations`
- `GET /api/v1/integrations/:id`
- `GET /api/v1/integrations/connections/me`
- `POST /api/v1/integrations/:id/connect`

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
- `POST /api/v1/voice/transcribe` (returns not_configured until STT provider connected)
- `POST /api/v1/voice/synthesize` (returns not_configured until TTS provider connected)

### Creative
- `GET /api/v1/creative/status`
- `POST /api/v1/creative/image/generate`
- `POST /api/v1/creative/video/generate`
- `POST /api/v1/creative/audio/generate`

### Research
- `GET /api/v1/research/status`
- `POST /api/v1/research/query`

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
