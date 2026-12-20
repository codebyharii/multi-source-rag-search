"""Unit and integration tests for M4 email parsing, encryption, and /sources/email API."""

from __future__ import annotations

from collections.abc import AsyncGenerator
from unittest.mock import MagicMock, patch

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.core.security import decrypt_secret, encrypt_secret
from app.db import Base, get_db
from app.ingestion.parsers.email_parser import ParsedEmail, parse_raw_email
from app.main import app


def test_parse_raw_email_strips_quotes_and_signature() -> None:
    raw = (
        b"From: boss@company.com\r\n"
        b"To: hari@company.com\r\n"
        b"Subject: Q4 Budget Approval\r\n"
        b"Date: Mon, 20 Dec 2026 10:00:00 +0000\r\n"
        b"Message-ID: <msg-123@company.com>\r\n"
        b"Content-Type: text/plain; charset=utf-8\r\n\r\n"
        b"Approved for $5,000.\n\n"
        b"On Sun, 19 Dec 2026, Hari wrote:\n"
        b"> Can we approve the budget?\n"
        b"-- \n"
        b"Sent from mobile"
    )
    parsed = parse_raw_email(raw)
    assert parsed.subject == "Q4 Budget Approval"
    assert parsed.sender == "boss@company.com"
    assert "Approved for $5,000." in parsed.body
    assert "Can we approve" not in parsed.body
    assert "Sent from mobile" not in parsed.body


def test_fernet_secret_roundtrip() -> None:
    settings = get_settings()
    cipher = encrypt_secret("my-app-password-123", settings)
    assert cipher != "my-app-password-123"
    assert decrypt_secret(cipher, settings) == "my-app-password-123"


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
async def test_email_source_connect_sync_isolation_and_disconnect(client: AsyncClient) -> None:
    token_a = await _register(client, "user1@example.com")
    token_b = await _register(client, "user2@example.com")

    # 1. Connect email source
    connect_res = await client.post(
        "/api/v1/sources/email",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "host": "imap.gmail.com",
            "port": 993,
            "username": "user1@gmail.com",
            "app_password": "secret-app-password",
            "label": "Work Gmail",
        },
    )
    assert connect_res.status_code == 201
    source_id = connect_res.json()["id"]
    assert "app_password" not in connect_res.text

    # 2. Sync emails (mock IMAP & VectorStore)
    fake_emails = [
        (
            101,
            ParsedEmail(
                message_id="<m101@gmail.com>",
                subject="Sprint Review Notes",
                sender="pm@company.com",
                recipient="user1@gmail.com",
                date="Mon, 20 Dec 2026 09:00:00 +0000",
                body="Release is scheduled for Friday.",
            ),
        )
    ]
    mock_store = MagicMock()
    with (
        patch(
            "app.ingestion.email_ingest.fetch_imap_messages_sync",
            return_value=(fake_emails, 101),
        ),
        patch("app.ingestion.email_ingest.get_vector_store", return_value=mock_store),
        patch("app.services.source_service.get_vector_store", return_value=mock_store),
    ):
        sync_res = await client.post(
            f"/api/v1/sources/email/{source_id}/sync",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert sync_res.status_code == 200
        assert sync_res.json()["newly_indexed"] == 1
        mock_store.upsert_chunks.assert_called_once()

        # User B cannot sync or delete User A's source
        other_sync = await client.post(
            f"/api/v1/sources/email/{source_id}/sync",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert other_sync.status_code == 404

        # Disconnect & purge
        del_res = await client.delete(
            f"/api/v1/sources/email/{source_id}",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert del_res.status_code == 200
        mock_store.delete_by_document.assert_called_once()
