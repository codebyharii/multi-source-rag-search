"""The per-account question limit: counting, refunding and exempt accounts."""

from __future__ import annotations

from collections.abc import AsyncGenerator

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings
from app.db import Base
from app.models.user import User
from app.services.chat_service import _parse_suggestions_json
from app.services.usage_service import (
    LimitReached,
    consume_question,
    refund_question,
    used_questions,
)


@pytest_asyncio.fixture
async def db() -> AsyncGenerator[AsyncSession, None]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with async_sessionmaker(engine, expire_on_commit=False)() as session:
        yield session
    await engine.dispose()


async def _user(db: AsyncSession, email: str) -> User:
    user = User(email=email, password_hash="x")
    db.add(user)
    await db.commit()
    return user


@pytest.mark.asyncio
async def test_sixth_question_is_refused_and_a_refund_frees_one(db: AsyncSession) -> None:
    settings = Settings(question_limit=5, unlimited_emails="")
    user = await _user(db, "a@example.com")
    ids = [await consume_question(user, db, settings) for _ in range(5)]
    with pytest.raises(LimitReached):
        await consume_question(user, db, settings)
    assert await used_questions(user.id, db, settings) == 5
    await refund_question(ids[0], db)
    assert await consume_question(user, db, settings)


@pytest.mark.asyncio
async def test_exempt_account_is_not_counted(db: AsyncSession) -> None:
    settings = Settings(question_limit=1, unlimited_emails="Owner@example.com")
    owner = await _user(db, "owner@example.com")
    for _ in range(3):
        assert await consume_question(owner, db, settings) is None


@pytest.mark.parametrize(
    "reply",
    [
        '["Who leads it?", "What is the budget?"]',
        '["Who leads it?","What is the budget?"',
        '1. Who leads it?\n2. What is the budget?',
    ],
)
def test_suggestions_are_split_even_when_the_json_is_broken(reply: str) -> None:
    assert _parse_suggestions_json(reply) == ["Who leads it?", "What is the budget?"]
