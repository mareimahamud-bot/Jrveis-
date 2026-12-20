"""Dynamic Service Registry (section 5 of the master prompt).

Automatically maintains, for every service (existing or newly developed):
name, description, version, required agents, required tools, API
integrations, dependencies, permissions, test results and availability
status.  Services become discoverable through :meth:`discover`.
"""

from __future__ import annotations

import json
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional

# lifecycle
STATUSES = [
    "proposed",        # gap detected, proposal opened
    "developing",      # agents are building it
    "testing",         # automated tests running
    "validated",       # tests + security/performance checks passed
    "pending_approval",# waiting for owner approval (safety policy)
    "available",       # live and discoverable by customers
    "rejected",        # owner rejected or infeasible
]

TRANSITIONS: Dict[str, List[str]] = {
    "proposed": ["developing", "rejected"],
    "developing": ["testing", "rejected"],
    "testing": ["validated", "developing"],
    "validated": ["pending_approval", "rejected"],
    "pending_approval": ["available", "rejected"],
    "available": ["rejected"],
    "rejected": [],
}


@dataclass
class ServiceRecord:
    id: str
    name: str
    description: str
    version: str = "0.1.0"
    status: str = "proposed"
    required_agents: List[str] = field(default_factory=list)
    required_tools: List[str] = field(default_factory=list)
    api_integrations: List[str] = field(default_factory=list)
    dependencies: List[str] = field(default_factory=list)
    permissions: List[str] = field(default_factory=lambda: ["read"])
    test_results: Dict[str, Any] = field(default_factory=dict)
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)
    history: List[Dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "version": self.version,
            "status": self.status,
            "required_agents": self.required_agents,
            "required_tools": self.required_tools,
            "api_integrations": self.api_integrations,
            "dependencies": self.dependencies,
            "permissions": self.permissions,
            "test_results": self.test_results,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "history": self.history,
        }


class ServiceRegistry:
    def __init__(self, path: Optional[Path] = None) -> None:
        self.path = path
        self._services: Dict[str, ServiceRecord] = {}
        if path and path.exists():
            self._load()

    # -- lifecycle --------------------------------------------------------
    def register(
        self,
        name: str,
        description: str,
        required_agents: Optional[List[str]] = None,
        required_tools: Optional[List[str]] = None,
        api_integrations: Optional[List[str]] = None,
        dependencies: Optional[List[str]] = None,
        permissions: Optional[List[str]] = None,
        version: str = "0.1.0",
    ) -> ServiceRecord:
        sid = "svc-" + uuid.uuid4().hex[:10]
        rec = ServiceRecord(
            id=sid,
            name=name,
            description=description,
            version=version,
            required_agents=required_agents or [],
            required_tools=required_tools or [],
            api_integrations=api_integrations or [],
            dependencies=dependencies or [],
            permissions=permissions or ["read"],
        )
        rec.history.append({"ts": time.time(), "event": "registered", "status": rec.status})
        self._services[sid] = rec
        self._save()
        return rec

    def transition(self, service_id: str, to_status: str, note: str = "") -> ServiceRecord:
        rec = self.get(service_id)
        if to_status not in TRANSITIONS.get(rec.status, []):
            raise ValueError(f"illegal transition {rec.status} -> {to_status}")
        rec.status = to_status
        rec.updated_at = time.time()
        rec.history.append(
            {"ts": rec.updated_at, "event": "transition", "to": to_status, "note": note}
        )
        self._save()
        return rec

    def attach_tests(self, service_id: str, results: Dict[str, Any]) -> ServiceRecord:
        rec = self.get(service_id)
        rec.test_results = results
        rec.updated_at = time.time()
        self._save()
        return rec

    # -- access -----------------------------------------------------------
    def get(self, service_id: str) -> ServiceRecord:
        if service_id not in self._services:
            raise KeyError(service_id)
        return self._services[service_id]

    def all(self) -> List[ServiceRecord]:
        return list(self._services.values())

    def by_status(self, status: str) -> List[ServiceRecord]:
        return [s for s in self._services.values() if s.status == status]

    def find(self, name: str) -> Optional[ServiceRecord]:
        low = name.lower()
        for s in self._services.values():
            if low in s.name.lower() or low in s.description.lower():
                return s
        return None

    def discover(self, query: str) -> List[Dict[str, Any]]:
        """Discoverability through the service catalog (section 5)."""
        q = set(query.lower().split())
        scored = []
        for s in self._services.values():
            if s.status != "available":
                continue
            hay = set((s.name + " " + s.description).lower().split())
            overlap = len(q & hay)
            if overlap or not q:
                scored.append((overlap, s))
        scored.sort(key=lambda t: -t[0])
        return [s.to_dict() for _, s in scored]

    # -- persistence ------------------------------------------------------
    def _save(self) -> None:
        if not self.path:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(
            json.dumps([s.to_dict() for s in self._services.values()],
                       ensure_ascii=False, indent=1),
            encoding="utf-8",
        )

    def _load(self) -> None:
        assert self.path is not None
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return
        for d in data:
            hist = d.pop("history", [])
            rec = ServiceRecord(**d)
            rec.history = hist
            self._services[rec.id] = rec
