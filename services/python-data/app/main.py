"""JARVIS Python Data Service — real data analysis from supplied data.

POST /v1/data/analyze accepts either:
  * multipart upload: a CSV or JSON file in the "file" field, plus
    optional form fields "operation" and "params" (JSON string), or
  * JSON body: {"rows": [...]} or {"csv_text": "..."} plus
    "operation" and "params".

Operations: describe (default — full report), statistics, missing,
clean, correlation, forecast. All numbers are computed from the
supplied data with pandas/numpy; nothing is fabricated.
"""
import io
import json
import math

import numpy as np
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from typing import Any, Optional

load_dotenv()

app = FastAPI(title="JARVIS Python Data Service", version="0.2.0")

MAX_ROWS = 100_000
MAX_FILE_BYTES = 10 * 1024 * 1024


def _clean_jsonable(value: Any) -> Any:
    """Make pandas/numpy values JSON-safe (NaN -> None, numpy -> python)."""
    if value is None:
        return None
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        return float(value)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if isinstance(value, dict):
        return {str(k): _clean_jsonable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_clean_jsonable(v) for v in value]
    return value


def _load_frame_from_bytes(raw: bytes, filename: str) -> pd.DataFrame:
    if len(raw) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=413,
            detail={
                "status": "error",
                "message": f"File exceeds the {MAX_FILE_BYTES // (1024 * 1024)} MB limit.",
            },
        )
    name = (filename or "").lower()
    try:
        if name.endswith(".json"):
            return pd.read_json(io.BytesIO(raw))
        # Default: CSV (also handles .csv and unknown extensions).
        return pd.read_csv(io.BytesIO(raw))
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail={
                "status": "error",
                "message": f"Could not parse uploaded file as CSV/JSON: {e}",
            },
        )


def _load_frame(body: Optional[dict]) -> pd.DataFrame:
    body = body or {}
    if body.get("rows") is not None:
        rows = body["rows"]
        if not isinstance(rows, list) or not rows:
            raise HTTPException(
                status_code=400,
                detail={"status": "error", "message": "'rows' must be a non-empty list of objects."},
            )
        df = pd.DataFrame(rows)
    elif body.get("csv_text"):
        try:
            df = pd.read_csv(io.StringIO(body["csv_text"]))
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail={"status": "error", "message": f"Could not parse csv_text: {e}"},
            )
    else:
        raise HTTPException(
            status_code=400,
            detail={
                "status": "error",
                "message": "No data supplied. Provide 'rows' (list of objects), "
                "'csv_text', or upload a CSV/JSON file.",
            },
        )
    if len(df) > MAX_ROWS:
        raise HTTPException(
            status_code=413,
            detail={"status": "error", "message": f"Dataset exceeds {MAX_ROWS} rows."},
        )
    if df.empty or len(df.columns) == 0:
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": "Dataset is empty."},
        )
    return df


def _numeric(df: pd.DataFrame) -> pd.DataFrame:
    return df.select_dtypes(include=[np.number])


def _describe(df: pd.DataFrame) -> dict:
    num = _numeric(df)
    stats: dict[str, Any] = {}
    for col in num.columns:
        s = num[col].dropna()
        stats[col] = {
            "count": int(s.count()),
            "mean": float(s.mean()) if len(s) else None,
            "median": float(s.median()) if len(s) else None,
            "std": float(s.std(ddof=1)) if len(s) > 1 else None,
            "min": float(s.min()) if len(s) else None,
            "max": float(s.max()) if len(s) else None,
            "q25": float(s.quantile(0.25)) if len(s) else None,
            "q75": float(s.quantile(0.75)) if len(s) else None,
        }
    return {
        "rows": int(len(df)),
        "columns": list(df.columns),
        "dtypes": {c: str(t) for c, t in df.dtypes.items()},
        "numeric_columns": list(num.columns),
        "statistics": stats,
    }


def _missing(df: pd.DataFrame) -> dict:
    total = len(df)
    report = {}
    for col in df.columns:
        n = int(df[col].isna().sum())
        report[col] = {
            "missing": n,
            "missing_pct": round(100.0 * n / total, 2) if total else 0.0,
        }
    return {
        "rows": total,
        "total_missing_cells": int(df.isna().sum().sum()),
        "columns": report,
    }


def _clean(df: pd.DataFrame, params: dict[str, Any]) -> dict:
    strategy = str(params.get("strategy", "drop")).lower()
    before_rows, before_missing = int(len(df)), int(df.isna().sum().sum())
    if strategy == "drop":
        cleaned = df.dropna()
        applied = "dropped rows containing any missing value"
    elif strategy in ("fill_mean", "fill_median", "fill_value"):
        cleaned = df.copy()
        num = _numeric(cleaned)
        if strategy == "fill_mean":
            cleaned[num.columns] = num.fillna(num.mean(numeric_only=True))
            applied = "filled numeric missing values with column mean"
        elif strategy == "fill_median":
            cleaned[num.columns] = num.fillna(num.median(numeric_only=True))
            applied = "filled numeric missing values with column median"
        else:
            value = params.get("value", 0)
            cleaned = cleaned.fillna(value)
            applied = f"filled missing values with {value!r}"
    else:
        raise HTTPException(
            status_code=400,
            detail={
                "status": "error",
                "message": f"Unknown clean strategy '{strategy}'. "
                "Use drop, fill_mean, fill_median, or fill_value.",
            },
        )
    return {
        "strategy": strategy,
        "applied": applied,
        "rows_before": before_rows,
        "rows_after": int(len(cleaned)),
        "missing_cells_before": before_missing,
        "missing_cells_after": int(cleaned.isna().sum().sum()),
        "cleaned_rows": _clean_jsonable(
            cleaned.head(int(params.get("preview_rows", 10))).to_dict(orient="records")
        ),
    }


