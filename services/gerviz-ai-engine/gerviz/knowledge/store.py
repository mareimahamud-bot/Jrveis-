"""Shared knowledge & memory with strict tenant isolation.

Namespaces:

* ``global``            — platform-wide knowledge (patterns, docs, runbooks)
* ``agent:<id>``        — private working memory of one agent
* ``customer:<id>``     — private knowledge of one customer

A read for customer A can never return customer B's records, and global
records are only exposed when ``include_global=True`` (default for agents).
"""

from __future__ import annotations

import hashlib
import json
import re
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional


@dataclass
class KnowledgeEntry:
    id: str
    namespace: str
    title: str
    content: str
    tags: List[str] = field(default_factory=list)
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)
    source: str = "agent"

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "namespace": self.namespace,
            "title": self.title,
            "content": self.content,
            "tags": self.tags,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "source": self.source,
        }


_TOKEN = re.compile(r"[a-z0-9_]+")


def _tokenize(text: str) -> List[str]:
    return _TOKEN.findall(text.lower())


class KnowledgeStore:
    def __init__(self, path: Optional[Path] = None) -> None:
        self.path = path
        self._entries: Dict[str, KnowledgeEntry] = {}
        if path and path.exists():
            self._load()

    # -- writes -----------------------------------------------------------
    def put(
        self,
        title: str,
        content: str,
        customer_id: Optional[str] = None,
        tags: Optional[List[str]] = None,
        source: str = "agent",
        namespace: Optional[str] = None,
    ) -> KnowledgeEntry:
        ns = namespace or (f"customer:{customer_id}" if customer_id else "global")
        entry_id = hashlib.sha1(f"{ns}:{title}".encode()).hexdigest()[:16]
        now = time.time()
        existing = self._entries.get(entry_id)
        entry = KnowledgeEntry(
            id=entry_id,
            namespace=ns,
            title=title,
            content=content,
            tags=tags or _tokenize(title)[:8],
            created_at=existing.created_at if existing else now,
            updated_at=now,
            source=source,
        )
        self._entries[entry_id] = entry
        self._save()
        return entry

    def delete(self, entry_id: str) -> bool:
        if entry_id in self._entries:
            del self._entries[entry_id]
            self._save()
            return True
        return False

    # -- reads ------------------------------------------------------------
    def get(
        self, entry_id: str, customer_id: Optional[str] = None, allow_global: bool = True
    ) -> Optional[KnowledgeEntry]:
        entry = self._entries.get(entry_id)
        if entry is None:
            return None
        if not self._visible(entry, customer_id, allow_global):
            return None  # tenant isolation: act as if it does not exist
        return entry

    def search(
        self,
        query: str,
        customer_id: Optional[str] = None,
        limit: int = 5,
        include_global: bool = True,
    ) -> List[Dict[str, Any]]:
        q_tokens = set(_tokenize(query))
        if not q_tokens:
            return []
        scored: List[tuple] = []
        for e in self._entries.values():
            if not self._visible(e, customer_id, include_global):
                continue
            doc = _tokenize(e.title + " " + e.content + " " + " ".join(e.tags))
            if not doc:
                continue
            overlap = len(q_tokens & set(doc)) / len(q_tokens)
            if overlap > 0:
                scored.append((overlap, e.updated_at, e))
        scored.sort(key=lambda t: (-t[0], -t[1]))
        return [
            {**e.to_dict(), "score": round(s, 3)}
            for s, _, e in scored[:limit]
        ]

    def _visible(self, entry: KnowledgeEntry, customer_id: Optional[str], include_global: bool) -> bool:
        if entry.namespace == "global":
            return include_global
        if customer_id and entry.namespace == f"customer:{customer_id}":
            return True
        if entry.namespace.startswith("agent:"):
            return True  # agent memory is internal, never customer data
        return False  # other customers' namespaces

    # -- persistence ------------------------------------------------------
    def _save(self) -> None:
        if not self.path:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        data = [e.to_dict() for e in self._entries.values()]
        self.path.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")

    def _load(self) -> None:
        assert self.path is not None
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return
        for d in data:
            e = KnowledgeEntry(**d)
            self._entries[e.id] = e

    def count(self) -> int:
        return len(self._entries)
