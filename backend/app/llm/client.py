"""Provider-agnostic streaming LLMClient interface (Ollama & Anthropic)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
import json

import httpx

from app.core.config import Settings, get_settings


class LLMClient(ABC):
    """Abstract streaming LLM client."""

    @abstractmethod
    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        """Yield text tokens asynchronously."""
        yield ""  # pragma: no cover


class OllamaLLMClient(LLMClient):
    """Streams tokens from a local Ollama server (/api/chat)."""

    def __init__(self, base_url: str, model: str) -> None:
        self._base_url = base_url.rstrip("/")
        self._model = model

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        payload = {"model": self._model, "messages": messages, "stream": True}
        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream(
                "POST", f"{self._base_url}/api/chat", json=payload
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if not line:
                        continue
                    data = json.loads(line)
                    token = data.get("message", {}).get("content", "")
                    if token:
                        yield token


class AnthropicLLMClient(LLMClient):
    """Streams tokens from the Anthropic Messages API."""

    def __init__(self, api_key: str, model: str) -> None:
        self._api_key = api_key
        self._model = model

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        system_msg = next((m["content"] for m in messages if m["role"] == "system"), "")
        chat_msgs = [m for m in messages if m["role"] != "system"]
        headers = {
            "x-api-key": self._api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }
        payload = {
            "model": self._model,
            "max_tokens": 1024,
            "temperature": 0.1,
            "system": system_msg,
            "messages": chat_msgs,
            "stream": True,
        }
        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream(
                "POST",
                "https://api.anthropic.com/v1/messages",
                headers=headers,
                json=payload,
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if not line.startswith("data: "):
                        continue
                    raw = line[6:].strip()
                    if raw == "[DONE]":
                        break
                    event = json.loads(raw)
                    if event.get("type") == "content_block_delta":
                        delta = event.get("delta", {}).get("text", "")
                        if delta:
                            yield delta


def get_llm_client(settings: Settings | None = None) -> LLMClient:
    """Select LLMClient implementation based on configuration."""
    cfg = settings or get_settings()
    if cfg.llm_provider == "anthropic" and cfg.anthropic_api_key:
        return AnthropicLLMClient(api_key=cfg.anthropic_api_key, model=cfg.anthropic_model)
    return OllamaLLMClient(base_url=cfg.ollama_base_url, model=cfg.ollama_model)
