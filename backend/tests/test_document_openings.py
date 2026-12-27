"""The first chunk (title, authors) must reach the model even when search misses it."""

from __future__ import annotations

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db import Base
from app.models.chunk import Chunk
from app.retrieval.hybrid import with_document_openings
from app.retrieval.vector_store import RetrievedChunk


@pytest.mark.asyncio
async def test_opening_chunk_is_added_and_stays_user_scoped() -> None:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_sessionmaker(engine)() as db:
        for index, text in enumerate(["Title. Priya Rao, Sam Lee", "Results"]):
            db.add(
                Chunk(
                    document_id="d1",
                    user_id="u1",
                    chunk_index=index,
                    text=text,
                    token_count=5,
                    page=1,
                    metadata_json={"document_id": "d1"},
                    embedding_model="test",
                    vector_id=f"v{index}",
                )
            )
        await db.commit()
        hit = RetrievedChunk("v1", "Results", 0.5, {"document_id": "d1"})

        for filters in (None, {"document_id": "d1"}, {"document_ids": ["d1"]}):
            found = await with_document_openings("u1", [hit], db, filters)
            assert [c.vector_id for c in found] == ["v0", "v1"]

        # An unrelated file ranking first must not hide the paper's opening.
        db.add(
            Chunk(
                document_id="d2",
                user_id="u1",
                chunk_index=0,
                text="Job description",
                token_count=5,
                page=1,
                metadata_json={"document_id": "d2"},
                embedding_model="test",
                vector_id="w0",
            )
        )
        await db.commit()
        other = RetrievedChunk("w0", "Job description", 0.9, {"document_id": "d2"})
        found = await with_document_openings("u1", [other, hit], db)
        assert sorted(c.vector_id for c in found) == ["v0", "v1", "w0"]

        assert await with_document_openings("someone-else", [], db, {"document_id": "d1"}) == []

    await engine.dispose()
