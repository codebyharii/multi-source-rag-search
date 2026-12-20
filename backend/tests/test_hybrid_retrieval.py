"""Unit tests for M5 hybrid retrieval: BM25, RRF fusion, and metadata filters."""

from __future__ import annotations

from datetime import datetime, timezone

from app.models.chunk import Chunk
from app.retrieval.bm25 import rank_chunks_bm25
from app.retrieval.filters import matches_metadata_filters
from app.retrieval.hybrid import reciprocal_rank_fusion
from app.retrieval.vector_store import RetrievedChunk


def test_reciprocal_rank_fusion_combines_and_reranks() -> None:
    vec_results = [
        RetrievedChunk("v1", "alpha", 0.9, {"filename": "a.pdf"}),
        RetrievedChunk("v2", "beta", 0.8, {"filename": "b.pdf"}),
    ]
    bm25_results = [
        RetrievedChunk("v2", "beta", 5.2, {"filename": "b.pdf"}),
        RetrievedChunk("v3", "gamma", 3.1, {"filename": "c.pdf"}),
    ]

    fused = reciprocal_rank_fusion([vec_results, bm25_results], top_k=3)
    # v2 appears in both lists (rank 2 + rank 1), so it must rank #1
    assert fused[0].vector_id == "v2"
    assert len(fused) == 3


def test_bm25_ranks_exact_keyword_match_highest() -> None:
    c1 = Chunk(
        document_id="d1",
        user_id="u1",
        chunk_index=0,
        text="Our annual learning budget is $1500 per employee.",
        token_count=10,
        page=1,
        metadata_json={"filename": "handbook.pdf"},
        embedding_model="all-MiniLM-L6-v2",
        vector_id="d1__c0",
    )
    c2 = Chunk(
        document_id="d1",
        user_id="u1",
        chunk_index=1,
        text="Office hours are 9:30 AM to 6:00 PM Monday to Friday.",
        token_count=12,
        page=1,
        metadata_json={"filename": "handbook.pdf"},
        embedding_model="all-MiniLM-L6-v2",
        vector_id="d1__c1",
    )
    c3 = Chunk(
        document_id="d1",
        user_id="u1",
        chunk_index=2,
        text="Code reviews require two teammate approvals before merging.",
        token_count=10,
        page=2,
        metadata_json={"filename": "handbook.pdf"},
        embedding_model="all-MiniLM-L6-v2",
        vector_id="d1__c2",
    )

    ranked = rank_chunks_bm25([c1, c2, c3], query_text="learning budget", top_k=2)
    assert len(ranked) == 1
    assert ranked[0].vector_id == "d1__c0"


def test_metadata_filters_source_sender_filename_and_date() -> None:
    meta = {
        "source_type": "email",
        "sender": "finance@company.com",
        "filename": "Q4 Budget",
    }
    created = datetime(2026, 12, 15, 10, 0, tzinfo=timezone.utc)

    assert matches_metadata_filters(
        meta,
        created,
        {"source_type": "email", "sender": "finance", "date_from": "2026-12-01"},
    )
    assert not matches_metadata_filters(meta, created, {"source_type": "file"})
    assert not matches_metadata_filters(meta, created, {"sender": "hr@company.com"})
    assert not matches_metadata_filters(meta, created, {"date_to": "2026-12-10"})
