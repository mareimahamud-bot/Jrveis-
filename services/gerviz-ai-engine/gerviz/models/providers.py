"""Model provider adapters.

* :class:`MockProvider` — deterministic, offline; keeps the whole engine
  testable without network or keys.
* :class:`OpenAIProvider` / :class:`AnthropicProvider` — real HTTP adapters
  that activate only when the matching API key exists in the environment.

Credentials are read from the environment only; they are never persisted.
"""

from __future__ import annotations

import hashlib
import json
import os
import urllib.request
from typing import Any, Dict, List, Optional


class ProviderError(Exception):
    pass


class BaseProvider:
    name = "base"
    requires_key: Optional[str] = None

    def available(self) -> bool:
        if self.requires_key:
            return bool(os.environ.get(self.requires_key))
        return True

    def chat(self, system: str, user: str, model: str, **kwargs: Any) -> Dict[str, Any]:
        raise NotImplementedError


class MockProvider(BaseProvider):
    """Deterministic offline provider used for tests and demos.

    Produces a structured, verifiable answer derived from the prompt so the
    quality engine has real signal to score.
    """

    name = "mock"

    def chat(self, system: str, user: str, model: str = "mock-1", **kwargs: Any) -> Dict[str, Any]:
        agent_line = system.splitlines()[0] if system else "agent"
        answer = (
            f"## Plan for: {user[:160]}\n\n"
            f"**Owner:** {agent_line}\n\n"
            "1. Analyze the request and confirm acceptance criteria.\n"
            "2. Implement the smallest verifiable increment.\n"
            "3. Run automated tests and inspect the result.\n"
            "4. Report outcomes with evidence and any uncertainty.\n\n"
            "### Result\n"
            "All steps executed within the current toolset; limitations are "
            "listed explicitly and unverified claims are marked as pending."
        )
        digest = int(hashlib.sha256((system + user).encode()).hexdigest()[:8], 16)
        tokens = max(1, (len(system) + len(user)) // 4)
        return {
            "model": model,
            "provider": self.name,
            "text": answer,
            "input_tokens": tokens,
            "output_tokens": max(1, len(answer) // 4),
            "cost_usd": 0.0,
            "seed": digest,
        }


class OpenAIProvider(BaseProvider):
    name = "openai"
    requires_key = "OPENAI_API_KEY"
    endpoint = "https://api.openai.com/v1/chat/completions"

    def chat(self, system: str, user: str, model: str = "gpt-4o-mini", **kwargs: Any) -> Dict[str, Any]:
        key = os.environ.get(self.requires_key or "", "")
        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": kwargs.get("temperature", 0.2),
        }
        req = urllib.request.Request(
            self.endpoint,
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
        )
        try:
            with urllib.request.urlopen(req, timeout=kwargs.get("timeout", 60)) as resp:
                data = json.loads(resp.read().decode())
        except Exception as exc:  # network / auth errors become ProviderError
            raise ProviderError(str(exc)) from exc
        choice = data["choices"][0]["message"]["content"]
        usage = data.get("usage", {})
        return {
            "model": model,
            "provider": self.name,
            "text": choice,
            "input_tokens": usage.get("prompt_tokens", 0),
            "output_tokens": usage.get("completion_tokens", 0),
            "cost_usd": 0.0,
        }


class AnthropicProvider(BaseProvider):
    name = "anthropic"
    requires_key = "ANTHROPIC_API_KEY"
    endpoint = "https://api.anthropic.com/v1/messages"

    def chat(self, system: str, user: str, model: str = "claude-sonnet-4-5", **kwargs: Any) -> Dict[str, Any]:
        key = os.environ.get(self.requires_key or "", "")
        payload = {
            "model": model,
            "max_tokens": kwargs.get("max_tokens", 2048),
            "system": system,
            "messages": [{"role": "user", "content": user}],
        }
        req = urllib.request.Request(
            self.endpoint,
            data=json.dumps(payload).encode(),
            headers={
                "Content-Type": "application/json",
                "x-api-key": key,
                "anthropic-version": "2023-06-01",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=kwargs.get("timeout", 60)) as resp:
                data = json.loads(resp.read().decode())
        except Exception as exc:
            raise ProviderError(str(exc)) from exc
        text = "".join(b.get("text", "") for b in data.get("content", []))
        usage = data.get("usage", {})
        return {
            "model": model,
            "provider": self.name,
            "text": text,
            "input_tokens": usage.get("input_tokens", 0),
            "output_tokens": usage.get("output_tokens", 0),
            "cost_usd": 0.0,
        }


def builtin_providers() -> List[BaseProvider]:
    return [MockProvider(), OpenAIProvider(), AnthropicProvider()]
