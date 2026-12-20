"""Source management business logic (connect, list, sync, disconnect + purge)."""

from __future__ import annotations

import json

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import encrypt_secret
from app.ingestion.email_ingest import sync_email_source
from app.models.document import Document
from app.models.source import Source
from app.retrieval.vector_store import VectorStore, get_vector_store


class SourceError(Exception):
    """Domain error for source operations."""

    def __init__(self, message: str, status_code: int = 404) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


async def connect_email_source(
    user_id: str,
    host: str,
    port: int,
    username: str,
    app_password: str,
    label: str | None,
    db: AsyncSession,
    settings: Settings,
) -> Source:
    """Encrypt IMAP credentials at rest and create a connected Source row."""
    config_payload = json.dumps(
        {
            "host": host.strip(),
            "port": port,
            "username": username.strip(),
            "app_password": app_password,
        }
    )
    source = Source(
        user_id=user_id,
        type="email",
        label=(label or username).strip()[:255],
        config_encrypted=encrypt_secret(config_payload, settings),
        status="connected",
    )
    db.add(source)
    await db.commit()
    await db.refresh(source)
    return source


async def list_email_sources(user_id: str, db: AsyncSession) -> list[Source]:
    """List all email sources owned by user_id."""
    result = await db.execute(
        select(Source)
        .where(Source.user_id == user_id, Source.type == "email")
        .order_by(Source.created_at.desc())
    )
    return list(result.scalars().all())


async def get_user_source(source_id: str, user_id: str, db: AsyncSession) -> Source:
    """Fetch a single Source enforcing user_id ownership."""
    result = await db.execute(
        select(Source).where(Source.id == source_id, Source.user_id == user_id)
    )
    source = result.scalar_one_or_none()
    if source is None:
        raise SourceError("Email source not found", status_code=404)
    return source


async def trigger_email_sync(
    source_id: str,
    user_id: str,
    db: AsyncSession,
    settings: Settings,
    vector_store: VectorStore | None = None,
) -> int:
    """Verify ownership and run incremental IMAP sync."""
    await get_user_source(source_id, user_id, db)
    try:
        return await sync_email_source(source_id, db, settings, vector_store=vector_store)
    except Exception as exc:
        raise SourceError(f"IMAP sync failed: {exc}", status_code=502) from exc


async def disconnect_and_purge_source(
    source_id: str,
    user_id: str,
    db: AsyncSession,
    settings: Settings,
    vector_store: VectorStore | None = None,
) -> None:
    """Disconnect an email source and purge all its documents, chunks, and vectors."""
    source = await get_user_source(source_id, user_id, db)

    docs_result = await db.execute(
        select(Document.id).where(Document.source_id == source.id, Document.user_id == user_id)
    )
    doc_ids = list(docs_result.scalars().all())

    store = vector_store or get_vector_store(settings)
    for doc_id in doc_ids:
        store.delete_by_document(user_id=user_id, document_id=doc_id)

    await db.delete(source)
    await db.commit()
