"""Password hashing, JWT access tokens, and opaque refresh token utilities."""

from __future__ import annotations

import base64
import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from cryptography.fernet import Fernet
from passlib.context import CryptContext

from app.core.config import Settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    """Hash a plain-text password using bcrypt."""
    return str(pwd_context.hash(password))


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plain-text password against a stored bcrypt hash."""
    return bool(pwd_context.verify(plain_password, password_hash))


def create_access_token(
    user_id: str,
    role: str,
    settings: Settings,
) -> str:
    """Create a short-lived signed JWT access token."""
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload: dict[str, Any] = {
        "sub": user_id,
        "role": role,
        "type": "access",
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str, settings: Settings) -> dict[str, Any]:
    """Decode and validate a JWT access token; raises jwt.PyJWTError on failure."""
    payload = jwt.decode(
        token,
        settings.jwt_secret,
        algorithms=[settings.jwt_algorithm],
    )
    if payload.get("type") != "access" or not payload.get("sub"):
        raise jwt.InvalidTokenError("Invalid access token payload")
    return payload


def create_password_reset_token(user_id: str, settings: Settings) -> str:
    """Create a 30-minute signed JWT for password reset links."""
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=30)
    payload: dict[str, Any] = {
        "sub": user_id,
        "type": "password_reset",
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_password_reset_token(token: str, settings: Settings) -> str:
    """Validate a password-reset JWT and return the user_id."""
    payload = jwt.decode(
        token,
        settings.jwt_secret,
        algorithms=[settings.jwt_algorithm],
    )
    if payload.get("type") != "password_reset" or not payload.get("sub"):
        raise jwt.InvalidTokenError("Invalid password reset token")
    return str(payload["sub"])


def generate_refresh_token() -> str:
    """Generate a cryptographically random opaque refresh token."""
    return secrets.token_urlsafe(48)


def hash_refresh_token(raw_token: str) -> str:
    """Hash a refresh token with SHA-256 before storing or querying in DB."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _get_fernet(settings: Settings) -> Fernet:
    """Return a Fernet cipher using ENCRYPTION_KEY (or derived dev key)."""
    if settings.encryption_key:
        key_bytes = settings.encryption_key.encode("utf-8")
    else:
        digest = hashlib.sha256(settings.jwt_secret.encode("utf-8")).digest()
        key_bytes = base64.urlsafe_b64encode(digest)
    return Fernet(key_bytes)


def encrypt_secret(plaintext: str, settings: Settings) -> str:
    """Encrypt sensitive credentials (e.g., IMAP app-password) at rest."""
    return _get_fernet(settings).encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str, settings: Settings) -> str:
    """Decrypt stored credentials."""
    return _get_fernet(settings).decrypt(ciphertext.encode("utf-8")).decode("utf-8")
