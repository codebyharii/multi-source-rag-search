"""Document business logic: upload validation, idempotency, CRUD, and reprocess."""

from __future__ import annotations

import hashlib
from pathlib import Path
import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.ingestion.parsers import ALLOWED_EXTENSIONS
from app.models.document import Document
from app.retrieval.vector_store import VectorStore, get_vector_store


class DocumentError(Exception):
    """Domain error for document validation or access issues."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _sanitize_filename(filename: str) -> str:
    """Strip directory traversal components from uploaded filenames."""
    return Path(filename).name.strip() or "untitled"


async def create_document_from_upload(
    user_id: str,
    filename: str,
    mime_type: str,
    file_bytes: bytes,
    db: AsyncSession,
    settings: Settings,
) -> tuple[Document, bool]:
    """
    Validate file type/size, check content_hash idempotency, persist bytes to disk,
    and insert a queued Document row. Returns (document, is_duplicate).
    """
    clean_name = _sanitize_filename(filename)
    ext = Path(clean_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise DocumentError(
            f"Unsupported file type '{ext}'. Allowed: .pdf, .docx, .txt, .csv, .xlsx",
            status_code=400,
        )

    if len(file_bytes) == 0:
        raise DocumentError("Uploaded file is empty.", status_code=400)

    if len(file_bytes) > settings.max_upload_bytes:
        raise DocumentError(
            f"File exceeds maximum size of {settings.max_upload_bytes // (1024 * 1024)} MB.",
            status_code=413,
        )

    content_hash = hashlib.sha256(file_bytes).hexdigest()

    # Idempotency: skip duplicate upload for the same user
    existing_result = await db.execute(
        select(Document).where(
            Document.user_id == user_id,
            Document.content_hash == content_hash,
        )
    )
    existing = existing_result.scalar_one_or_none()
    if existing is not None:
        return existing, True

    doc_id = str(uuid.uuid4())
    user_upload_dir = Path(settings.upload_dir) / user_id
    user_upload_dir.mkdir(parents=True, exist_ok=True)
    storage_path = user_upload_dir / f"{doc_id}_{clean_name}"
    storage_path.write_bytes(file_bytes)

    doc = Document(
        id=doc_id,
        user_id=user_id,
        source_type="file",
        filename=clean_name,
        mime_type=mime_type or "application/octet-stream",
        size_bytes=len(file_bytes),
        content_hash=content_hash,
        storage_path=str(storage_path),
        status="queued",
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return doc, False


async def list_user_documents(
    user_id: str,
    db: AsyncSession,
    status_filter: str | None = None,
    search: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Document], int]:
    """Return paginated documents owned by user_id."""
    filters = [Document.user_id == user_id]
    if status_filter:
        filters.append(Document.status == status_filter)
    if search:
        filters.append(Document.filename.ilike(f"%{search.strip()}%"))

    total_result = await db.execute(select(func.count(Document.id)).where(*filters))
    total = int(total_result.scalar_one())

    items_result = await db.execute(
        select(Document)
        .where(*filters)
        .order_by(Document.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(items_result.scalars().all()), total


async def get_user_document(
    document_id: str,
    user_id: str,
    db: AsyncSession,
) -> Document:
    """Fetch a single document, enforcing per-user ownership."""
    result = await db.execute(
        select(Document).where(Document.id == document_id, Document.user_id == user_id)
    )
    doc = result.scalar_one_or_none()
    if doc is None:
        raise DocumentError("Document not found", status_code=404)
    return doc


async def delete_user_document(
    document_id: str,
    user_id: str,
    db: AsyncSession,
    settings: Settings,
    vector_store: VectorStore | None = None,
) -> None:
    """Delete a user's document, its chunks (cascade), vectors, and stored file."""
    doc = await get_user_document(document_id, user_id, db)

    store = vector_store or get_vector_store(settings)
    store.delete_by_document(user_id=user_id, document_id=doc.id)

    storage_path = Path(doc.storage_path)
    if storage_path.exists():
        storage_path.unlink(missing_ok=True)

    await db.delete(doc)
    await db.commit()


async def mark_document_for_reprocess(
    document_id: str,
    user_id: str,
    db: AsyncSession,
) -> Document:
    """Reset document status to 'queued' before re-running ingestion."""
    doc = await get_user_document(document_id, user_id, db)
    doc.status = "queued"
    doc.error = None
    await db.commit()
    await db.refresh(doc)
    return doc
