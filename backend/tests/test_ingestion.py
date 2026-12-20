"""Unit and integration tests for M2 document parsing, chunking, and /api/v1/documents."""

from __future__ import annotations

from collections.abc import AsyncGenerator
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings, get_settings
from app.db import Base, get_db
from app.ingestion.chunker import chunk_pages
from app.ingestion.parsers import ParsedPage, parse_document
from app.main import app


def test_parse_txt_and_chunk_pages() -> None:
    content = b"First paragraph with details.\n\nSecond paragraph with more context."
    pages = parse_document(content, "notes.txt")
    assert len(pages) == 1
    assert pages[0].page == 1

    chunks = chunk_pages(
        [ParsedPage(page=1, text="A" * 120 + "\n\n" + "B" * 120)],
        chunk_size=150,
        overlap=20,
    )
    assert len(chunks) == 2
    assert chunks[0].chunk_index == 0
    assert chunks[1].chunk_index == 1


@pytest_asyncio.fixture
async def client(tmp_path: Path) -> AsyncGenerator[AsyncClient, None]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False
    )

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    test_settings = Settings(
        upload_dir=str(tmp_path / "uploads"),
        chroma_persist_dir=str(tmp_path / "chroma"),
    )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_settings] = lambda: test_settings

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
    await engine.dispose()


async def _register_and_get_token(client: AsyncClient, email: str) -> str:
    res = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "strongpassword123"},
    )
    assert res.status_code == 201
    return str(res.json()["access_token"])


@pytest.mark.asyncio
async def test_document_upload_idempotency_and_user_isolation(client: AsyncClient) -> None:
    token_a = await _register_and_get_token(client, "usera@example.com")
    token_b = await _register_and_get_token(client, "userb@example.com")

    mock_store = MagicMock()
    with (
        patch("app.api.v1.documents._dispatch_ingestion", return_value=None),
        patch("app.services.document_service.get_vector_store", return_value=mock_store),
    ):
        # Unsupported extension rejected
        bad_res = await client.post(
            "/api/v1/documents/upload",
            headers={"Authorization": f"Bearer {token_a}"},
            files={"file": ("malware.exe", b"binary", "application/octet-stream")},
        )
        assert bad_res.status_code == 400

        # Valid TXT upload
        up_res = await client.post(
            "/api/v1/documents/upload",
            headers={"Authorization": f"Bearer {token_a}"},
            files={"file": ("handbook.txt", b"Hello RAG world!", "text/plain")},
        )
        assert up_res.status_code == 202
        doc_id = up_res.json()["document_id"]
        assert up_res.json()["duplicate"] is False

        # Duplicate upload by same user returns duplicate=True
        dup_res = await client.post(
            "/api/v1/documents/upload",
            headers={"Authorization": f"Bearer {token_a}"},
            files={"file": ("handbook.txt", b"Hello RAG world!", "text/plain")},
        )
        assert dup_res.status_code == 202
        assert dup_res.json()["duplicate"] is True
        assert dup_res.json()["document_id"] == doc_id

        # User B cannot access User A's document (per-user isolation)
        other_get = await client.get(
            f"/api/v1/documents/{doc_id}",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert other_get.status_code == 404

        # User A can list and delete their document
        list_res = await client.get(
            "/api/v1/documents",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert list_res.status_code == 200
        assert list_res.json()["total"] == 1

        del_res = await client.delete(
            f"/api/v1/documents/{doc_id}",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert del_res.status_code == 200
        mock_store.delete_by_document.assert_called_once()
