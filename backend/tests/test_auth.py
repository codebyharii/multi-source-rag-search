"""Integration tests for /api/v1/auth endpoints (register, login, refresh, logout, me)."""

from __future__ import annotations

from collections.abc import AsyncGenerator
from unittest.mock import patch

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings, get_settings
from app.core.security import create_password_reset_token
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


@pytest.mark.asyncio
async def test_google_oauth_redirect_and_callback(client: AsyncClient) -> None:
    oauth_settings = Settings(
        google_client_id="test-client-id",
        google_client_secret="test-client-secret",
        google_redirect_uri="http://localhost:8000/api/v1/auth/google/callback",
        frontend_url="http://localhost:3000",
    )
    app.dependency_overrides[get_settings] = lambda: oauth_settings

    start_res = await client.get("/api/v1/auth/google", follow_redirects=False)
    assert start_res.status_code == 302
    assert "accounts.google.com/o/oauth2/v2/auth" in start_res.headers["location"]
    state_cookie = start_res.cookies["oauth_state"]

    with patch(
        "app.api.v1.auth.exchange_google_code_for_email",
        return_value="hariom.info07@gmail.com",
    ):
        cb_res = await client.get(
            "/api/v1/auth/google/callback",
            params={"code": "fake-code", "state": state_cookie},
            cookies={"oauth_state": state_cookie},
            follow_redirects=False,
        )
        assert cb_res.status_code == 302
        assert cb_res.headers["location"] == "http://localhost:3000/chat"
        assert "refresh_token" in cb_res.cookies


@pytest.mark.asyncio
async def test_forgot_and_reset_password_flow(client: AsyncClient) -> None:
    await client.post(
        "/api/v1/auth/register",
        json={"email": "resetme@example.com", "password": "oldpassword123"},
    )

    sent_links: list[str] = []

    async def fake_send_email(
        to_email: str, subject: str, html_body: str, settings: Settings | None = None
    ) -> bool:
        sent_links.append(html_body)
        return True

    with patch("app.services.auth_service.send_email_via_resend", side_effect=fake_send_email):
        fp_res = await client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "resetme@example.com"},
        )
        assert fp_res.status_code == 200
        assert len(sent_links) == 1

    import re

    match = re.search(r"token=([^\"<]+)", sent_links[0])
    assert match is not None
    reset_token = match.group(1)

    rp_res = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token, "new_password": "newstrongpassword456"},
    )
    assert rp_res.status_code == 200

    # Login with new password succeeds
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "resetme@example.com", "password": "newstrongpassword456"},
    )
    assert login_res.status_code == 200


@pytest.mark.asyncio
async def test_remember_me_logout_without_access_token_and_reset(client: AsyncClient) -> None:
    creds = {"email": "s@example.com", "password": "strongpassword123"}
    reg = await client.post("/api/v1/auth/register", json=creds)
    user_id = reg.json()["user"]["id"]

    # Unticked "Keep me signed in": browser-session cookie, and it stays that way on refresh.
    res = await client.post("/api/v1/auth/login", json={**creds, "remember": False})
    for response in (res, await client.post("/api/v1/auth/refresh")):
        cookie = next(
            c for c in response.headers.get_list("set-cookie") if c.startswith("refresh_token=")
        )
        assert "max-age" not in cookie.lower()

    # Logout works from the cookie alone (the access token may already have expired).
    token = client.cookies["refresh_token"]
    assert (await client.post("/api/v1/auth/logout")).status_code == 200
    client.cookies.clear()
    stale = await client.post("/api/v1/auth/refresh", json={"refresh_token": token})
    assert stale.status_code == 401

    # A password reset ends every other session.
    await client.post("/api/v1/auth/login", json=creds)
    reset = create_password_reset_token(user_id, get_settings())
    ok = await client.post(
        "/api/v1/auth/reset-password", json={"token": reset, "new_password": "anotherpassword1"}
    )
    assert ok.status_code == 200
    assert (await client.post("/api/v1/auth/refresh")).status_code == 401
