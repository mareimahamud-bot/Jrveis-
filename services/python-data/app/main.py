from fastapi import FastAPI
from pydantic import BaseModel
from typing import Any, Optional

app = FastAPI(title="JARVIS Python Data Service", version="0.1.0")


class AnalysisRequest(BaseModel):
    operation: str
    dataset_ref: Optional[str] = None
    params: dict[str, Any] = {}


@app.get("/health")
def health():
    return {"status": "ok", "service": "python-data"}


@app.post("/v1/data/analyze")
def analyze(req: AnalysisRequest):
    return {
        "status": "not_configured",
        "message": "Data analysis execution requires a dataset reference and configured runtime. No fabricated analysis was produced.",
        "operation": req.operation,
    }


@app.get("/v1/capabilities")
def capabilities():
    return {
        "capabilities": ["data_cleaning", "statistics", "visualization", "ml_evaluation", "forecasting"],
        "configured": False,
    }
