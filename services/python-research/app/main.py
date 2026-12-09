"""JARVIS Python Research Service — real retrieval, no keys needed
for the scientific sources.

Providers:
  * semantic_scholar — Semantic Scholar Graph API, no key.
  * pubmed — NCBI E-utilities (esearch + esummary), no key;
    NCBI_API_KEY (and optionally NCBI_EMAIL) raises rate limits.
  * serpapi — SerpAPI web search; requires SERPAPI_API_KEY.

POST /v1/research/search returns real papers/results with titles,
links and sources, ranked by a transparent relevance score:
keyword overlap = fraction of query tokens appearing in the
title + snippet/abstract. The method is stated in every response.
If a requested provider is not configured, it is reported in
"unavailable_sources" instead of failing the whole request — unless
no requested provider is usable at all, in which case HTTP 503
not_configured is returned. Nothing is fabricated.
"""
import os
import re

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import Any, Optional

load_dotenv()

# httpx 0.29 crashes (InvalidURL) while parsing NO_PROXY entries that are
# bracketed IPv6 literals such as "[::1]". Strip those at import time,
# before any httpx.Client is created; plain host entries are kept.
for _var in ("NO_PROXY", "no_proxy"):
    _val = os.environ.get(_var)
    if _val:
        os.environ[_var] = ",".join(
            e for e in _val.split(",") if not e.strip().startswith("[")
        )

app = FastAPI(title="JARVIS Python Research Service", version="0.2.0")

HTTP_TIMEOUT = 15.0
S2_BASE = "https://api.semanticscholar.org/graph/v1"
NCBI_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
SERPAPI_BASE = "https://serpapi.com/search.json"

ALL_SOURCES = ["semantic_scholar", "pubmed", "serpapi"]

RELEVANCE_METHOD = (
    "keyword_overlap: fraction of distinct query tokens found in the "
    "lowercased title + snippet/abstract; ties broken by provider order "
    "(semantic_scholar, pubmed, serpapi)"
)


def _tokens(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def _relevance(query_tokens: set[str], text: str) -> float:
    if not query_tokens:
        return 0.0
    hay = _tokens(text)
    return round(len(query_tokens & hay) / len(query_tokens), 3)


def _serpapi_configured() -> bool:
    return bool(os.environ.get("SERPAPI_API_KEY"))


class ResearchQuery(BaseModel):
    query: str
    sources: list[str] = []
    max_results: int = Field(default=10, ge=1, le=50)


class _ProviderError(Exception):
    def __init__(self, source: str, message: str):
        super().__init__(message)
        self.source = source
        self.message = message


def _search_semantic_scholar(query: str, limit: int) -> list[dict]:
    try:
        r = httpx.get(
            f"{S2_BASE}/paper/search",
            params={
                "query": query,
                "limit": limit,
                "fields": "title,abstract,authors,year,url,externalIds,venue,citationCount",
            },
            timeout=HTTP_TIMEOUT,
            headers={"User-Agent": "jarvis-ai-os-research/0.2"},
        )
    except httpx.RequestError as e:
        raise _ProviderError("semantic_scholar", f"Request failed: {e}")
    if r.status_code != 200:
        raise _ProviderError(
            "semantic_scholar", f"Semantic Scholar returned HTTP {r.status_code}: {r.text[:300]}"
        )
    out = []
    for paper in r.json().get("data", []):
        authors = ", ".join(
            a.get("name", "") for a in (paper.get("authors") or []) if a.get("name")
        )
        ext = paper.get("externalIds") or {}
        doi = ext.get("DOI")
        out.append(
            {
                "title": paper.get("title"),
                "url": paper.get("url") or (f"https://doi.org/{doi}" if doi else None),
                "source": "semantic_scholar",
                "snippet": paper.get("abstract"),
                "authors": authors or None,
                "year": paper.get("year"),
                "venue": paper.get("venue"),
                "citation_count": paper.get("citationCount"),
                "doi": doi,
            }
        )
    return out


def _search_pubmed(query: str, limit: int) -> list[dict]:
    api_key = os.environ.get("NCBI_API_KEY")
    params: dict[str, Any] = {
        "db": "pubmed",
        "term": query,
        "retmax": limit,
        "retmode": "json",
    }
    if api_key:
        params["api_key"] = api_key
    try:
        r = httpx.get(f"{NCBI_BASE}/esearch.fcgi", params=params, timeout=HTTP_TIMEOUT)
    except httpx.RequestError as e:
        raise _ProviderError("pubmed", f"Request failed: {e}")
    if r.status_code != 200:
        raise _ProviderError("pubmed", f"NCBI esearch returned HTTP {r.status_code}: {r.text[:300]}")
    ids = r.json().get("esearchresult", {}).get("idlist", [])
    if not ids:
        return []
    summary_params: dict[str, Any] = {
        "db": "pubmed",
        "id": ",".join(ids),
        "retmode": "json",
    }
    if api_key:
        summary_params["api_key"] = api_key
    try:
        r2 = httpx.get(f"{NCBI_BASE}/esummary.fcgi", params=summary_params, timeout=HTTP_TIMEOUT)
    except httpx.RequestError as e:
        raise _ProviderError("pubmed", f"Request failed: {e}")
    if r2.status_code != 200:
        raise _ProviderError("pubmed", f"NCBI esummary returned HTTP {r2.status_code}: {r2.text[:300]}")
    out = []
    result = r2.json().get("result", {})
    for pmid in ids:
        item = result.get(pmid) or {}
        authors = ", ".join(
            a.get("name", "") for a in (item.get("authors") or []) if a.get("name")
        )
        doi = None
        for aid in item.get("articleids") or []:
            if aid.get("idtype") == "doi":
                doi = aid.get("value")
        out.append(
            {
                "title": item.get("title"),
                "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                "source": "pubmed",
                "snippet": None,
                "authors": authors or None,
                "year": (item.get("pubdate") or "")[:4] or None,
                "venue": item.get("fulljournalname"),
                "pmid": pmid,
                "doi": doi,
            }
        )
    return out


def _search_serpapi(query: str, limit: int) -> list[dict]:
    api_key = os.environ.get("SERPAPI_API_KEY")
    if not api_key:
        raise _ProviderError(
            "serpapi", "SERPAPI_API_KEY is not set."
        )
    try:
        r = httpx.get(
            SERPAPI_BASE,
            params={"q": query, "api_key": api_key, "num": limit, "engine": "google"},
            timeout=HTTP_TIMEOUT,
        )
    except httpx.RequestError as e:
        raise _ProviderError("serpapi", f"Request failed: {e}")
    if r.status_code != 200:
        raise _ProviderError("serpapi", f"SerpAPI returned HTTP {r.status_code}: {r.text[:300]}")
    out = []
    for item in r.json().get("organic_results", []):
        out.append(
            {
                "title": item.get("title"),
                "url": item.get("link"),
                "source": "serpapi",
                "snippet": item.get("snippet"),
                "displayed_link": item.get("displayed_link"),
            }
        )
    return out


_SEARCHERS = {
    "semantic_scholar": _search_semantic_scholar,
    "pubmed": _search_pubmed,
    "serpapi": _search_serpapi,
}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "python-research",
        "providers": {
            "semantic_scholar": True,
            "pubmed": True,
            "serpapi": _serpapi_configured(),
        },
    }


