# GERVIZ AI Engine (Python service)

Integrated 2026-12-20 from user-uploaded `gerviz-ai-engine` as a core JRVEIS Python service at `services/gerviz-ai-engine/`, alongside the existing `python-ai`, `python-data`, `python-media`, and `python-research` services.

## What it is
- Autonomous AI engineering & self-improvement engine: 40 specialized agents catalog, orchestration (planner/router/executor/capabilities), model router/providers, quality evaluator, security approvals/permissions, knowledge + metrics stores, tools, services registry, self-improvement loop, and a FastAPI dashboard (`gerviz/dashboard/`).
- Core engine is stdlib-only; dashboard needs `fastapi` + `uvicorn` (see `services/gerviz-ai-engine/requirements.txt`).
- API keys are read from environment at runtime by provider code; no keys are stored in this repo. Keys are added by the user from the Android UI / environment, with model/quota preflight before execution.

## Run
```bash
cd services/gerviz-ai-engine
pip install -r requirements.txt
python -m gerviz.main   # see README.md in the service for CLI/dashboard options
```

## Tests
```bash
cd services/gerviz-ai-engine
pip install pytest httpx fastapi uvicorn
python -m pytest tests -q
```
Verified 2026-12-20: **75 passed**.

## Relationship to JRVEIS
- Complements the TypeScript backend (550-agent registry incl. 50 innovation agents INN-01..50) and Android client (`android/`).
- Not yet wired into docker-compose / deployment; run as a standalone service until a host is chosen. Do not claim live deployment.
