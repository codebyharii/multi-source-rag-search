"""The request sent to OpenAI-compatible providers must ask for a stream."""

from __future__ import annotations

import json

import httpx
import pytest

from app.llm import client


@pytest.mark.asyncio
async def test_groq_request_streams_and_reads_tokens(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: dict[str, object] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        sent.update(json.loads(request.content))
        event = {"choices": [{"delta": {"content": "hi"}}]}
        return httpx.Response(200, text=f"data: {json.dumps(event)}\n\ndata: [DONE]\n\n")

    real = httpx.AsyncClient
    monkeypatch.setattr(
        client.httpx,
        "AsyncClient",
        lambda **kwargs: real(transport=httpx.MockTransport(handler), **kwargs),
    )
    llm = client.GroqLLMClient(api_key="test", model="openai/gpt-oss-120b")
    assert [t async for t in llm.stream([{"role": "user", "content": "x"}])] == ["hi"]
    assert sent["stream"] is True
    assert sent["reasoning_effort"] == "low"
