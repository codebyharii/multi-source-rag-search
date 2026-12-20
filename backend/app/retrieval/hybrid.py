"""Hybrid search combining Vector + BM25 via RRF, followed by optional Reranking."""

from __future__ import annotations

from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.retrieval.bm25 import bm25_search
from app.retrieval.filters import matches_metadata_filters
from app.retrieval.reranker import Reranker, get_reranker, rerank_with_timing
from app.retrieval.vector_store import RetrievedChunk, VectorStore

RRF_K = 60


def reciprocal_rank_fusion(
    ranked_lists: list[list[RetrievedChunk]],
    top_k: int = 5,
    rrf_k: int = RRF_K,
) -> list[RetrievedChunk]:
    """
    Merge multiple ranked chunk lists using RRF:
        score(d) = sum(1 / (rrf_k + rank))
    where rank is 1-indexed within each list.
    """
    scores: dict[str, float] = {}
    chunks_by_id: dict[str, RetrievedChunk] = {}

    for chunk_list in ranked_lists:
        for rank, chunk in enumerate(chunk_list, start=1):
            scores[chunk.vector_id] = scores.get(chunk.vector_id, 0.0) + 1.0 / (rrf_k + rank)
            if chunk.vector_id not in chunks_by_id:
                chunks_by_id[chunk.vector_id] = chunk

    sorted_ids = sorted(scores.keys(), key=lambda vid: scores[vid], reverse=True)

    fused: list[RetrievedChunk] = []
    for vid in sorted_ids[:top_k]:
        orig = chunks_by_id[vid]
        fused.append(
            RetrievedChunk(
                vector_id=orig.vector_id,
                text=orig.text,
                score=round(scores[vid], 6),
                metadata=orig.metadata,
            )
        )
    return fused


async def hybrid_retrieve(
    user_id: str,
    query_text: str,
    db: AsyncSession,
    vector_store: VectorStore,
    settings: Settings,
    filters: dict[str, Any] | None = None,
    top_k: int | None = None,
    reranker: Reranker | None = None,
) -> list[RetrievedChunk]:
    """
    Execute metadata-filtered hybrid retrieval + optional rerank:
    1. Vector top-k (k=candidate_k)
    2. BM25 top-k (k=candidate_k) when enable_hybrid_search is True
    3. RRF fusion -> candidate_k
    4. Cross-encoder / Cohere rerank -> final top_k (when enable_rerank is True)
    """
    final_k = top_k or settings.retrieval_top_k
    candidate_k = max(final_k, settings.retrieval_candidate_k)

    vector_candidates = vector_store.query(
        user_id=user_id,
        query_text=query_text,
        top_k=candidate_k,
        filters=filters,
    )
    vector_filtered = [
        c for c in vector_candidates if matches_metadata_filters(c.metadata, None, filters)
    ]

    if not settings.enable_hybrid_search:
        candidates = vector_filtered[:candidate_k]
    else:
        bm25_candidates = await bm25_search(
            user_id=user_id,
            query_text=query_text,
            db=db,
            top_k=candidate_k,
            filters=filters,
        )
        if bm25_candidates:
            candidates = reciprocal_rank_fusion(
                [vector_filtered, bm25_candidates], top_k=candidate_k
            )
        else:
            candidates = vector_filtered[:candidate_k]

    if not candidates or not settings.enable_rerank:
        return candidates[:final_k]

    active_reranker = reranker or get_reranker(settings)
    reranked, _latency_ms = await rerank_with_timing(
        query=query_text,
        chunks=candidates,
        reranker=active_reranker,
        top_n=final_k,
    )
    return reranked
