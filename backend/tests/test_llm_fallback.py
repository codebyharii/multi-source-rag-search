"""Unit tests for the multi-provider LLM fallback hierarchy."""

from __future__ import annotations

from collections.abc import AsyncIterator

import httpx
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


class _Scripted(LLMClient):
    """Raises the queued errors in order, then yields the tokens."""

    def __init__(self, errors: list[Exception], tokens: list[str]) -> None:
        self.errors, self.tokens, self.calls = list(errors), tokens, 0

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        self.calls += 1
        if self.errors:
            raise self.errors.pop(0)
        for tok in self.tokens:
            yield tok


def _http(status: int) -> httpx.HTTPStatusError:
    request = httpx.Request("POST", "https://llm.test")
    response = httpx.Response(status, request=request)
    return httpx.HTTPStatusError(str(status), request=request, response=response)


async def _run(*clients: LLMClient) -> str:
    chain = FallbackLLMClient(list(clients), backoff=0)
    return "".join([t async for t in chain.stream([{"role": "user", "content": "hi"}])])


@pytest.mark.asyncio
@pytest.mark.parametrize("status", [429, 500, 503])
async def test_transient_error_is_retried_on_same_provider(status: int) -> None:
    first = _Scripted([_http(status)], ["ok"])
    assert await _run(first, _Scripted([], ["backup"])) == "ok"
    assert first.calls == 2


@pytest.mark.asyncio
@pytest.mark.parametrize("status", [400, 401, 403, 404])
async def test_permanent_error_skips_to_backup(status: int) -> None:
    first = _Scripted([_http(status)], ["never"])
    assert await _run(first, _Scripted([], ["backup"])) == "backup"
    assert first.calls == 1


@pytest.mark.asyncio
async def test_timeout_and_empty_reply_use_backup() -> None:
    assert await _run(_Scripted([httpx.ReadTimeout("slow")], ["x"]), _Scripted([], ["b"])) == "b"
    assert await _run(_Scripted([], []), _Scripted([], ["b"])) == "b"


@pytest.mark.asyncio
async def test_all_providers_failing_raises() -> None:
    with pytest.raises(httpx.HTTPStatusError):
        await _run(_Scripted([_http(404)], []), _Scripted([_http(401)], []))


@pytest.mark.asyncio
async def test_no_provider_switch_after_first_token() -> None:
    class _Dies(LLMClient):
        async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
            yield "half "
            raise httpx.RemoteProtocolError("cut")

    backup = _Scripted([], ["other"])
    with pytest.raises(httpx.RemoteProtocolError):
        await _run(_Dies(), backup)
    assert backup.calls == 0


def test_explicit_cloud_provider_keeps_backups_and_ollama_stays_local() -> None:
    keys = {
        "groq_api_key": "g",
        "gemini_api_key": "m",
        "openrouter_api_key": "",
        "app_env": "production",
    }
    chain = get_llm_client(Settings(llm_provider="gemini", **keys))
    assert [type(c) for c in chain._clients] == [GeminiLLMClient, GroqLLMClient]
    local = get_llm_client(Settings(llm_provider="ollama", **keys))
    assert [type(c) for c in local._clients] == [OllamaLLMClient]
