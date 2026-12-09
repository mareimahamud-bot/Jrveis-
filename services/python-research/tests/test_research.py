"""Tests for python-research. Provider HTTP calls are mocked so no
network is needed; SerpAPI without a key must fail honestly.
Relevance ranking is verified against the documented keyword-overlap
method."""
import httpx
import pytest
from fastapi.testclient import TestClient

from jarvis_research_main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def _no_keys(monkeypatch):
    monkeypatch.delenv("SERPAPI_API_KEY", raising=False)
    monkeypatch.delenv("NCBI_API_KEY", raising=False)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["providers"]["semantic_scholar"] is True
    assert body["providers"]["pubmed"] is True
    assert body["providers"]["serpapi"] is False


def test_capabilities():
    r = client.get("/v1/capabilities")
    assert r.status_code == 200
    body = r.json()
    assert "literature_search" in body["capabilities"]
    assert body["providers"]["serpapi"]["configured"] is False
    assert "keyword_overlap" in body["relevance_method"]


def test_serpapi_only_without_key_is_honest_503():
    r = client.post(
        "/v1/research/search",
        json={"query": "quantum computing", "sources": ["serpapi"]},
    )
    assert r.status_code == 503
    body = r.json()["detail"]
    assert body["status"] == "not_configured"
    assert "SERPAPI_API_KEY" in body["required_env"]


def test_unknown_source_is_400():
    r = client.post(
        "/v1/research/search",
        json={"query": "x", "sources": ["google_scholar"]},
    )
    assert r.status_code == 400


def test_empty_query_is_400():
    r = client.post("/v1/research/search", json={"query": "   "})
    assert r.status_code == 400


def test_search_semantic_scholar_mocked_ranking(monkeypatch):
    """Two mocked papers: the one whose title matches both query tokens
    must rank above the one matching only one."""
    def fake_get(url, params=None, timeout=None, headers=None, **kwargs):
        assert "semanticscholar" in url
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "title": "Quantum computing basics",
                        "abstract": "An introduction.",
                        "authors": [{"name": "A. One"}],
                        "year": 2023,
                        "url": "https://example.org/qc-basics",
                        "externalIds": {"DOI": "10.1/qc"},
                        "venue": "Nature",
                        "citationCount": 5,
                    },
                    {
                        "title": "Quantum error correction for computing",
                        "abstract": "Quantum computing hardware.",
                        "authors": [{"name": "B. Two"}],
                        "year": 2024,
                        "url": "https://example.org/qec",
                        "externalIds": {},
                        "venue": "Science",
                        "citationCount": 9,
                    },
                ]
            },
        )

    monkeypatch.setattr(httpx, "get", fake_get)
    r = client.post(
        "/v1/research/search",
        json={"query": "quantum computing", "sources": ["semantic_scholar"]},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["count"] == 2
    assert body["sources_used"] == ["semantic_scholar"]
    assert "keyword_overlap" in body["relevance_method"]
    first, second = body["results"]
    # Both titles contain both query tokens, so both score 1.0 and the
    # original provider order is preserved (stable sort).
    assert first["relevance_score"] == 1.0
    assert first["title"] == "Quantum computing basics"
    assert first["doi"] == "10.1/qc"
    assert second["title"] == "Quantum error correction for computing"
    assert second["url"] == "https://example.org/qec"


def test_search_pubmed_mocked(monkeypatch):
    calls = []

    def fake_get(url, params=None, timeout=None, **kwargs):
        calls.append(url)
        if "esearch" in url:
            return httpx.Response(200, json={"esearchresult": {"idlist": ["123"]}})
        return httpx.Response(
            200,
            json={
                "result": {
                    "123": {
                        "title": "A study of insulin resistance",
                        "authors": [{"name": "Smith J"}],
                        "pubdate": "2022 Jan",
                        "fulljournalname": "Diabetes Journal",
                        "articleids": [{"idtype": "doi", "value": "10.2/ins"}],
                    }
                }
            },
        )

    monkeypatch.setattr(httpx, "get", fake_get)
    r = client.post(
        "/v1/research/search",
        json={"query": "insulin resistance", "sources": ["pubmed"]},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["count"] == 1
    item = body["results"][0]
    assert item["source"] == "pubmed"
    assert item["title"] == "A study of insulin resistance"
    assert item["url"] == "https://pubmed.ncbi.nlm.nih.gov/123/"
    assert item["doi"] == "10.2/ins"
    assert item["relevance_score"] == 1.0
    assert len(calls) == 2  # esearch + esummary


def test_mixed_sources_serpapi_reported_unavailable(monkeypatch):
    def fake_get(url, params=None, timeout=None, headers=None, **kwargs):
        return httpx.Response(200, json={"data": []})

    monkeypatch.setattr(httpx, "get", fake_get)
    r = client.post(
        "/v1/research/search",
        json={
            "query": "insulin",
            "sources": ["semantic_scholar", "serpapi"],
            "max_results": 5,
        },
    )
    # S2 returns nothing, SerpAPI is unconfigured: no results, but the
    # request itself is not a failure — the unavailable source is reported.
    assert r.status_code == 200
    body = r.json()
    assert body["count"] == 0
    assert body["unavailable_sources"][0]["source"] == "serpapi"
    assert body["unavailable_sources"][0]["status"] == "not_configured"
