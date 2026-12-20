"""Swappable Reranker interface with Cross-Encoder, Cohere, and Noop implementations."""

from __future__ import annotations

from abc import ABC, abstractmethod
import asyncio
import time
from typing import Any

import httpx
import structlog

from app.core.config import Settings, get_settings
from app.retrieval.vector_store import RetrievedChunk

logger = structlog.get_logger(__name__)


class Reranker(ABC):
    """Abstract reranker interface for top-20 -> top-n precision boosting."""

    @abstractmethod
    async def rerank(
        self,
        query: str,
        chunks: list[RetrievedChunk],
        top_n: int = 5,
    ) -> list[RetrievedChunk]:
        """Score and reorder candidate chunks, returning top_n."""


class NoopReranker(Reranker):
    """Pass-through reranker used when reranking is toggled off."""

    async def rerank(
        self,
        query: str,
        chunks: list[RetrievedChunk],
        top_n: int = 5,
    ) -> list[RetrievedChunk]:
        return chunks[:top_n]


class CrossEncoderReranker(Reranker):
    """Local cross-encoder reranker (default: BAAI/bge-reranker-base)."""

    def __init__(self, model_name: str = "BAAI/bge-reranker-base") -> None:
        self._model_name = model_name
        self._model: Any = None

    def _get_model(self) -> Any:
        if self._model is None:
            from sentence_transformers import CrossEncoder

            self._model = CrossEncoder(self._model_name)
        return self._model

    def _predict_sync(self, query: str, texts: list[str]) -> list[float]:
        model = self._get_model()
        pairs = [(query, text) for text in texts]
        scores = model.predict(pairs)
        return [float(s) for s in scores]

    async def rerank(
        self,
        query: str,
        chunks: list[RetrievedChunk],
        top_n: int = 5,
    ) -> list[RetrievedChunk]:
        if not chunks:
            return []

        texts = [c.text for c in chunks]
        scores = await asyncio.to_thread(self._predict_sync, query, texts)

        scored = [
            RetrievedChunk(
                vector_id=chunk.vector_id,
                text=chunk.text,
                score=round(score, 6),
                metadata=chunk.metadata,
            )
            for chunk, score in zip(chunks, scores)
        ]
        scored.sort(key=lambda c: c.score, reverse=True)
        return scored[:top_n]


class CohereReranker(Reranker):
    """Hosted Cohere Rerank API implementation."""

    def __init__(self, api_key: str, model: str = "rerank-english-v3.0") -> None:
        self._api_key = api_key
        self._model = model

    async def rerank(
        self,
        query: str,
        chunks: list[RetrievedChunk],
        top_n: int = 5,
    ) -> list[RetrievedChunk]:
        if not chunks:
            return []

        payload = {
            "model": self._model,
            "query": query,
            "documents": [c.text for c in chunks],
            "top_n": min(top_n, len(chunks)),
        }
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://api.cohere.com/v2/rerank",
                headers=headers,
                json=payload,
            )
            response.raise_for_status()
            data = response.json()

        reranked: list[RetrievedChunk] = []
        for item in data.get("results", []):
            idx = int(item["index"])
            orig = chunks[idx]
            reranked.append(
                RetrievedChunk(
                    vector_id=orig.vector_id,
                    text=orig.text,
                    score=round(float(item["relevance_score"]), 6),
                    metadata=orig.metadata,
                )
            )
        return reranked


def get_reranker(settings: Settings | None = None) -> Reranker:
    """Factory returning the configured Reranker implementation."""
    cfg = settings or get_settings()
    if not cfg.enable_rerank or cfg.rerank_provider == "noop":
        return NoopReranker()
    if cfg.rerank_provider == "cohere" and cfg.cohere_api_key:
        return CohereReranker(api_key=cfg.cohere_api_key)
    return CrossEncoderReranker(model_name=cfg.rerank_model)


async def rerank_with_timing(
    query: str,
    chunks: list[RetrievedChunk],
    reranker: Reranker,
    top_n: int = 5,
) -> tuple[list[RetrievedChunk], int]:
    """
    Execute reranking and measure latency in milliseconds.
    Falls back to Noop truncation if local model dependencies are unavailable.
    """
    start = time.perf_counter()
    try:
        results = await reranker.rerank(query=query, chunks=chunks, top_n=top_n)
    except ImportError as exc:
        logger.warning("reranker_dependency_missing_falling_back", error=str(exc))
        results = chunks[:top_n]
    latency_ms = int((time.perf_counter() - start) * 1000)

    logger.info(
        "rerank_completed",
        provider=type(reranker).__name__,
        candidates=len(chunks),
        returned=len(results),
        latency_ms=latency_ms,
    )
    return results, latency_ms
