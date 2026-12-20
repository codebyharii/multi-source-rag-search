"""Metadata filtering helpers shared across vector and BM25 retrieval."""

from __future__ import annotations

from datetime import datetime
from typing import Any


def matches_metadata_filters(
    metadata: dict[str, Any],
    created_at: datetime | None,
    filters: dict[str, Any] | None,
) -> bool:
    """Return True if chunk metadata satisfies all active filters."""
    if not filters:
        return True

    if filters.get("source_type") and metadata.get("source_type") != filters["source_type"]:
        return False

    if filters.get("document_ids") and metadata.get("document_id") not in filters["document_ids"]:
        return False

    if filters.get("document_id") and metadata.get("document_id") != filters["document_id"]:
        return False

    if filters.get("sender"):
        sender_val = str(metadata.get("sender", "")).lower()
        if str(filters["sender"]).lower() not in sender_val:
            return False

    if filters.get("filename"):
        file_val = str(metadata.get("filename", "")).lower()
        if str(filters["filename"]).lower() not in file_val:
            return False

    if created_at is not None:
        date_from = filters.get("date_from")
        date_to = filters.get("date_to")
        if date_from and created_at.date().isoformat() < str(date_from):
            return False
        if date_to and created_at.date().isoformat() > str(date_to):
            return False

    return True
