"""Pydantic schemas for RAG evaluation runs."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


class EvalRunRequest(BaseModel):
    """Configuration for triggering an evaluation run."""

    enable_hybrid: bool = True
    enable_rerank: bool = True
    top_k: int = Field(default=5, ge=1, le=20)
    document_id: Optional[str] = None
    questions: Optional[list[str]] = None


class EvalRunResponse(BaseModel):
    """Serialized evaluation run summary and per-question results."""

    id: str
    config: dict[str, Any]
    hit_rate: float
    mrr: float
    faithfulness: float
    results: list[dict[str, Any]]
    created_at: datetime

    model_config = {"from_attributes": True}
