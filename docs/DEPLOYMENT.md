# Deployment Guide

## Local development

### Prerequisites
- Node.js 20+
- Docker + Docker Compose
- PostgreSQL 16 (or use compose)
- Redis 7 (or use compose)

### Setup
```bash
cp .env.example .env
npm install
docker compose up -d postgres redis
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev
npm run start:worker   # separate terminal
```

### Verify
```bash
curl http://localhost:3000/health
curl http://localhost:3000/health/ready
```
Open Swagger: `http://localhost:3000/docs`

## Docker deployment
```bash
cp .env.example .env
# set strong JWT secrets and production config
docker compose up -d --build postgres redis api worker
docker compose exec api npx prisma migrate deploy
```

## Python services (optional)
```bash
docker compose --profile python up -d --build python-ai python-research python-data python-media
```
Or run locally:
```bash
cd services/python-ai && pip install -r requirements.txt && uvicorn app.main:app --port 8001
```

## Production checklist
- [ ] Set strong `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`
- [ ] Change bootstrap admin password
- [ ] Use managed PostgreSQL + Redis
- [ ] Enable TLS/HTTPS at ingress
- [ ] Set strict `CORS_ORIGINS`
- [ ] Configure secret manager for provider/integration credentials
- [ ] Configure backups for Postgres and object storage
- [ ] Run sandbox workers in isolated Docker runtime
- [ ] Enable centralized logs/metrics/alerts
- [ ] Configure rate limits and WAF
- [ ] Run dependency/container security scans
- [ ] Run integration tests in staging

## Integration tests (compose)
The included `tests/integration` smoke test runs without external services. For full integration tests:
1. Start Postgres + Redis
2. Apply migrations
3. Run API
4. Execute API-level integration suite (extend in `tests/integration/`)

Example:
```bash
docker compose up -d postgres redis
npx prisma migrate deploy
npm run test:integration
```

## Observability
- Logs: pino JSON logs (stdout)
- Health: `/health`, `/health/ready`
- Audit: `AuditLog` table
- Task events: `TaskEvent` table + Socket.IO events

## Sandbox execution
Generated code must run only in isolated sandbox workers/containers with:
- CPU/memory/time limits
- no host secrets
- restricted filesystem
- network disabled by default
- audit logging
