"""Approval gates for high-risk operations + append-only audit log."""

from __future__ import annotations

import json
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional

from .permissions import SENSITIVE_CATEGORIES


@dataclass
class ApprovalRequest:
    id: str
    category: str
    description: str
    requested_by: str
    created_at: float
    status: str = "pending"  # pending | approved | rejected
    decided_by: Optional[str] = None
    decided_at: Optional[float] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "category": self.category,
            "description": self.description,
            "requested_by": self.requested_by,
            "created_at": self.created_at,
            "status": self.status,
            "decided_by": self.decided_by,
            "decided_at": self.decided_at,
        }


@dataclass
class ApprovalGate:
    """Central owner-approval gate for sensitive operations.

    Autonomous agents may *request*; only the owner (or an explicit
    pre-authorization flag for a category) can approve.
    """

    owner_approved: bool = False
    preauthorized: set = field(default_factory=set)
    requests: List[ApprovalRequest] = field(default_factory=list)
    audit_path: Optional[Path] = None
    _audit: List[Dict[str, Any]] = field(default_factory=list)

    def requires_approval(self, category: str) -> bool:
        if category not in SENSITIVE_CATEGORIES:
            return False
        if category in self.preauthorized:
            return False
        return True

    def request(self, category: str, description: str, requested_by: str) -> ApprovalRequest:
        if category not in SENSITIVE_CATEGORIES:
            raise ValueError(f"unknown sensitive category: {category}")
        req = ApprovalRequest(
            id=f"apr-{uuid.uuid4().hex[:10]}",
            category=category,
            description=description,
            requested_by=requested_by,
            created_at=time.time(),
        )
        self.requests.append(req)
        self._log("requested", req)
        return req

    def decide(self, request_id: str, approved: bool, decided_by: str) -> ApprovalRequest:
        for req in self.requests:
            if req.id == request_id:
                if req.status != "pending":
                    raise RuntimeError("request already decided")
                req.status = "approved" if approved else "rejected"
                req.decided_by = decided_by
                req.decided_at = time.time()
                self._log("approved" if approved else "rejected", req)
                return req
        raise KeyError(request_id)

    def approve_all_pending(self, decided_by: str = "owner") -> int:
        n = 0
        for req in self.requests:
            if req.status == "pending":
                self.decide(req.id, True, decided_by)
                n += 1
        return n

    def execute(self, category: str, description: str, requested_by: str, action=None):
        """Run `action` only if the category needs no approval or is approved.

        Returns (allowed: bool, result_or_request).
        """
        if not self.requires_approval(category):
            result = action() if action else {"status": "allowed"}
            self._log("auto_allowed", {"category": category, "description": description})
            return True, result

        # look for an existing approved request for this exact description
        for req in self.requests:
            if (
                req.category == category
                and req.description == description
                and req.status == "approved"
            ):
                result = action() if action else {"status": "executed"}
                self._log("executed_after_approval", {"request_id": req.id})
                return True, result

        req = self.request(category, description, requested_by)
        return False, req  # blocked until owner approves

    # -- audit ------------------------------------------------------------
    def _log(self, event: str, payload: Any) -> None:
        entry = {"ts": time.time(), "event": event}
        if isinstance(payload, ApprovalRequest):
            entry["request"] = payload.to_dict()
        else:
            entry["payload"] = payload
        self._audit.append(entry)
        if self.audit_path:
            self.audit_path.parent.mkdir(parents=True, exist_ok=True)
            with self.audit_path.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(entry, ensure_ascii=False) + "\n")

    @property
    def audit_log(self) -> List[Dict[str, Any]]:
        return list(self._audit)
