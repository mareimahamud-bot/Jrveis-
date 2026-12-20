"""Tool registry: every tool an agent can call, with a permission level.

Tools are the *real* capabilities of the platform.  Two kinds exist:

* **real** handlers — implemented in this package (file inspection, test
  execution, knowledge search, metrics analysis, HTTP research).
* **declared** tools — capabilities the current deployment has not wired up
  yet.  Dispatching them returns ``{"status": "capability_missing"}`` which the
  pipeline feeds into the New Capability Development Workflow (agent-30)
  instead of pretending the work was done.
"""

from __future__ import annotations

import json
import subprocess
import sys
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

# Permission ladder (see gerviz.security.permissions)
LEVELS = ["read", "write", "execute", "deploy", "admin"]


@dataclass
class ToolDef:
    name: str
    permission: str
    description: str
    handler: Optional[Callable[..., Dict[str, Any]]] = None  # None => declared-only
    owner_agent: Optional[str] = None

    @property
    def available(self) -> bool:
        return self.handler is not None


@dataclass
class ToolRegistry:
    root: Path
    tools: Dict[str, ToolDef] = field(default_factory=dict)
    call_log: List[Dict[str, Any]] = field(default_factory=list)

    # -- registration -----------------------------------------------------
    def register(self, tool: ToolDef) -> None:
        self.tools[tool.name] = tool

    def declare(self, name: str, permission: str, description: str) -> None:
        """Register a tool that exists conceptually but is not wired yet."""
        self.register(ToolDef(name=name, permission=permission, description=description))

    def available_names(self) -> List[str]:
        return sorted(n for n, t in self.tools.items() if t.available)

    def declared_names(self) -> List[str]:
        return sorted(self.tools)

    # -- dispatch ---------------------------------------------------------
    def dispatch(
        self,
        name: str,
        agent_permissions: List[str],
        **kwargs: Any,
    ) -> Dict[str, Any]:
        tool = self.tools.get(name)
        if tool is None:
            result = {"status": "unknown_tool", "tool": name}
        elif tool.permission not in agent_permissions and "admin" not in agent_permissions:
            result = {"status": "denied", "tool": name, "reason": "permission"}
        elif not tool.available:
            result = {"status": "capability_missing", "tool": name}
        else:
            try:
                filtered = _filter_kwargs(tool.handler, kwargs)
                result = tool.handler(root=self.root, **filtered)
                result.setdefault("status", "ok")
            except Exception as exc:  # defensive: never crash the pipeline
                result = {"status": "error", "tool": name, "error": str(exc)}
        self.call_log.append({"tool": name, "result": result.get("status")})
        result["tool"] = name
        return result


# --------------------------------------------------------------------------
# Real handlers
# --------------------------------------------------------------------------
def _filter_kwargs(handler: Callable[..., Dict[str, Any]], kwargs: Dict[str, Any]) -> Dict[str, Any]:
    """Pass only the keyword arguments the handler actually accepts."""
    import inspect

    try:
        params = inspect.signature(handler).parameters
    except (TypeError, ValueError):
        return kwargs
    accepted = {
        p.name
        for p in params.values()
        if p.kind in (inspect.Parameter.POSITIONAL_OR_KEYWORD, inspect.Parameter.KEYWORD_ONLY)
    }
    return {k: v for k, v in kwargs.items() if k in accepted}


def _h_file_read(root: Path, path: str = ".", max_bytes: int = 65536) -> Dict[str, Any]:
    target = _safe_path(root, path)
    if not target.exists():
        return {"status": "error", "error": f"not found: {path}"}
    if target.is_dir():
        entries = sorted(p.name for p in target.iterdir())[:100]
        return {"dir": str(target), "entries": entries, "count": len(entries)}
    data = target.read_text(encoding="utf-8", errors="replace")[:max_bytes]
    return {"content": data, "path": str(target)}


