"""Unit and integration tests for M3 (/ask SSE, citations, conversations, feedback)."""

from __future__ import annotations

from collections.abc import AsyncGenerator, AsyncIterator
from unittest.mock import MagicMock, patch

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import Base, get_db
from app.llm.citations import extract_valid_citation_numbers, strip_invalid_citations
from app.llm.client import LLMClient
from app.llm.prompts import build_rag_messages
from app.main import app
from app.retrieval.vector_store import RetrievedChunk


def test_citation_validator_and_prompt_builder() -> None:
    assert extract_valid_citation_numbers("Fact [1] and [2] and [99].", max_index=2) == [1, 2]
    assert strip_invalid_citations("Fact [1] and [99].", max_index=1) == "Fact [1] and ."

    chunks = [
        RetrievedChunk(
            vector_id="doc1__c0",
            text="Refunds are allowed within 30 days.",
            score=0.91,
            metadata={"document_id": "doc1", "filename": "policy.pdf", "page": 2},
        )
    ]
    msgs = build_rag_messages("What is the refund window?", chunks)
    assert len(msgs) == 2
    assert '<source id="1" file="policy.pdf" page="2">' in msgs[1]["content"]


class _FakeLLMClient(LLMClient):
    async def stream(self, messages: list[dict[str, str]]) -> AsyncIterator[str]:
        for tok in ["Refunds ", "are ", "30 days [1] [99]."]:
            yield tok


@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False
    )

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
    await engine.dispose()


async def _register(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "strongpassword123"},
    )
    assert res.status_code == 201
    return str(res.json()["access_token"])


@pytest.mark.asyncio
async def test_ask_sse_conversations_feedback_and_isolation(client: AsyncClient) -> None:
    token_a = await _register(client, "alice@example.com")
    token_b = await _register(client, "bob@example.com")

    mock_store = MagicMock()
    mock_store.query.return_value = [
        RetrievedChunk(
            vector_id="doc1__c0",
            text="Refunds are allowed within 30 days of purchase.",
            score=0.92,
            metadata={
                "document_id": "doc1",
                "filename": "policy.pdf",
                "page": 2,
                "source_type": "file",
            },
        )
    ]

    with (
        patch("app.services.chat_service.get_vector_store", return_value=mock_store),
        patch("app.services.chat_service.get_llm_client", return_value=_FakeLLMClient()),
    ):
        ask_res = await client.post(
            "/api/v1/ask",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"question": "What is the refund window?", "filters": {"document_ids": ["doc1"]}},
        )
        assert ask_res.status_code == 200
        body = ask_res.text
        assert "event: citations" in body
        assert "event: token" in body
        assert "event: done" in body

    # List conversations for Alice
    conv_list = await client.get(
        "/api/v1/conversations",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert conv_list.status_code == 200
    convs = conv_list.json()
    assert len(convs) == 1
    conv_id = convs[0]["id"]

    # Fetch conversation detail & verify invalid [99] citation was stripped
    conv_detail = await client.get(
        f"/api/v1/conversations/{conv_id}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert conv_detail.status_code == 200
    messages = conv_detail.json()["messages"]
    assert len(messages) == 2
    assistant_msg = messages[1]
    assert "[1]" in assistant_msg["content"]
    assert "[99]" not in assistant_msg["content"]

    # Feedback
    fb_res = await client.post(
        f"/api/v1/messages/{assistant_msg['id']}/feedback",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"feedback": 1},
    )
    assert fb_res.status_code == 200
    assert fb_res.json()["feedback"] == 1

    # Bob cannot access Alice's conversation or message
    bob_get = await client.get(
        f"/api/v1/conversations/{conv_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert bob_get.status_code == 404


@pytest.mark.asyncio
async def test_greeting_returns_helpful_reply_without_docs(client: AsyncClient) -> None:
    token = await _register(client, "greeter@example.com")
    res = await client.post(
        "/api/v1/ask",
        headers={"Authorization": f"Bearer {token}"},
        json={"question": "hii"},
    )
    assert res.status_code == 200
    assert "How can I help you today?" in res.text
    assert "event: done" in res.text


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("filters", "expected"),
    [
        (None, "Please select a document first"),
        ({"document_ids": []}, "Please select a document first"),
        ({"document_ids": ["a", "b", "c", "d"]}, "at most 3 documents"),
    ],
)
async def test_question_needs_one_to_three_documents(
    client: AsyncClient, filters: dict[str, list[str]] | None, expected: str
) -> None:
    token = await _register(client, "chooser@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    res = await client.post(
        "/api/v1/ask", headers=headers, json={"question": "What is this?", "filters": filters}
    )
    assert expected in res.text
    # The fixed reply does not use up a question
    usage = (await client.get("/api/v1/usage", headers=headers)).json()
    assert usage["remaining"] == usage["limit"]