@app.get("/v1/capabilities")
def capabilities():
    return {
        "capabilities": ["literature_search", "web_search"],
        "configured": True,
        "providers": {
            "semantic_scholar": {
                "configured": True,
                "note": "No API key needed.",
            },
            "pubmed": {
                "configured": True,
                "note": "No API key needed; NCBI_API_KEY raises rate limits.",
                "api_key_set": bool(os.environ.get("NCBI_API_KEY")),
            },
            "serpapi": {
                "configured": _serpapi_configured(),
                "required_env": ["SERPAPI_API_KEY"],
            },
        },
        "relevance_method": RELEVANCE_METHOD,
    }


@app.post("/v1/research/search")
def search(req: ResearchQuery):
    if not req.query.strip():
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": "query must not be empty."},
        )
    requested = req.sources or ["semantic_scholar", "pubmed"]
    unknown = [s for s in requested if s not in ALL_SOURCES]
    if unknown:
        raise HTTPException(
            status_code=400,
            detail={
                "status": "error",
                "message": f"Unknown source(s): {unknown}. Known sources: {ALL_SOURCES}.",
            },
        )
    per_source = max(1, req.max_results // len(requested))
    results: list[dict] = []
    unavailable: list[dict] = []
    errors: list[dict] = []
    queried_ok = False  # at least one provider answered (even with 0 items)
    query_tokens = _tokens(req.query)
    for source in requested:
        if source == "serpapi" and not _serpapi_configured():
            unavailable.append(
                {
                    "source": source,
                    "status": "not_configured",
                    "message": "SERPAPI_API_KEY is not set.",
                    "required_env": ["SERPAPI_API_KEY"],
                }
            )
            continue
        try:
            items = _SEARCHERS[source](req.query, per_source)
        except _ProviderError as e:
            errors.append({"source": e.source, "message": e.message})
            continue
        queried_ok = True
        for item in items:
            text = f"{item.get('title') or ''} {item.get('snippet') or ''}"
            item["relevance_score"] = _relevance(query_tokens, text)
            item["relevance_method"] = "keyword_overlap"
            results.append(item)
    if not results and not queried_ok:
        # No provider could be queried at all: honest failure, not an
        # empty result set.
        if unavailable and not errors:
            raise HTTPException(
                status_code=503,
                detail={
                    "status": "not_configured",
                    "message": "None of the requested sources is configured.",
                    "unavailable_sources": unavailable,
                    "required_env": ["SERPAPI_API_KEY"],
                },
            )
        if errors:
            raise HTTPException(
                status_code=502,
                detail={
                    "status": "provider_error",
                    "message": "All requested providers failed.",
                    "provider_errors": errors,
                    "unavailable_sources": unavailable,
                },
            )
    # Rank by relevance score, ties broken by provider order.
    order = {s: i for i, s in enumerate(ALL_SOURCES)}
    results.sort(key=lambda r: (-r["relevance_score"], order.get(r["source"], 99)))
    results = results[: req.max_results]
    return {
        "status": "ok",
        "query": req.query,
        "sources_requested": requested,
        "sources_used": sorted({r["source"] for r in results}),
        "unavailable_sources": unavailable,
        "provider_errors": errors,
        "relevance_method": RELEVANCE_METHOD,
        "count": len(results),
        "results": results,
    }
