"""Unit and integration tests for M7 evaluation metrics and /api/v1/eval endpoints."""

from __future__ import annotations

from collections.abc import AsyncGenerator
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import Base, get_db
from app.main import app
from app.retrieval.vector_store import RetrievedChunk
from app.services.eval_metrics import (
    compute_faithfulness,
    compute_hit_at_k,
    compute_reciprocal_rank,
    load_qa_set,
)


def test_eval_metrics_hit_mrr_faithfulness() -> None:
    chunks = [
        RetrievedChunk("c1", "Irrelevant text.", 0.4, {"filename": "other.pdf", "page": 1}),
        RetrievedChunk(
            "c2",
            "Employees receive 20 paid vacation days per year.",
            0.9,
            {"filename": "handbook.pdf", "page": 1},
        ),
    ]
    assert compute_hit_at_k(chunks, "handbook.pdf", 1) == 1.0
    assert compute_hit_at_k(chunks, "missing.pdf", 1) == 0.0
    assert compute_reciprocal_rank(chunks, "handbook.pdf", 1) == 0.5
    faith = compute_faithfulness("20 paid vacation days per year", chunks)
    assert faith == 1.0


def test_qa_set_has_20_questions() -> None:
    qa_path = Path(__file__).resolve().parents[1] / "eval" / "qa_set.jsonl"
    items = load_qa_set(qa_path)
    assert len(items) == 20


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


@pytest.mark.asyncio
async def test_eval_run_and_history_endpoints(client: AsyncClient) -> None:
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": "evaluser@example.com", "password": "strongpassword123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]

    mock_store = MagicMock()
    mock_store.query.return_value = [
        RetrievedChunk(
            "c1",
            "Employees work from 9:30 AM to 6:00 PM, Monday to Friday.",
            0.95,
            {"filename": "handbook.pdf", "page": 1},
        )
    ]

    with patch("app.services.eval_service.get_vector_store", return_value=mock_store):
        run_res = await client.post(
            "/api/v1/eval/run",
            headers={"Authorization": f"Bearer {token}"},
            json={"enable_hybrid": False, "enable_rerank": False, "top_k": 5},
        )
        assert run_res.status_code == 200
        data = run_res.json()
        assert data["hit_rate"] > 0.0
        assert len(data["results"]) == 20

    hist_res = await client.get(
        "/api/v1/eval/runs",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert hist_res.status_code == 200
    assert len(hist_res.json()) == 1


@pytest.mark.asyncio
async def test_seed_sample_eval_docs_endpoint(client: AsyncClient) -> None:
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": "seeduser@example.com", "password": "strongpassword123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]

    mock_store = MagicMock()
    with patch("app.services.eval_service.get_vector_store", return_value=mock_store):
        res1 = await client.post(
            "/api/v1/eval/seed-sample-docs",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert res1.status_code == 200
        assert res1.json() == {"created_docs": 6, "total_sample_docs": 6}
        assert mock_store.upsert_chunks.called

        # Second call should be idempotent (0 new docs)
        res2 = await client.post(
            "/api/v1/eval/seed-sample-docs",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert res2.status_code == 200
        assert res2.json() == {"created_docs": 0, "total_sample_docs": 6}
