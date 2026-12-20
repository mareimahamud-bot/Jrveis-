"""Permission ladder and enforcement helpers."""

from __future__ import annotations

from typing import Iterable, List

LEVELS: List[str] = ["read", "write", "execute", "deploy", "admin"]


def level_of(permission: str) -> int:
    try:
        return LEVELS.index(permission)
    except ValueError:
        return -1


def grant(permissions: Iterable[str], needed: str) -> bool:
    """True if `permissions` satisfies the required level `needed`.

    ``admin`` satisfies everything; otherwise the holder must have the exact
    permission or a higher rung on the ladder.
    """
    perms = set(permissions)
    if "admin" in perms:
        return True
    if needed in perms:
        return True
    have = max((level_of(p) for p in perms if level_of(p) >= 0), default=-1)
    return have >= level_of(needed) >= 0


# Categories of operations that always require explicit owner approval.
SENSITIVE_CATEGORIES = {
    "destructive_db": "Destructive database operations",
    "auth_change": "Production authentication changes",
    "payment_change": "Payment system modifications",
    "security_change": "Sensitive security changes",
    "infra_spend": "Significant infrastructure expenses",
    "high_risk_deploy": "High-risk production deployments",
}
