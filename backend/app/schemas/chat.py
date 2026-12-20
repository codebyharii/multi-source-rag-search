"""Pydantic schemas for /ask, conversations, messages, and feedback."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class AskFilters(BaseModel):
    """Optional metadata filters applied before vector and BM25 retrieval."""

    source_type: Optional[str] = None
    document_id: Optional[str] = None
    document_ids: Optional[list[str]] = None
    sender: Optional[str] = None
    filename:Optional[ str ] = None
    date_from:Optional[ str ] = None
    date_to:Optional[ str ] = None


class AskRequest(BaseModel):
    """Request payload for POST /api/v1/ask."""

    question: str = Field(min_length=1, max_length=4000)
    conversation_id:Optional[ str ] = None
    filters:Optional[ AskFilters ] = None


class CitationSchema(BaseModel):
    """Source citation returned alongside an assistant answer."""

    n: int
    doc_id: str
    filename: str
    page: int
    snippet: str
    score: float
    source_type: str


class MessageResponse(BaseModel):
    """Serialized chat message."""

    id: str
    conversation_id: str
    role: str
    content: str
    citations: list[dict[str, Any]]
    usage: dict[str, Any]
    latency_ms:Optional[ int ] = None
    feedback:Optional[ int ] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationSummary(BaseModel):
    """Conversation list item."""

    id: str
    title: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationDetail(BaseModel):
    """Conversation with its ordered messages."""

    id: str
    title: str
    created_at: datetime
    messages: list[MessageResponse]

    model_config = {"from_attributes": True}


class FeedbackRequest(BaseModel):
    """Thumbs up (1) / thumbs down (-1) / clear (null) feedback payload."""

    feedback: Optional[Literal[1, -1]]
