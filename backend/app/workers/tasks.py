"""Background worker tasks (ARQ + Redis, with in-process fallback)."""

from __future__ import annotations

from typing import Any

from arq.connections import RedisSettings, create_pool
import structlog

from app.core.config import get_settings
from app.db import AsyncSessionLocal
from app.ingestion.pipeline import run_ingestion_pipeline

logger = structlog.get_logger(__name__)


async def ingest_document_task(_ctx: dict[str, Any], document_id: str) -> None:
    """ARQ worker job: run ingestion pipeline for a document_id."""
    settings = get_settings()
    async with AsyncSessionLocal() as db:
        await run_ingestion_pipeline(document_id=document_id, db=db, settings=settings)


async def run_ingestion_in_process(document_id: str) -> None:
    """Fallback background task when Redis/ARQ is unavailable in local dev."""
    settings = get_settings()
    async with AsyncSessionLocal() as db:
        await run_ingestion_pipeline(document_id=document_id, db=db, settings=settings)


async def try_enqueue_arq(document_id: str) -> bool:
    """Attempt to enqueue ingestion on Redis/ARQ; return False if Redis is unreachable."""
    settings = get_settings()
    try:
        pool = await create_pool(RedisSettings.from_dsn(settings.redis_url))
        await pool.enqueue_job("ingest_document_task", document_id)
        await pool.aclose()
        return True
    except Exception as exc:
        logger.warning("arq_enqueue_unavailable_falling_back", error=str(exc))
        return False


class WorkerSettings:
    """ARQ worker configuration (`arq app.workers.tasks.WorkerSettings`)."""

    functions = [ingest_document_task]
    redis_settings = RedisSettings.from_dsn(get_settings().redis_url)
