"""Metrics & cost accounting used by the dashboard and improvement loop."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any, Dict, List, Optional


class MetricsStore:
    def __init__(self, path: Optional[Path] = None) -> None:
        self.path = path
        self.events: List[Dict[str, Any]] = []
        self.usage: Dict[str, Dict[str, float]] = {}  # model -> {tokens, cost_usd, calls}
        if path and path.exists():
            try:
                self.events = json.loads(path.read_text(encoding="utf-8")).get("events", [])
                self.usage = json.loads(path.read_text(encoding="utf-8")).get("usage", {})
            except (OSError, json.JSONDecodeError):
                pass

    # -- events -----------------------------------------------------------
    def record(self, kind: str, **fields: Any) -> None:
        self.events.append({"ts": time.time(), "kind": kind, **fields})
        self._save()

    def record_model_usage(self, model: str, tokens: int, cost_usd: float) -> None:
        slot = self.usage.setdefault(model, {"tokens": 0.0, "cost_usd": 0.0, "calls": 0.0})
        slot["tokens"] += tokens
        slot["cost_usd"] += cost_usd
        slot["calls"] += 1
        self._save()

    # -- queries ----------------------------------------------------------
    def tasks(self, status: Optional[str] = None) -> List[Dict[str, Any]]:
        out = [e for e in self.events if e["kind"] == "task"]
        if status:
            out = [e for e in out if e.get("status") == status]
        return out

    def quality_scores(self) -> List[float]:
        return [e["score"] for e in self.events if e["kind"] == "quality" and "score" in e]

    def summary(self) -> Dict[str, Any]:
        tasks = self.tasks()
        done = [t for t in tasks if t.get("status") == "completed"]
        failed = [t for t in tasks if t.get("status") == "failed"]
        running = [t for t in tasks if t.get("status") == "running"]
        scores = self.quality_scores()
        return {
            "tasks_total": len(tasks),
            "tasks_completed": len(done),
            "tasks_failed": len(failed),
            "tasks_running": len(running),
            "quality_avg": round(sum(scores) / len(scores), 3) if scores else None,
            "quality_samples": len(scores),
            "model_usage": {
                m: {
                    "tokens": int(v["tokens"]),
                    "cost_usd": round(v["cost_usd"], 4),
                    "calls": int(v["calls"]),
                }
                for m, v in self.usage.items()
            },
            "total_cost_usd": round(sum(v["cost_usd"] for v in self.usage.values()), 4),
            "total_tokens": int(sum(v["tokens"] for v in self.usage.values())),
        }

    def _save(self) -> None:
        if not self.path:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(
            json.dumps({"events": self.events, "usage": self.usage}, ensure_ascii=False),
            encoding="utf-8",
        )
