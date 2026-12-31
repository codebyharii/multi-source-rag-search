"""Provider-agnostic streaming LLMClient with automatic fallback hierarchy."""

from __future__ import annotations

import asyncio
import json
import re
from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from typing import Any

import httpx
import structlog

from app.core.config import Settings, get_settings

logger = structlog.get_logger(__name__)

# Fail fast on unreachable hosts; `read` is the longest allowed silence between chunks.
LLM_TIMEOUT = httpx.Timeout(45.0, connect=5.0)
# Worth retrying on the same provider. 400/401/403/404 are permanent: move on instead.
RETRYABLE_STATUS = {408, 429, 500, 502, 503, 504}


def is_retryable(exc: Exception) -> bool:
    """True for short-lived failures. Read timeouts are excluded (they already cost 45s)."""
    if isinstance(exc, httpx.HTTPStatusError):
        return exc.response.status_code in RETRYABLE_STATUS
    return isinstance(exc, (httpx.ConnectError, httpx.ConnectTimeout, httpx.RemoteProtocolError))


def sanitize_llm_error(exc: Exception) -> str:
    """Strip sensitive query params (API keys/tokens) from exception strings."""
    return re.sub(r"([?&](?:key|api_key|token)=)[^&\s'\"]+", r"\1[REDACTED]", str(exc))


class LLMClient(ABC):
    """Abstract streaming LLM client."""

    @abstractmethod
    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        """Yield text tokens asynchronously."""
        yield ""  # pragma: no cover


async def _stream_openai_compatible(
    url: str,
    api_key: str,
    model: str,
    messages: list[dict[str, str]],
    extra_headers: dict[str, str] | None = None,
    extra_body: dict[str, Any] | None = None,
) -> AsyncIterator[str]:
    """Shared SSE stream parser for OpenAI-compatible endpoints (Groq, OpenRouter)."""
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        **(extra_headers or {}),
    }
    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.1,
        "max_tokens": 1024,
        "stream": True,
        **(extra_body or {}),
    }
    async with httpx.AsyncClient(timeout=LLM_TIMEOUT) as client:
        async with client.stream("POST", url, headers=headers, json=payload) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line.startswith("data: "):
                    continue
                raw = line[6:].strip()
                if raw == "[DONE]":
                    break
                event = json.loads(raw)
                if event.get("error"):  # sent inside a 200 stream, e.g. a rate limit
                    raise RuntimeError(f"Provider stream error: {event['error']}")
                choices = event.get("choices", [])
                if choices:
                    delta = choices[0].get("delta", {}).get("content", "")
                    if delta:
                        yield delta


class GroqLLMClient(LLMClient):
    """Streams tokens from Groq's Chat Completions API."""

    def __init__(self, api_key: str, model: str) -> None:
        self._api_key = api_key
        self._model = model

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        async for token in _stream_openai_compatible(
            url="https://api.groq.com/openai/v1/chat/completions",
            api_key=self._api_key,
            model=self._model,
            messages=messages,
            # gpt-oss reasons before answering; "low" is faster and leaves room for the answer
            extra_body={"reasoning_effort": "low"} if "gpt-oss" in self._model else None,
        ):
            yield token


class GeminiLLMClient(LLMClient):
    """Streams tokens from Google Gemini's streamGenerateContent SSE API."""

    def __init__(self, api_key: str, model: str) -> None:
        self._api_key = api_key
        self._model = model

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        system_msg = next((m["content"] for m in messages if m["role"] == "system"), "")
        contents = [
            {
                "role": "model" if m["role"] == "assistant" else "user",
                "parts": [{"text": m["content"]}],
            }
            for m in messages
            if m["role"] != "system"
        ]
        payload: dict[str, Any] = {
            "contents": contents,
            "generationConfig": {"temperature": 0.1, "maxOutputTokens": 2048},
        }
        if system_msg:
            payload["systemInstruction"] = {"parts": [{"text": system_msg}]}

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self._model}:streamGenerateContent?alt=sse"
        )
        headers = {"x-goog-api-key": self._api_key}
        async with httpx.AsyncClient(timeout=LLM_TIMEOUT) as client:
            async with client.stream("POST", url, headers=headers, json=payload) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if not line.startswith("data: "):
                        continue
                    event = json.loads(line[6:].strip())
                    candidates = event.get("candidates", [])
                    if candidates:
                        parts = candidates[0].get("content", {}).get("parts", [])
                        for part in parts:
                            text = part.get("text", "")
                            if text:
                                yield text


