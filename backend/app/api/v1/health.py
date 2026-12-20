"""Health and readiness endpoints under /api/v1."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.health import HealthResponse, ReadinessResponse
from app.services.health_service import get_liveness_status, get_readiness_status

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Liveness check: confirms the FastAPI process is up."""
    return get_liveness_status(settings)


@router.get("/ready", response_model=ReadinessResponse)
def readiness_check(settings: Settings = Depends(get_settings)) -> ReadinessResponse:
    """Readiness check: confirms required configuration and dependencies."""
    return get_readiness_status(settings)
