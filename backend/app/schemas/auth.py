"""Pydantic schemas for authentication requests and responses."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    """User registration payload."""

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    """User login payload."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    remember: bool = True


class RefreshRequest(BaseModel):
    """Optional JSON body fallback when refresh token is not sent via cookie."""

    refresh_token:Optional[ str ] = None


class UserResponse(BaseModel):
    """Public user representation (never exposes password_hash)."""

    id: str
    email: str
    role: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthTokenResponse(BaseModel):
    """Access token + user metadata returned on login/register/refresh."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class ForgotPasswordRequest(BaseModel):
    """Request body for POST /api/v1/auth/forgot-password."""

    email: EmailStr


class ResetPasswordRequest(BaseModel):
    """Request body for POST /api/v1/auth/reset-password."""

    token: str = Field(min_length=10)
    new_password: str = Field(min_length=8, max_length=128)