class OpenRouterLLMClient(LLMClient):
    """Streams tokens from OpenRouter's free/hosted models."""

    def __init__(self, api_key: str, model: str) -> None:
        self._api_key = api_key
        self._model = model

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        async for token in _stream_openai_compatible(
            url="https://openrouter.ai/api/v1/chat/completions",
            api_key=self._api_key,
            model=self._model,
            messages=messages,
            extra_headers={"X-Title": "Multi-Source RAG Search"},
        ):
            yield token


class OllamaLLMClient(LLMClient):
    """Streams tokens from a local Ollama server (/api/chat)."""

    def __init__(self, base_url: str, model: str) -> None:
        self._base_url = base_url.rstrip("/")
        self._model = model

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        # Ollama defaults to a 4096-token window, too small for retrieved document text.
        payload = {
            "model": self._model,
            "messages": messages,
            "stream": True,
            "options": {"num_ctx": 16384},
            # Skip hidden reasoning: on a laptop it made answers several times slower.
            "think": False,
        }
        async with httpx.AsyncClient(timeout=LLM_TIMEOUT) as client:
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
        async with httpx.AsyncClient(timeout=LLM_TIMEOUT) as client:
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


class FallbackLLMClient(LLMClient):
    """
    Tries providers in priority order. Transient errors are retried once; permanent
    errors and empty replies move straight to the next provider. Once any token has
    reached the user we never switch, or two answers would be spliced together.
    """

    def __init__(self, clients: list[LLMClient], retries: int = 1, backoff: float = 0.8) -> None:
        self._clients = clients
        self._retries = retries
        self._backoff = backoff

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        last_error: Exception | None = None
        for client in self._clients:
            for attempt in range(self._retries + 1):
                emitted_any = False
                try:
                    async for token in client.stream(messages):
                        if token:
                            emitted_any = True
                            yield token
                    if emitted_any:
                        return
                    logger.warning("llm_provider_empty_response", provider=type(client).__name__)
                    break
                except Exception as exc:
                    last_error = exc
                    logger.warning(
                        "llm_provider_failed",
                        provider=type(client).__name__,
                        attempt=attempt + 1,
                        error=sanitize_llm_error(exc),
                    )
                    if emitted_any:
                        raise
                    if attempt < self._retries and is_retryable(exc):
                        await asyncio.sleep(self._backoff)
                        continue
                    break
        if last_error is not None:
            raise last_error
        raise RuntimeError("All LLM providers returned an empty response.")


def get_llm_client(settings: Settings | None = None) -> LLMClient:
    """
    Build the provider chain. An explicitly configured cloud provider goes first and the
    other configured cloud providers stay as backups. `ollama` is local-only: document
    text is never sent to a cloud provider.
    """
    cfg = settings or get_settings()
    provider = cfg.llm_provider.lower()
    ollama = OllamaLLMClient(base_url=cfg.ollama_base_url, model=cfg.ollama_model)

    if provider == "ollama":
        return FallbackLLMClient([ollama])

    cloud: dict[str, LLMClient] = {}
    if cfg.groq_api_key:
        cloud["groq"] = GroqLLMClient(api_key=cfg.groq_api_key, model=cfg.groq_model)
    if cfg.gemini_api_key:
        cloud["gemini"] = GeminiLLMClient(api_key=cfg.gemini_api_key, model=cfg.gemini_model)
    if cfg.openrouter_api_key:
        cloud["openrouter"] = OpenRouterLLMClient(
            api_key=cfg.openrouter_api_key, model=cfg.openrouter_model
        )
    if provider == "anthropic" and cfg.anthropic_api_key:
        cloud["anthropic"] = AnthropicLLMClient(
            api_key=cfg.anthropic_api_key, model=cfg.anthropic_model
        )

    chain = [cloud.pop(provider)] if provider in cloud else []
    chain.extend(cloud.values())
    if cfg.app_env != "production" or not chain:
        chain.append(ollama)
    return FallbackLLMClient(chain)
