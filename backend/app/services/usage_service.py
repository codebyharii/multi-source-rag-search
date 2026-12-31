"""Per-account question limit, so a public demo cannot use up the free model quota."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.models.ask_usage import AskUsage
from app.models.user import User


class LimitReached(Exception):
    def __init__(self, limit: int, hours: int) -> None:
        period = f" in the last {hours} hours" if hours else ""
        super().__init__(
            f"You have used all {limit} questions{period}. This is a demo with a question limit."
        )


def is_unlimited(user: User, settings: Settings) -> bool:
    allowed = {e.strip().lower() for e in settings.unlimited_emails.split(",") if e.strip()}
    return settings.question_limit <= 0 or user.email.lower() in allowed


def _in_window(user_id: str, hours: int) -> list:  # type: ignore[type-arg]
    where = [AskUsage.user_id == user_id]
    if hours > 0:  # 0 means the limit never resets
        where.append(AskUsage.created_at >= datetime.now(timezone.utc) - timedelta(hours=hours))
    return where


async def used_questions(user_id: str, db: AsyncSession, settings: Settings) -> int:
    where = _in_window(user_id, settings.question_limit_window_hours)
    return int(await db.scalar(select(func.count(AskUsage.id)).where(*where)) or 0)


async def consume_question(user: User, db: AsyncSession, settings: Settings) -> str | None:
    """Count one question. Returns its id for a refund, or None for unlimited accounts."""
    if is_unlimited(user, settings):
        return None
    # Insert first, then count, so two requests at once cannot both slip under the limit.
    row = AskUsage(user_id=user.id)
    db.add(row)
    await db.commit()
    if await used_questions(user.id, db, settings) > settings.question_limit:
        await refund_question(row.id, db)
        raise LimitReached(settings.question_limit, settings.question_limit_window_hours)
    return row.id


async def refund_question(usage_id: str | None, db: AsyncSession) -> None:
    """Give the question back when we failed to answer it."""
    if usage_id:
        await db.execute(delete(AskUsage).where(AskUsage.id == usage_id))
        await db.commit()
