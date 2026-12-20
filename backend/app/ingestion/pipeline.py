"""End-to-end document ingestion pipeline: parse -> chunk -> embed -> store."""

from __future__ import annotations

import asyncio
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
import structlog

from app.core.config import Settings
from app.models.chunk import Chunk
from app.models.document import Document
from app.ingestion.chunker import chunk_pages
from app.ingestion.parsers import parse_document
from app.retrieval.vector_store import VectorRecord, VectorStore, get_vector_store

logger = structlog.get_logger(__name__)


async def run_ingestion_pipeline(
    document_id: str,
    db: AsyncSession,
    settings: Settings,
    vector_store: VectorStore | None = None,
) -> Document | None:
    """
    Process a queued/reprocessing document:
    1. Mark status = 'processing'
    2. Parse file bytes from disk
    3. Chunk text with overlap
    4. Persist Chunk rows in Postgres and embeddings in VectorStore
    5. Mark status = 'ready' (or 'failed' with error message)
    """
    result = await db.execute(select(Document).where(Document.id == document_id))
    doc = result.scalar_one_or_none()
    if doc is None:
        return None

    doc.status = "processing"
    doc.error = None
    await db.commit()

    store = vector_store or get_vector_store(settings)

    try:
        file_path = Path(doc.storage_path)
        file_bytes = file_path.read_bytes()

        pages = parse_document(file_bytes, doc.filename)
        if not pages:
            raise ValueError("No readable text found in document.")

        text_chunks = chunk_pages(
            pages,
            chunk_size=settings.chunk_size_chars,
            overlap=settings.chunk_overlap_chars,
        )

        # Clear prior chunks/vectors if this is a reprocess run
        await db.execute(delete(Chunk).where(Chunk.document_id == doc.id))
        await asyncio.to_thread(store.delete_by_document, user_id=doc.user_id, document_id=doc.id)

        vector_records: list[VectorRecord] = []
        for item in text_chunks:
            vector_id = f"{doc.id}__c{item.chunk_index}"
            metadata = {
                "user_id": doc.user_id,
                "source_type": doc.source_type,
                "document_id": doc.id,
                "filename": doc.filename,
                "page": item.page,
                "chunk_index": item.chunk_index,
            }
            db.add(
                Chunk(
                    document_id=doc.id,
                    user_id=doc.user_id,
                    chunk_index=item.chunk_index,
                    text=item.text,
                    token_count=item.token_count,
                    page=item.page,
                    metadata_json=metadata,
                    embedding_model=settings.embedding_model,
                    vector_id=vector_id,
                )
            )
            vector_records.append(
                VectorRecord(vector_id=vector_id, text=item.text, metadata=metadata)
            )

        # Embedding is CPU-bound (and downloads the model on first use): keep the event loop free.
        await asyncio.to_thread(store.upsert_chunks, vector_records)

        doc.page_count = len(pages)
        doc.chunk_count = len(text_chunks)
        doc.status = "ready"
        await db.commit()
        await db.refresh(doc)
        logger.info(
            "document_ingested",
            document_id=doc.id,
            pages=doc.page_count,
            chunks=doc.chunk_count,
        )
        return doc
    except Exception as exc:
        await db.rollback()
        failed_result = await db.execute(select(Document).where(Document.id == document_id))
        failed_doc = failed_result.scalar_one_or_none()
        if failed_doc is not None:
            failed_doc.status = "failed"
            failed_doc.error = str(exc)
            await db.commit()
            await db.refresh(failed_doc)
        logger.error("document_ingestion_failed", document_id=document_id, error=str(exc))
        return failed_doc