def _correlation(df: pd.DataFrame) -> dict:
    num = _numeric(df)
    if len(num.columns) < 2:
        return {
            "message": "Need at least two numeric columns for a correlation matrix.",
            "numeric_columns": list(num.columns),
            "matrix": {},
        }
    corr = num.corr(numeric_only=True)
    return {
        "numeric_columns": list(num.columns),
        "matrix": _clean_jsonable(corr.to_dict()),
    }


def _forecast(df: pd.DataFrame, params: dict[str, Any]) -> dict:
    target = params.get("column") or params.get("target")
    num = _numeric(df)
    if target is None:
        if len(num.columns) == 0:
            raise HTTPException(
                status_code=400,
                detail={"status": "error", "message": "No numeric column to forecast. Pass params.column."},
            )
        target = num.columns[-1]
    if target not in df.columns:
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": f"Column '{target}' not found."},
        )
    periods = int(params.get("periods", 3))
    if periods < 1 or periods > 100:
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": "params.periods must be between 1 and 100."},
        )
    x_col = params.get("x_column")
    if x_col:
        if x_col not in df.columns:
            raise HTTPException(
                status_code=400,
                detail={"status": "error", "message": f"Column '{x_col}' not found."},
            )
        x = pd.to_numeric(df[x_col], errors="coerce").to_numpy(dtype=float)
    else:
        x = np.arange(len(df), dtype=float)
    y = pd.to_numeric(df[target], errors="coerce").to_numpy(dtype=float)
    mask = np.isfinite(x) & np.isfinite(y)
    x, y = x[mask], y[mask]
    if len(y) < 2:
        raise HTTPException(
            status_code=400,
            detail={"status": "error", "message": "Need at least 2 finite observations to fit a trend."},
        )
    slope, intercept = np.polyfit(x, y, 1)
    fitted = slope * x + intercept
    ss_res = float(np.sum((y - fitted) ** 2))
    ss_tot = float(np.sum((y - np.mean(y)) ** 2))
    r2 = 1.0 - ss_res / ss_tot if ss_tot > 0 else 0.0
    uniq = np.unique(x)
    step = float(np.median(np.diff(np.sort(uniq)))) if len(uniq) > 1 else 1.0
    if step <= 0 or not math.isfinite(step):
        step = 1.0
    future_x = [float(x.max() + step * (i + 1)) for i in range(periods)]
    future_y = [float(slope * fx + intercept) for fx in future_x]
    return {
        "method": "ordinary least squares linear trend (numpy.polyfit, degree 1) "
        "on the target column against row index (or params.x_column)",
        "column": target,
        "x_column": x_col,
        "n_observations": int(len(y)),
        "slope": float(slope),
        "intercept": float(intercept),
        "r_squared": float(r2),
        "periods": periods,
        "future_x": future_x,
        "forecast": future_y,
    }


OPERATIONS = {"describe", "statistics", "missing", "clean", "correlation", "forecast"}


def _run(df: pd.DataFrame, operation: str, params: dict[str, Any]) -> dict:
    op = operation.lower()
    if op not in OPERATIONS:
        raise HTTPException(
            status_code=400,
            detail={
                "status": "error",
                "message": f"Unknown operation '{operation}'. "
                f"Use one of: {sorted(OPERATIONS)}.",
            },
        )
    if op in ("describe", "statistics"):
        result = _describe(df)
        result["missing"] = _missing(df)
        result["correlation"] = _correlation(df)
        return result
    if op == "missing":
        return _missing(df)
    if op == "clean":
        return _clean(df, params)
    if op == "correlation":
        return _correlation(df)
    return _forecast(df, params)


@app.get("/health")
def health():
    return {"status": "ok", "service": "python-data"}


@app.get("/v1/capabilities")
def capabilities():
    return {
        "capabilities": [
            "data_cleaning",
            "statistics",
            "correlation",
            "forecasting",
        ],
        "configured": True,
        "operations": sorted(OPERATIONS),
        "input": "multipart CSV/JSON file upload, or JSON body with 'rows' or 'csv_text'",
        "note": "All analysis is computed locally from the supplied data "
        "with pandas/numpy; no external service or key is needed.",
    }


@app.post("/v1/data/analyze")
async def analyze(
    request: Request,
    file: Optional[UploadFile] = File(default=None),
    operation: Optional[str] = Form(default=None),
    params: Optional[str] = Form(default=None),
):
    content_type = request.headers.get("content-type", "")
    if "multipart/form-data" in content_type:
        if file is None:
            raise HTTPException(
                status_code=400,
                detail={"status": "error", "message": "No file uploaded in 'file' field."},
            )
        raw = await file.read()
        df = _load_frame_from_bytes(raw, file.filename or "")
        op = operation or "describe"
        parsed_params: dict[str, Any] = {}
        if params:
            try:
                parsed_params = json.loads(params)
            except json.JSONDecodeError as e:
                raise HTTPException(
                    status_code=400,
                    detail={"status": "error", "message": f"params is not valid JSON: {e}"},
                )
        result = _run(df, op, parsed_params)
    else:
        try:
            body = await request.json()
        except Exception:
            body = {}
        if not isinstance(body, dict):
            raise HTTPException(
                status_code=400,
                detail={"status": "error", "message": "Request body must be a JSON object."},
            )
        df = _load_frame(body)
        op = str(body.get("operation", "describe"))
        result = _run(df, op, body.get("params") or {})
    return {"status": "ok", "operation": op, **result}
