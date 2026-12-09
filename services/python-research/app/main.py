from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional

app = FastAPI(title="JARVIS Python Research Service", version="0.1.0")


class ResearchQuery(BaseModel):
    query: str
    sources: list[str] = []
    max_results: int = 10


@app.get("/health")
def health():
    return {"status": "ok", "service": "python-research"}


@app.post("/v1/research/search")
def search(req: ResearchQuery):
    return {
        "status": "not_configured",
        "message": "No research providers configured. Connect web search/scientific APIs (e.g., SerpAPI, Semantic Scholar, PubMed) before live retrieval.",
        "query": req.query,
        "sources_requested": req.sources,
    }


@app.get("/v1/capabilities")
def capabilities():
    return {
        "capabilities": ["literature_search", "source_verification", "document_analysis", "bioinformatics_adapter"],
        "configured": False,
    }
