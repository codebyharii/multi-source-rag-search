"""Pydantic schemas for connected email sources."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class EmailSourceConnectRequest(BaseModel):
    """Payload to connect an IMAP email account."""

    host: str = Field(min_length=3, max_length=255)
    port: int = Field(default=993, ge=1, le=65535)
    username: str = Field(min_length=3, max_length=255)
    app_password: str = Field(min_length=1, max_length=512)
    label:Optional[ str ] = Field(default=None, max_length=255)


class SourceResponse(BaseModel):
    """Public source metadata (never exposes encrypted credentials)."""

    id: str
    type: str
    label: str
    status: str
    error:Optional[ str ] = None
    last_synced_at:Optional[ datetime ] = None
    last_uid: int
    created_at: datetime

    model_config = {"from_attributes": True}


class SyncResponse(BaseModel):
    """Result of an email sync run."""

    source_id: str
    status: str
    newly_indexed: int
