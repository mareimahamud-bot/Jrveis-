# JRVEIS Harmonization
TS backend (550 agents incl. 50 innovation) = source of truth, API :3000, BullMQ worker.
Python gerviz-ai-engine = background specialist engine :8000, /health, POST /api/tasks.
Android = client of TS API only; base URL + keys configured in-app (Keystore).
Shared contracts in contracts/. Compose: postgres+redis+api+worker+gerviz-engine,
api/worker get GERVIZ_ENGINE_URL=http://gerviz-engine:8000, healthchecks on all.
Background: single Redis queue jarvis-tasks, attempts=3 exponential backoff;
engine:'gerviz' jobs delegated by worker, result stored on task, status COMPLETED.
Run: docker compose up --build ; curl localhost:3000/health/ready ; curl localhost:8000/health
