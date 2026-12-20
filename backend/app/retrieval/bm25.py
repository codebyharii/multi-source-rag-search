"""BM25 keyword retrieval over user-isolated Postgres chunks."""

from __future__ import annotations

import re
from typing import Any

from rank_bm25 import BM25Okapi
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.chunk import Chunk
from app.retrieval.filters import matches_metadata_filters
from app.retrieval.vector_store import RetrievedChunk

TOKEN_PATTERN = re.compile(r"[a-z0-9]+")


def tokenize(text: str) -> list[str]:
    """Lowercase alphanumeric tokenizer for BM25."""
    return TOKEN_PATTERN.findall(text.lower())


def rank_chunks_bm25(
    chunks: list[Chunk],
    query_text: str,
    top_k: int = 20,
) -> list[RetrievedChunk]:
    """Score a pre-filtered list of Chunk ORM rows with BM25Okapi."""
    if not chunks:
        return []

    query_tokens = tokenize(query_text)
    if not query_tokens:
        return []

    corpus_tokens = [tokenize(c.text) for c in chunks]
    bm25 = BM25Okapi(corpus_tokens)
    scores = bm25.get_scores(query_tokens)

    scored_pairs = [
        (chunk, float(score))
        for chunk, score in zip(chunks, scores)
        if float(score) > 0.0
    ]
    scored_pairs.sort(key=lambda pair: pair[1], reverse=True)

    results: list[RetrievedChunk] = []
    for chunk, score in scored_pairs[:top_k]:
        results.append(
            RetrievedChunk(
                vector_id=chunk.vector_id,
                text=chunk.text,
                score=round(score, 4),
                metadata=dict(chunk.metadata_json or {}),
            )
        )
    return results


async def bm25_search(
    user_id: str,
    query_text: str,
    db: AsyncSession,
    top_k: int = 20,
    filters: dict[str, Any] | None = None,
) -> list[RetrievedChunk]:
    """Fetch user's chunks from DB, apply metadata filters, and rank via BM25."""
    stmt = select(Chunk).where(Chunk.user_id == user_id)
    if filters and filters.get("document_ids"):
        stmt = stmt.where(Chunk.document_id.in_(filters["document_ids"]))
    elif filters and filters.get("document_id"):
        stmt = stmt.where(Chunk.document_id == filters["document_id"])

    result = await db.execute(stmt)
    all_chunks = list(result.scalars().all())
    filtered = [
        c
        for c in all_chunks
        if matches_metadata_filters(dict(c.metadata_json or {}), c.created_at, filters)
    ]
    return rank_chunks_bm25(filtered, query_text=query_text, top_k=top_k)
