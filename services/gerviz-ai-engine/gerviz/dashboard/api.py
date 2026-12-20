"""Administrator dashboard (section 11) — thin FastAPI layer over the engine.

Run with:  python -m gerviz.main --serve  (or uvicorn gerviz.dashboard.api:app)
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from ..engine import GervizEngine

_STATIC = Path(__file__).parent / "static"

_engine: Optional[GervizEngine] = None


# NOTE: these must live at module level (not inside create_app) — with
# `from __future__ import annotations` FastAPI resolves string annotations
# against module globals only.
class RequestIn(BaseModel):
    request: str
    customer_id: str = "anonymous"


class DecisionIn(BaseModel):
    approved: bool
    decided_by: str = "owner"


def get_engine() -> GervizEngine:
    global _engine
    if _engine is None:
        _engine = GervizEngine()
    return _engine


def create_app(engine: Optional[GervizEngine] = None) -> FastAPI:
    global _engine
    if engine is not None:
        _engine = engine

    app = FastAPI(title="Gerviz Admin Dashboard", version="0.1.0")

    # -- pages ------------------------------------------------------------
    @app.get("/", include_in_schema=False)
    def index():
        return FileResponse(_STATIC / "index.html")

    @app.get("/health")
    def health_root():
        from datetime import datetime, timezone
        return {"status": "ok", "service": "gerviz-ai-engine", "timestamp": datetime.now(timezone.utc).isoformat()}

    # -- data -------------------------------------------------------------
    @app.get("/api/agents")
    def agents() -> Dict[str, Any]:
        eng = get_engine()
        return {"stats": eng.agents.stats(), "agents": [a.to_dict() for a in eng.agents.all()]}

    @app.post("/api/agents/{agent_id}/status")
    def set_agent_status(agent_id: str, active: bool) -> Dict[str, Any]:
        eng = get_engine()
        try:
            (eng.agents.activate if active else eng.agents.deactivate)(agent_id)
        except KeyError as exc:
            raise HTTPException(404, str(exc))
        return {"id": agent_id, "status": eng.agents.get(agent_id).status}

    @app.get("/api/tasks")
    def tasks() -> Dict[str, Any]:
        return {"tasks": get_engine().metrics.tasks()}

    @app.post("/api/tasks")
    def run_task(payload: RequestIn) -> Dict[str, Any]:
        ctx = get_engine().handle_request(payload.request, customer_id=payload.customer_id)
        return ctx.to_dict()

    @app.get("/api/services")
    def services() -> Dict[str, Any]:
        return {"services": [s.to_dict() for s in get_engine().services.all()]}

    @app.get("/api/services/discover")
    def discover(q: str = "") -> Dict[str, Any]:
        return {"results": get_engine().discover_service(q)}

    @app.get("/api/metrics")
    def metrics() -> Dict[str, Any]:
        return get_engine().dashboard()["metrics"]

    @app.get("/api/quality")
    def quality() -> Dict[str, Any]:
        return get_engine().dashboard()["quality"]

    @app.get("/api/tools")
    def tools() -> Dict[str, Any]:
        return get_engine().dashboard()["tools"]

    @app.get("/api/approvals")
    def approvals() -> Dict[str, Any]:
        eng = get_engine()
        return {
            "pending": [r.to_dict() for r in eng.gate.requests if r.status == "pending"],
            "all": [r.to_dict() for r in eng.gate.requests],
        }

    @app.post("/api/approvals/{request_id}")
    def decide(request_id: str, payload: DecisionIn) -> Dict[str, Any]:
        eng = get_engine()
        try:
            req = eng.gate.decide(request_id, payload.approved, payload.decided_by)
        except KeyError:
            raise HTTPException(404, "approval request not found")
        except RuntimeError as exc:
            raise HTTPException(409, str(exc))
        return req.to_dict()

    @app.post("/api/improvement/cycle")
    def improvement_cycle() -> Dict[str, Any]:
        return get_engine().run_improvement_cycle()

    @app.get("/api/dashboard")
    def dashboard() -> Dict[str, Any]:
        return get_engine().dashboard()

    @app.get("/api/audit")
    def audit() -> Dict[str, Any]:
        return {"audit": get_engine().gate.audit_log[-100:]}

    @app.get("/api/health")
    def health() -> Dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
