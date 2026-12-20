"""Authentication business logic: register, login, rotating refresh, logout."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import secrets

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import jwt

from app.core.config import Settings
from app.core.email_sender import send_email_via_resend
from app.core.security import (
    create_access_token,
    create_password_reset_token,
    decode_password_reset_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.models.refresh_token import RefreshToken
from app.models.user import User


class AuthError(Exception):
    """Domain error raised for invalid credentials or token issues."""

    def __init__(self, message: str, status_code: int = 401) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize naive datetimes (e.g. SQLite in tests) to UTC-aware."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


async def _issue_token_pair(
    user: User,
    db: AsyncSession,
    settings: Settings,
) -> tuple[str, str]:
    """Create a JWT access token and persist a new hashed refresh token."""
    access_token = create_access_token(user.id, user.role, settings)
    raw_refresh = generate_refresh_token()
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)

    db_token = RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(raw_refresh),
        expires_at=expires_at,
    )
    db.add(db_token)
    await db.commit()
    return access_token, raw_refresh


async def register_user(
    email: str,
    password: str,
    db: AsyncSession,
    settings: Settings,
) -> tuple[User, str, str]:
    """Register a new user and issue initial access + refresh tokens."""
    normalized_email = email.strip().lower()
    existing = await db.execute(select(User).where(User.email == normalized_email))
    if existing.scalar_one_or_none() is not None:
        raise AuthError("An account with this email already exists", status_code=409)

    user = User(
        email=normalized_email,
        password_hash=hash_password(password),
        role="user",
    )
    db.add(user)
    await db.flush()

    access_token, raw_refresh = await _issue_token_pair(user, db, settings)
    await db.refresh(user)
    return user, access_token, raw_refresh


async def request_password_reset(
    email: str,
    db: AsyncSession,
    settings: Settings,
) -> None:
    """Send a password reset email via Resend if an account exists for `email`."""
    normalized_email = email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()
    if user is None:
        return

    token = create_password_reset_token(user.id, settings)
    reset_url = f"{settings.frontend_url.rstrip('/')}/reset-password?token={token}"
    html_body = (
        "<p>Hi,</p>"
        "<p>Click the link below to reset your Recall password (expires in 30 minutes):</p>"
        f'<p><a href="{reset_url}">Reset Password</a></p>'
        "<p>If you did not request this, you can safely ignore this email.</p>"
    )
    await send_email_via_resend(
        to_email=user.email,
        subject="Reset your Recall password",
        html_body=html_body,
        settings=settings,
    )


async def reset_user_password(
    token: str,
    new_password: str,
    db: AsyncSession,
    settings: Settings,
) -> None:
    """Verify reset token and update the user's password hash."""
    try:
        user_id = decode_password_reset_token(token, settings)
    except jwt.PyJWTError as err:
        raise AuthError("Invalid or expired reset token", status_code=400) from err

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise AuthError("User not found", status_code=404)

    user.password_hash = hash_password(new_password)
    await db.commit()


async def login_user(
    email: str,
    password: str,
    db: AsyncSession,
    settings: Settings,
) -> tuple[User, str, str]:
    """Authenticate email + password and issue access + refresh tokens."""
    normalized_email = email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()

    # Breach-safe generic error message for both missing user and wrong password
    if user is None or not verify_password(password, user.password_hash):
        raise AuthError("Invalid email or password", status_code=401)

    access_token, raw_refresh = await _issue_token_pair(user, db, settings)
    return user, access_token, raw_refresh


async def rotate_refresh_token(
    raw_refresh_token: str,
    db: AsyncSession,
    settings: Settings,
) -> tuple[User, str, str]:
    """
    Validate an existing refresh token, revoke it, and issue a fresh pair.
    Prevents reuse of stolen/old refresh tokens (token rotation).
    """
    token_hash = hash_refresh_token(raw_refresh_token)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    stored = result.scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if stored is None or stored.revoked_at is not None:
        raise AuthError("Invalid or revoked refresh token", status_code=401)

    if _ensure_utc(stored.expires_at) <= now:
        raise AuthError("Refresh token has expired", status_code=401)

    user_result = await db.execute(select(User).where(User.id == stored.user_id))
    user = user_result.scalar_one_or_none()
    if user is None:
        raise AuthError("User not found", status_code=401)

    # Revoke old token before issuing the replacement
    stored.revoked_at = now
    access_token, new_raw_refresh = await _issue_token_pair(user, db, settings)
    return user, access_token, new_raw_refresh


async def revoke_refresh_token(
    raw_refresh_token: str | None,
    db: AsyncSession,
) -> None:
    """Revoke a refresh token on logout (idempotent if missing or already revoked)."""
    if not raw_refresh_token:
        return
    token_hash = hash_refresh_token(raw_refresh_token)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    stored = result.scalar_one_or_none()
    if stored is not None and stored.revoked_at is None:
        stored.revoked_at = datetime.now(timezone.utc)
        await db.commit()


async def login_or_register_oauth_user(
    email: str,
    db: AsyncSession,
    settings: Settings,
) -> tuple[User, str, str]:
    """Find an existing user by email or create one for Google OAuth, then issue tokens."""
    normalized_email = email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()

    if user is None:
        user = User(
            email=normalized_email,
            password_hash=hash_password(secrets.token_urlsafe(32)),
            role="user",
        )
        db.add(user)
        await db.flush()

    access_token, raw_refresh = await _issue_token_pair(user, db, settings)
    await db.refresh(user)
    return user, access_token, raw_refresh


async def request_password_reset(
    email: str,
    db: AsyncSession,
    settings: Settings,
) -> None:
    """Send a password reset email via Resend if an account exists for `email`."""
    normalized_email = email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()
    if user is None:
        return

    token = create_password_reset_token(user.id, settings)
    reset_url = f"{settings.frontend_url.rstrip('/')}/reset-password?token={token}"
    html_body = (
        "<p>Hi,</p>"
        "<p>Click the link below to reset your Recall password (expires in 30 minutes):</p>"
        f'<p><a href="{reset_url}">Reset Password</a></p>'
        "<p>If you did not request this, you can safely ignore this email.</p>"
    )
    await send_email_via_resend(
        to_email=user.email,
        subject="Reset your Recall password",
        html_body=html_body,
        settings=settings,
    )


async def reset_user_password(
    token: str,
    new_password: str,
    db: AsyncSession,
    settings: Settings,
) -> None:
    """Verify reset token and update the user's password hash."""
    try:
        user_id = decode_password_reset_token(token, settings)
    except jwt.PyJWTError as err:
        raise AuthError("Invalid or expired reset token", status_code=400) from err

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise AuthError("User not found", status_code=404)

    user.password_hash = hash_password(new_password)
    await db.commit()
