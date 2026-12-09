"""Tests for python-data. All numbers are computed from small inline
datasets, so expected values are hand-checked. No network, no keys."""
import pytest
from fastapi.testclient import TestClient

from jarvis_data_main import app

client = TestClient(app)

ROWS = [
    {"x": 1, "y": 2.0, "label": "a"},
    {"x": 2, "y": 4.0, "label": "b"},
    {"x": 3, "y": None, "label": "c"},
    {"x": 4, "y": 8.0, "label": "d"},
]

CSV = "x,y\n1,2\n2,4\n3,\n4,8\n"


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "service": "python-data"}


def test_capabilities_lists_real_capabilities():
    r = client.get("/v1/capabilities")
    assert r.status_code == 200
    caps = r.json()["capabilities"]
    for expected in ("data_cleaning", "statistics", "forecasting"):
        assert expected in caps


def test_describe_computes_real_statistics():
    r = client.post("/v1/data/analyze", json={"operation": "describe", "rows": ROWS})
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["rows"] == 4
    assert body["statistics"]["x"]["mean"] == 2.5
    assert body["statistics"]["x"]["min"] == 1
    assert body["statistics"]["x"]["max"] == 4
    # y has one missing value: mean of 2, 4, 8
    assert body["statistics"]["y"]["mean"] == pytest.approx(14 / 3)
    assert body["statistics"]["y"]["count"] == 3
    # missing report is included in describe
    assert body["missing"]["columns"]["y"]["missing"] == 1
    assert body["missing"]["columns"]["x"]["missing"] == 0


def test_missing_report():
    r = client.post("/v1/data/analyze", json={"operation": "missing", "rows": ROWS})
    assert r.status_code == 200
    body = r.json()
    assert body["total_missing_cells"] == 1
    assert body["columns"]["y"]["missing_pct"] == 25.0


def test_correlation_is_real():
    rows = [{"a": v, "b": v * 2} for v in range(1, 6)]
    r = client.post("/v1/data/analyze", json={"operation": "correlation", "rows": rows})
    assert r.status_code == 200
    assert r.json()["matrix"]["a"]["b"] == pytest.approx(1.0)


def test_clean_drop_removes_incomplete_rows():
    r = client.post(
        "/v1/data/analyze",
        json={"operation": "clean", "rows": ROWS, "params": {"strategy": "drop"}},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["rows_before"] == 4
    assert body["rows_after"] == 3
    assert body["missing_cells_after"] == 0


def test_clean_fill_mean_uses_column_mean():
    r = client.post(
        "/v1/data/analyze",
        json={"operation": "clean", "rows": ROWS, "params": {"strategy": "fill_mean"}},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["rows_after"] == 4
    assert body["missing_cells_after"] == 0
    filled = [row for row in body["cleaned_rows"] if row["x"] == 3][0]
    assert filled["y"] == pytest.approx(14 / 3)


def test_forecast_linear_trend():
    rows = [{"t": i, "v": 10 + 2 * i} for i in range(5)]  # perfect line
    r = client.post(
        "/v1/data/analyze",
        json={
            "operation": "forecast",
            "rows": rows,
            "params": {"column": "v", "x_column": "t", "periods": 2},
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert body["slope"] == pytest.approx(2.0)
    assert body["intercept"] == pytest.approx(10.0)
    assert body["r_squared"] == pytest.approx(1.0)
    assert body["forecast"] == pytest.approx([20.0, 22.0])


def test_csv_upload():
    r = client.post(
        "/v1/data/analyze",
        files={"file": ("data.csv", CSV, "text/csv")},
        data={"operation": "describe"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["rows"] == 4
    assert body["statistics"]["x"]["mean"] == 2.5


def test_no_data_is_honest_400():
    r = client.post("/v1/data/analyze", json={"operation": "describe"})
    assert r.status_code == 400
    assert "No data supplied" in r.json()["detail"]["message"]


def test_unknown_operation_is_400():
    r = client.post("/v1/data/analyze", json={"operation": "teleport", "rows": ROWS})
    assert r.status_code == 400
