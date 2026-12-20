# JRVEIS Shared Contracts
Single source of truth between TS backend, Python gerviz-ai-engine, Android client.
- health.schema.json: GET /health on every service.
- task-envelope.schema.json: background task submitted TS queue -> Python engine -> result.
Ports: TS API 3000, Python engine 8000, legacy python services 8001-8004.
Env: GERVIZ_ENGINE_URL (TS->Python), Android base URL = TS API only (never Python directly).
Background cohesion: BullMQ `jarvis-tasks` (Redis) is the only queue; worker delegates
`engine: "gerviz"` jobs to Python via HTTP with timeout+retry (queue attempts=3).
