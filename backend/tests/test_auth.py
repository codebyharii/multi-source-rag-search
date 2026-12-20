"""Integration tests for /api/v1/auth endpoints (register, login, refresh, logout, me)."""

from __future__ import annotations

from collections.abc import AsyncGenerator

from httpx import ASGITransport, AsyncClient
import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import Base, get_db
from app.main import app


@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    """Create an isolated in-memory SQLite DB and override get_db for each test."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False
    )

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
    await engine.dispose()


@pytest.mark.asyncio
async def test_register_login_me_refresh_and_logout_flow(client: AsyncClient) -> None:
    # 1. Register
    reg_res = await client.post(
        "/api/v1/auth/register",
        json={"email": "hari@example.com", "password": "strongpassword123"},
    )
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert reg_data["user"]["email"] == "hari@example.com"
    assert reg_data["access_token"]
    assert "refresh_token" in reg_res.cookies

    # 2. Duplicate registration rejected
    dup_res = await client.post(
        "/api/v1/auth/register",
        json={"email": "hari@example.com", "password": "strongpassword123"},
    )
    assert dup_res.status_code == 409

    # 3. Wrong password returns 401
    bad_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "hari@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # 4. Valid login
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "hari@example.com", "password": "strongpassword123"},
    )
    assert login_res.status_code == 200
    access_token = login_res.json()["access_token"]

    # 5. /me requires valid Bearer token
    unauth_me = await client.get("/api/v1/auth/me")
    assert unauth_me.status_code == 401

    me_res = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "hari@example.com"

    # 6. Refresh rotates token
    old_cookie = login_res.cookies["refresh_token"]
    refresh_res = await client.post("/api/v1/auth/refresh")
    assert refresh_res.status_code == 200
    new_access = refresh_res.json()["access_token"]
    assert new_access

    # Reusing the old rotated refresh token must fail
    reuse_res = await client.post(
        "/api/v1/auth/refresh",
        cookies={"refresh_token": old_cookie},
    )
    assert reuse_res.status_code == 401

    # 7. Logout revokes token
    logout_res = await client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {new_access}"},
    )
    assert logout_res.status_code == 200
    assert logout_res.json()["status"] == "logged_out"
