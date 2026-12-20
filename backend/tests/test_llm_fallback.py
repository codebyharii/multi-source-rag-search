"""Unit tests for the multi-provider LLM fallback hierarchy."""

from __future__ import annotations

from collections.abc import AsyncIterator

import pytest

from app.core.config import Settings
from app.llm.client import (
    FallbackLLMClient,
    GeminiLLMClient,
    GroqLLMClient,
    LLMClient,
    OllamaLLMClient,
    OpenRouterLLMClient,
    get_llm_client,
)


class _FailingClient(LLMClient):
    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        raise RuntimeError("429 Too Many Requests")
        yield ""  # pragma: no cover


class _WorkingClient(LLMClient):
    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        for tok in ["Hello ", "from fallback!"]:
            yield tok


@pytest.mark.asyncio
async def test_fallback_client_switches_on_primary_error() -> None:
    client = FallbackLLMClient([_FailingClient(), _WorkingClient()])
    tokens = [t async for t in client.stream([{"role": "user", "content": "hi"}])]
    assert "".join(tokens) == "Hello from fallback!"


def test_auto_provider_builds_expected_hierarchy() -> None:
    cfg = Settings(
        llm_provider="auto",
        groq_api_key="gsk_test",
        gemini_api_key="AIza_test",
        openrouter_api_key="sk-or-test",
    )
    client = get_llm_client(cfg)
    assert isinstance(client, FallbackLLMClient)
    assert [type(c) for c in client._clients] == [
        GroqLLMClient,
        GeminiLLMClient,
        OpenRouterLLMClient,
        OllamaLLMClient,
    ]
