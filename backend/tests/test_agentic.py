"""Agentic search: planning, a second round, and falling back when the model misbehaves."""

from __future__ import annotations

from collections.abc import AsyncIterator

import pytest

from app.llm.client import LLMClient
from app.retrieval.agentic import agentic_retrieve, parse_json
from app.retrieval.vector_store import RetrievedChunk


class ScriptedLLM(LLMClient):
    def __init__(self, *replies: str) -> None:
        self.replies = list(replies)

    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        yield self.replies.pop(0)


async def _run(llm: LLMClient) -> tuple[list[str], list[RetrievedChunk]]:
    searched: list[str] = []
    chunks: list[RetrievedChunk] = []

    async def search(query: str) -> list[RetrievedChunk]:
        searched.append(query)
        return [RetrievedChunk(vector_id=query, text=query, score=1.0, metadata={})]

    async for kind, value in agentic_retrieve("who is the lead?", llm, search):
        if kind == "chunks":
            chunks = value  # type: ignore[assignment]
    return searched, chunks


def test_parse_json_ignores_surrounding_text() -> None:
    assert parse_json('thinking {not json} then {"enough": true} done') == {"enough": True}
    assert parse_json("no json here") == {}


@pytest.mark.asyncio
async def test_plans_then_searches_again_when_not_enough() -> None:
    llm = ScriptedLLM('{"queries": ["project lead"]}', '{"enough": false, "queries": ["team"]}')
    searched, chunks = await _run(llm)
    assert searched == ["who is the lead?", "project lead", "team"]
    assert {c.vector_id for c in chunks} == set(searched)


@pytest.mark.asyncio
async def test_bad_model_reply_still_searches_the_question() -> None:
    searched, chunks = await _run(ScriptedLLM("sorry, I cannot", "also not json"))
    assert searched == ["who is the lead?"]
    assert len(chunks) == 1
