"""Pydantic schemas for document upload, listing, and status."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class DocumentResponse(BaseModel):
    """Public representation of an uploaded document."""

    id: str
    source_type: str
    filename: str
    mime_type: str
    size_bytes: int
    status: str
    error:Optional[ str ] = None
    page_count: int
    chunk_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class DocumentListResponse(BaseModel):
    """Paginated list of user documents."""

    items: list[DocumentResponse]
    total: int
    limit: int
    offset: int


class UploadResponse(BaseModel):
    """Response returned immediately after queueing an uploaded file."""

    document_id: str
    filename: str
    status: str
    duplicate: bool = False
