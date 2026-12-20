# API Mapping (verified in JRVEIS backend source, Fastify)
GET /health · POST /api/v1/auth/login|register · GET /api/v1/auth/me
POST /api/v1/jarvis/chat · GET /api/v1/jarvis/conversations
GET /api/v1/agents · /agents/status · /agents/departments · POST /agents/route
GET/POST /api/v1/tasks · POST /tasks/{id}/cancel
GET/POST /api/v1/projects · GET /api/v1/memory · GET /api/v1/notifications
GET /api/v1/models/providers · /models/health
Base URL + token configured in-app, stored encrypted. No invented endpoints.
Preflight before model runs: check model availability + quota for the saved key
(lesson: quota-exceeded / unavailable-model failures must surface before execution).
