"""Capability detection: maps free-text requests to engine capabilities.

Used by the routing stage (which agents?) and by the New Service Discovery
Agent (which capabilities are missing and need development?).
"""

from __future__ import annotations

import re
from typing import Dict, List, Set

# keyword -> capability tag (kept deliberately small and explicit)
KEYWORDS: Dict[str, str] = {
    # engineering
    "website": "web", "web app": "web", "webpage": "web", "landing page": "frontend",
    "frontend": "frontend", "ui": "ui", "interface": "ui", "css": "css", "html": "html",
    "button": "ui", "responsive": "frontend", "browser": "web",
    "backend": "backend", "server": "backend", "endpoint": "api", "rest": "api",
    "api": "api", "graphql": "api", "route": "api", "http": "api",
    "database": "database", "sql": "database", "schema": "database", "migration": "migrations",
    "query": "database", "postgres": "database", "mysql": "database", "sqlite": "database",
    "mobile": "mobile", "android": "mobile", "ios": "mobile", "app": "app",
    "desktop": "desktop", "electron": "desktop",
    "deploy": "deployment", "ci/cd": "ci", "pipeline": "ci", "docker": "devops",
    "kubernetes": "cloud", "aws": "cloud", "azure": "cloud", "gcp": "cloud",
    "serverless": "cloud", "infrastructure": "cloud",
    "automation": "automation", "script": "automation", "workflow": "workflows",
    "cron": "automation", "webhook": "integration",
    # code intelligence
    "refactor": "refactoring", "cleanup code": "code-quality", "technical debt": "code-quality",
    "bug": "debugging", "error": "debugging", "crash": "debugging", "fix": "bug-fix",
    "debug": "debugging", "broken": "debugging",
    "slow": "performance", "optimize": "optimization", "performance": "performance",
    "latency": "performance", "memory": "performance",
    "document": "documentation", "readme": "documentation", "docstring": "documentation",
    "migrate": "migration", "upgrade": "maintenance", "dependency": "dependencies",
    "package": "packages", "library": "packages",
    "understand": "codebase", "explain the code": "codebase", "where is": "codebase",
    # ai & knowledge
    "model": "ai", "llm": "ai", "gpt": "ai", "claude": "ai", "ai": "ai",
    "machine learning": "ml", "train": "training", "dataset": "data",
    "knowledge": "knowledge", "memory": "memory", "context": "context",
    "quality": "quality", "evaluate answer": "evaluation", "research": "research",
    # services
    "payment": "payments", "stripe": "payments", "checkout": "payments",
    "integration": "integration", "third party": "third-party", "plugin": "plugin",
    "tool": "tooling", "new service": "services", "capability": "services",
    "innovate": "innovation", "requirements": "requirements",
    # security & quality
    "test": "testing", "qa": "qa", "security": "security", "vulnerability": "security",
    "xss": "security", "auth": "security", "permission": "security",
    "release": "release", "rollback": "rollback", "monitor": "monitoring",
    "incident": "incident", "metric": "metrics", "improve": "self-improvement",
}

# capability tags that this deployment's toolset cannot yet satisfy end-to-end
# (used to demonstrate the missing-capability path honestly)
TOOL_CAPABILITY_HINTS = {
    "payments": ["payments_gateway", "third_party_integration"],
    "deployment": ["deployment_pipeline"],
    "monitoring": ["observability_stack"],
}


def detect_capabilities(text: str) -> List[str]:
    """Return ordered capability tags detected in `text`."""
    low = text.lower()
    found: Set[str] = set()
    for kw, cap in KEYWORDS.items():
        if kw in low:
            found.add(cap)
    # always at least analysis/planning so routing never returns empty
    if not found:
        found.add("analysis")
    # preserve a stable, priority-ish order: engineering first, then meta
    priority = ["payments", "web", "frontend", "backend", "api", "database", "mobile",
                "deployment", "security", "testing", "performance", "ai", "analysis"]
    ordered = [c for c in priority if c in found]
    ordered += sorted(found - set(ordered))
    return ordered


def missing_capabilities(detected: List[str], available_tools: Set[str]) -> List[str]:
    """Capabilities that cannot be satisfied with currently wired tools."""
    missing: List[str] = []
    for cap in detected:
        hints = TOOL_CAPABILITY_HINTS.get(cap)
        if hints and not any(h in available_tools for h in hints):
            missing.append(cap)
    return missing


def looks_like_new_service_request(text: str) -> bool:
    patterns = [
        r"build me (a|an|the)?\s*(complete|full)?\s*website.*payment",
        r"payment system",
        r"integrate with stripe",
        r"doesn't exist",
        r"not available",
        r"new service",
        r"create a (new )?capability",
    ]
    low = text.lower()
    return any(re.search(p, low) for p in patterns)
