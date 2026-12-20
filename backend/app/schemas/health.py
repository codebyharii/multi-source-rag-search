"""Pydantic response schemas for health and readiness endpoints."""

from __future__ import annotations

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Liveness probe response."""

    status: str
    service: str
    version: str
    environment: str


class ReadinessResponse(BaseModel):
    """Readiness probe response reporting dependency configuration."""

    status: str
    checks: dict[str, str]