def _h_file_write(root: Path, path: str, content: str) -> Dict[str, Any]:
    target = _safe_path(root, path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    return {"path": str(target), "bytes": len(content.encode("utf-8"))}


def _h_run_tests(root: Path, command: Optional[str] = None, timeout: int = 300) -> Dict[str, Any]:
    """Run the project test suite for real and report the outcome."""
    cmd = command or f"{sys.executable} -m pytest -q --no-header -x"
    try:
        proc = subprocess.run(
            cmd, shell=True, cwd=str(root), capture_output=True, text=True, timeout=timeout
        )
        passed = proc.returncode == 0
        return {
            "passed": passed,
            "returncode": proc.returncode,
            "output": (proc.stdout + proc.stderr)[-4000:],
        }
    except subprocess.TimeoutExpired:
        return {"passed": False, "error": "timeout"}


def _h_code_analyze(root: Path, path: str = ".") -> Dict[str, Any]:
    """Lightweight structural analysis: LOC, functions, TODOs, imports."""
    target = _safe_path(root, path)
    files = [target] if target.is_file() else [
        p for p in target.rglob("*.py") if ".git" not in p.parts
    ]
    stats = {"files": 0, "loc": 0, "todos": 0, "functions": 0, "largest": []}
    sizes: List[tuple] = []
    for f in files[:2000]:
        try:
            text = f.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        lines = text.splitlines()
        stats["files"] += 1
        stats["loc"] += len(lines)
        stats["todos"] += sum(1 for l in lines if "TODO" in l or "FIXME" in l)
        stats["functions"] += sum(1 for l in lines if l.lstrip().startswith(("def ", "function ", "async def ")))
        sizes.append((len(lines), str(f)))
    sizes.sort(reverse=True)
    stats["largest"] = [{"path": p, "lines": n} for n, p in sizes[:5]]
    return stats


def _h_search_knowledge(root: Path, query: str, store=None, customer_id: str = "global") -> Dict[str, Any]:
    if store is None:
        return {"results": [], "note": "knowledge store not wired"}
    return {"results": store.search(query, customer_id=customer_id, limit=5)}


def _h_metrics_analyze(root: Path, store=None) -> Dict[str, Any]:
    if store is None:
        return {"note": "metrics store not wired"}
    return store.summary()


def _h_http_get(root: Path, url: str, timeout: int = 15) -> Dict[str, Any]:
    if not url.startswith(("http://", "https://")):
        return {"status": "error", "error": "only http(s) urls allowed"}
    req = urllib.request.Request(url, headers={"User-Agent": "gerviz-engine/0.1"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # nosec B310 (scheme checked)
        body = resp.read(20000).decode("utf-8", errors="replace")
    return {"url": url, "status_code": resp.status, "body": body}


def _safe_path(root: Path, path: str) -> Path:
    target = (root / path).resolve() if not Path(path).is_absolute() else Path(path).resolve()
    root_resolved = root.resolve()
    if root_resolved not in target.parents and target != root_resolved:
        raise PermissionError(f"path escapes workspace root: {path}")
    return target


# --------------------------------------------------------------------------
# Declared-only tools (capabilities not yet wired in this deployment).
# Their absence is what triggers the New Capability Development Workflow.
# --------------------------------------------------------------------------
DECLARED_ONLY: List[tuple] = [
    ("db_query", "write", "Execute read/write queries against the platform database"),
    ("git_ops", "write", "Branch, commit and merge inside the Gerviz repository"),
    ("deploy", "deploy", "Deploy a validated build to an environment"),
    ("security_scan", "execute", "Run SAST/dependency vulnerability scanning"),
    ("perf_profile", "execute", "Profile CPU/memory of a target service"),
    ("web_research", "read", "Structured web research with source citation"),
    ("plugin_scaffold", "write", "Generate a new plugin from the plugin SDK"),
    ("notify", "read", "Send notifications to operators / customers"),
]


def build_default_registry(root: Path) -> ToolRegistry:
    reg = ToolRegistry(root=root)
    reg.register(ToolDef("file_read", "read", "Read a file inside the workspace", _h_file_read))
    reg.register(ToolDef("file_write", "write", "Write a file inside the workspace", _h_file_write))
    reg.register(ToolDef("run_tests", "execute", "Run the automated test suite", _h_run_tests))
    reg.register(ToolDef("code_analyze", "read", "Structural analysis of source files", _h_code_analyze))
    reg.register(ToolDef("search_knowledge", "read", "Search the shared knowledge store", _h_search_knowledge))
    reg.register(ToolDef("metrics_analyze", "read", "Summarize platform metrics", _h_metrics_analyze))
    reg.register(ToolDef("http_get", "read", "Fetch a URL (research/verification)", _h_http_get))
    for name, perm, desc in DECLARED_ONLY:
        reg.declare(name, perm, desc)
    return reg
