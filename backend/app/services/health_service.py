"""Service functions for application health and readiness checks."""

from __future__ import annotations

from app.core.config import Settings
from app.schemas.health import HealthResponse, ReadinessResponse


def get_liveness_status(settings: Settings) -> HealthResponse:
    """Return basic liveness metadata for the API process."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
    )


def get_readiness_status(settings: Settings) -> ReadinessResponse:
    """
    Return readiness status.
    In M0, validates that core configuration values are present;
    live DB/Redis/VectorDB pings will be wired as each service is integrated.
    """
    checks = {
        "config": "ok",
        "database_configured": "ok" if settings.database_url else "missing",
        "redis_configured": "ok" if settings.redis_url else "missing",
        "vector_store": settings.vector_store,
    }
    overall = "ready" if all(v != "missing" for v in checks.values()) else "not_ready"
    return ReadinessResponse(status=overall, checks=checks)
