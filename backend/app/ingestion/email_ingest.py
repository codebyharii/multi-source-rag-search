"""IMAP incremental email fetching and RAG indexing."""

from __future__ import annotations

import asyncio
import hashlib
import imaplib
import json
import uuid
from datetime import datetime, timezone
from typing import Any

import structlog
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import decrypt_secret
from app.ingestion.chunker import chunk_pages
from app.ingestion.parsers import ParsedPage
from app.ingestion.parsers.email_parser import ParsedEmail, parse_raw_email
from app.models.chunk import Chunk
from app.models.document import Document
from app.models.source import Source
from app.retrieval.vector_store import VectorRecord, VectorStore, get_vector_store

logger = structlog.get_logger(__name__)


def fetch_imap_messages_sync(
    host: str,
    port: int,
    username: str,
    password: str,
    since_uid: int = 0,
    max_messages: int = 50,
) -> tuple[list[tuple[int, ParsedEmail]], int]:
    """
    Connect to IMAP over SSL and fetch messages with UID > since_uid.
    Returns ([(uid, ParsedEmail), ...], highest_uid).
    """
    fetched: list[tuple[int, ParsedEmail]] = []
    highest_uid = since_uid

    with imaplib.IMAP4_SSL(host=host, port=port) as client:
        client.login(username, password)
        client.select("INBOX", readonly=True)

        search_criteria = f"UID {since_uid + 1}:*" if since_uid > 0 else "ALL"
        imap_client: Any = client
        status, data = imap_client.uid("search", None, search_criteria)
        if status != "OK" or not data or not data[0]:
            return [], highest_uid

        uids = [int(u) for u in data[0].split() if int(u) > since_uid]
        uids = uids[-max_messages:]

        for uid in uids:
            res_status, msg_data = client.uid("fetch", str(uid), "(RFC822)")
            if res_status != "OK" or not msg_data:
                continue
            raw_bytes = None
            for item in msg_data:
                if isinstance(item, tuple) and len(item) >= 2:
                    raw_bytes = item[1]
                    break
            if raw_bytes:
                parsed = parse_raw_email(raw_bytes)
                fetched.append((uid, parsed))
                if uid > highest_uid:
                    highest_uid = uid

    return fetched, highest_uid


async def sync_email_source(
    source_id: str,
    db: AsyncSession,
    settings: Settings,
    vector_store: VectorStore | None = None,
) -> int:
    """
    Incrementally sync emails for a Source and index them into Postgres + VectorStore.
    Returns count of newly indexed emails.
    """
    result = await db.execute(select(Source).where(Source.id == source_id))
    source = result.scalar_one_or_none()
    if source is None:
        return 0

    source.status = "syncing"
    source.error = None
    await db.commit()

    store = vector_store or get_vector_store(settings)
    indexed_count = 0

    try:
        cfg = json.loads(decrypt_secret(source.config_encrypted, settings))
        messages, highest_uid = await asyncio.to_thread(
            fetch_imap_messages_sync,
            cfg["host"],
            int(cfg.get("port", 993)),
            cfg["username"],
            cfg["app_password"],
            source.last_uid,
        )

        for _uid, email_item in messages:
            if not email_item.body:
                continue

            full_text = (
                f"Subject: {email_item.subject}\n"
                f"From: {email_item.sender}\n"
                f"Date: {email_item.date}\n\n"
                f"{email_item.body}"
            )
            hash_basis = email_item.message_id or full_text
            content_hash = hashlib.sha256(hash_basis.encode("utf-8")).hexdigest()

            existing = await db.execute(
                select(Document).where(
                    Document.user_id == source.user_id,
                    Document.content_hash == content_hash,
                )
            )
            if existing.scalar_one_or_none() is not None:
                continue

            doc_id = str(uuid.uuid4())
            text_chunks = chunk_pages(
                [ParsedPage(page=1, text=full_text)],
                chunk_size=settings.chunk_size_chars,
                overlap=settings.chunk_overlap_chars,
            )

            doc = Document(
                id=doc_id,
                user_id=source.user_id,
                source_id=source.id,
                source_type="email",
                filename=email_item.subject[:255],
                mime_type="message/rfc822",
                size_bytes=len(full_text.encode("utf-8")),
                content_hash=content_hash,
                storage_path=f"imap://{source.id}/{doc_id}",
                status="ready",
                page_count=1,
                chunk_count=len(text_chunks),
            )
            db.add(doc)

            vector_records: list[VectorRecord] = []
            for item in text_chunks:
                vector_id = f"{doc_id}__c{item.chunk_index}"
                metadata = {
                    "user_id": source.user_id,
                    "source_type": "email",
                    "document_id": doc_id,
                    "filename": email_item.subject[:255],
                    "page": 1,
                    "chunk_index": item.chunk_index,
                    "sender": email_item.sender,
                    "date": email_item.date,
                    "subject": email_item.subject,
                }
                db.add(
                    Chunk(
                        document_id=doc_id,
                        user_id=source.user_id,
                        chunk_index=item.chunk_index,
                        text=item.text,
                        token_count=item.token_count,
                        page=1,
                        metadata_json=metadata,
                        embedding_model=settings.embedding_model,
                        vector_id=vector_id,
                    )
                )
                vector_records.append(
                    VectorRecord(vector_id=vector_id, text=item.text, metadata=metadata)
                )

            store.upsert_chunks(vector_records)
            indexed_count += 1

        source.last_uid = highest_uid
        source.last_synced_at = datetime.now(timezone.utc)
        source.status = "connected"
        await db.commit()
        logger.info("email_source_synced", source_id=source.id, indexed=indexed_count)
        return indexed_count
    except Exception as exc:
        await db.rollback()
        err_result = await db.execute(select(Source).where(Source.id == source_id))
        err_source = err_result.scalar_one_or_none()
        if err_source is not None:
            err_source.status = "error"
            err_source.error = str(exc)
            await db.commit()
        logger.error("email_source_sync_failed", source_id=source_id, error=str(exc))
        raise
