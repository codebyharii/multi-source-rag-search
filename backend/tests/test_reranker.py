"""Unit and integration tests for M6 reranking, config toggle, and latency tracking."""

from __future__ import annotations

from unittest.mock import MagicMock

import pytest

from app.core.config import Settings
from app.retrieval.reranker import (
    CohereReranker,
    CrossEncoderReranker,
    NoopReranker,
    Reranker,
    get_reranker,
    rerank_with_timing,
)
from app.retrieval.vector_store import RetrievedChunk


def _sample_chunks() -> list[RetrievedChunk]:
    return [
        RetrievedChunk("c1", "Unrelated office snack policy.", 0.7, {"filename": "a.pdf"}),
        RetrievedChunk("c2", "Refunds are processed within 30 days.", 0.5, {"filename": "b.pdf"}),
        RetrievedChunk("c3", "Code reviews require 2 approvals.", 0.6, {"filename": "c.pdf"}),
    ]


@pytest.mark.asyncio
async def test_noop_reranker_preserves_order_and_truncates() -> None:
    chunks = _sample_chunks()
    reranker = NoopReranker()
    out = await reranker.rerank("refund policy", chunks, top_n=2)
    assert [c.vector_id for c in out] == ["c1", "c2"]


@pytest.mark.asyncio
async def test_cross_encoder_reranker_reorders_by_model_scores() -> None:
    chunks = _sample_chunks()
    reranker = CrossEncoderReranker(model_name="BAAI/bge-reranker-base")

    fake_model = MagicMock()
    # Give c2 ("Refunds are processed...") the highest cross-encoder score
    fake_model.predict.return_value = [0.12, 0.96, 0.25]
    reranker._model = fake_model

    out, latency_ms = await rerank_with_timing(
        query="What is the refund window?",
        chunks=chunks,
        reranker=reranker,
        top_n=2,
    )
    assert latency_ms >= 0
    assert [c.vector_id for c in out] == ["c2", "c3"]
    assert out[0].score == 0.96


def test_get_reranker_respects_config_toggle() -> None:
    off_settings = Settings(enable_rerank=False)
    assert isinstance(get_reranker(off_settings), NoopReranker)

    cohere_settings = Settings(
        enable_rerank=True,
        rerank_provider="cohere",
        cohere_api_key="test-key",
    )
    assert isinstance(get_reranker(cohere_settings), CohereReranker)

    local_settings = Settings(enable_rerank=True, rerank_provider="cross_encoder")
    assert isinstance(get_reranker(local_settings), CrossEncoderReranker)


@pytest.mark.asyncio
async def test_missing_dependency_falls_back_gracefully() -> None:
    class _BrokenImportReranker(Reranker):
        async def rerank(
            self, query: str, chunks: list[RetrievedChunk], top_n: int = 5
        ) -> list[RetrievedChunk]:
            raise ImportError("sentence_transformers not installed")

    chunks = _sample_chunks()
    out, latency_ms = await rerank_with_timing(
        query="refund",
        chunks=chunks,
        reranker=_BrokenImportReranker(),
        top_n=2,
    )
    assert latency_ms >= 0
    assert len(out) == 2
