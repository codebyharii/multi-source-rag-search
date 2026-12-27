"""Authentication endpoints under /api/v1/auth."""

from __future__ import annotations

import secrets
from typing import Optional
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Cookie, Depends, HTTPException, Query, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user
from app.db import get_db
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserResponse,
)
from app.services.auth_service import (
    AuthError,
    login_or_register_oauth_user,
    login_user,
    register_user,
    request_password_reset,
    reset_user_password,
    revoke_refresh_token,
    rotate_refresh_token,
)

router = APIRouter(prefix="/auth", tags=["auth"])

REFRESH_COOKIE_NAME = "refresh_token"
# Present when the user unticked "Keep me signed in": cookies then end with the browser session.
SESSION_ONLY_COOKIE_NAME = "session_only"


def _set_refresh_cookie(
    response: Response, raw_token: str, settings: Settings, remember: bool = True
) -> None:
    """Attach the rotating refresh token as an httpOnly SameSite cookie."""
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="none" if settings.cookie_secure else "lax",
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60 if remember else None,
        path="/api/v1/auth",
    )
    if remember:
        response.delete_cookie(key=SESSION_ONLY_COOKIE_NAME, path="/api/v1/auth")
    else:
        response.set_cookie(
            key=SESSION_ONLY_COOKIE_NAME,
            value="1",
            httponly=True,
            secure=settings.cookie_secure,
            samesite="none" if settings.cookie_secure else "lax",
            path="/api/v1/auth",
        )


def _clear_refresh_cookie(response: Response, settings: Settings) -> None:
    """Clear the refresh cookie on logout."""
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path="/api/v1/auth",
        secure=settings.cookie_secure,
        samesite="none" if settings.cookie_secure else "lax",
    )


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(
    payload: RegisterRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthTokenResponse:
    """Register a new user account and set the httpOnly refresh cookie."""
    try:
        user, access_token, raw_refresh = await register_user(
            email=payload.email,
            password=payload.password,
            db=db,
            settings=settings,
        )
    except AuthError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err

    _set_refresh_cookie(response, raw_refresh, settings)
    return AuthTokenResponse(
        access_token=access_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=AuthTokenResponse)
async def login(
    payload: LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthTokenResponse:
    """Authenticate credentials and issue access + rotating refresh tokens."""
    try:
        user, access_token, raw_refresh = await login_user(
            email=payload.email,
            password=payload.password,
            db=db,
            settings=settings,
        )
    except AuthError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err

    _set_refresh_cookie(response, raw_refresh, settings, payload.remember)
    return AuthTokenResponse(
        access_token=access_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/refresh", response_model=AuthTokenResponse)
async def refresh(
    response: Response,
    payload:Optional[ RefreshRequest ] = None,
    refresh_cookie:Optional[ str ] = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
    session_only: Optional[str] = Cookie(default=None, alias=SESSION_ONLY_COOKIE_NAME),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthTokenResponse:
    """Rotate refresh token and issue a new access token."""
    raw_token = refresh_cookie or (payload.refresh_token if payload else None)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )

    try:
        user, access_token, new_raw_refresh = await rotate_refresh_token(
            raw_refresh_token=raw_token,
            db=db,
            settings=settings,
        )
    except AuthError as err:
        _clear_refresh_cookie(response, settings)
        raise HTTPException(status_code=err.status_code, detail=err.message) from err

    _set_refresh_cookie(response, new_raw_refresh, settings, remember=session_only is None)
    return AuthTokenResponse(
        access_token=access_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/logout", status_code=status.HTTP_200_OK)
async def logout(
    response: Response,
    refresh_cookie:Optional[ str ] = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    """Revoke the current refresh token and clear the refresh cookie."""
    await revoke_refresh_token(refresh_cookie, db)
    _clear_refresh_cookie(response, settings)
    return {"status": "logged_out"}


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return the authenticated user's profile."""
    return UserResponse.model_validate(current_user)


OAUTH_STATE_COOKIE = "oauth_state"


async def exchange_google_code_for_email(code: str, settings: Settings) -> str:
    """Exchange a Google OAuth authorization code for the user's verified email."""
    async with httpx.AsyncClient(timeout=15.0) as client:
        token_res = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": settings.google_redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        token_res.raise_for_status()
        access_token = token_res.json().get("access_token")

        userinfo_res = await client.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        userinfo_res.raise_for_status()
        email = userinfo_res.json().get("email")
        if not email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Google account did not return an email address",
            )
        return str(email)


@router.get("/google")
async def google_login(settings: Settings = Depends(get_settings)) -> RedirectResponse:
    """Redirect the browser to Google's OAuth 2.0 consent screen."""
    if not settings.google_client_id or not settings.google_client_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured",
        )

    state = secrets.token_urlsafe(24)
    params = urlencode(
        {
            "client_id": settings.google_client_id,
            "redirect_uri": settings.google_redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "access_type": "offline",
            "prompt": "consent",
        }
    )
    redirect = RedirectResponse(
        url=f"https://accounts.google.com/o/oauth2/v2/auth?{params}",
        status_code=status.HTTP_302_FOUND,
    )
    redirect.set_cookie(
        key=OAUTH_STATE_COOKIE,
        value=state,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=300,
        path="/api/v1/auth",
    )
    return redirect


@router.get("/google/callback")
async def google_callback(
    code: str = Query(...),
    state: str = Query(...),
    state_cookie:Optional[ str ] = Cookie(default=None, alias=OAUTH_STATE_COOKIE),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> RedirectResponse:
    """Handle Google OAuth callback, issue tokens, and redirect to frontend /chat."""
    if not state_cookie or not secrets.compare_digest(state, state_cookie):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OAuth state",
        )

    email = await exchange_google_code_for_email(code, settings)
    _user, _access, raw_refresh = await login_or_register_oauth_user(email, db, settings)

    redirect = RedirectResponse(
        url=f"{settings.frontend_url.rstrip('/')}/chat",
        status_code=status.HTTP_302_FOUND,
    )
    redirect.delete_cookie(key=OAUTH_STATE_COOKIE, path="/api/v1/auth")
    _set_refresh_cookie(redirect, raw_refresh, settings)
    return redirect


@router.post("/forgot-password", status_code=status.HTTP_200_OK)
async def forgot_password(
    payload: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    """Send a password reset link via Resend if the email is registered."""
    await request_password_reset(payload.email, db, settings)
    return {
        "status": "ok",
        "message": "If an account exists, a password reset link has been sent.",
    }


@router.post("/reset-password", status_code=status.HTTP_200_OK)
async def reset_password(
    payload: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    """Reset a user's password using a valid reset token."""
    try:
        await reset_user_password(
            token=payload.token,
            new_password=payload.new_password,
            db=db,
            settings=settings,
        )
    except AuthError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err
    return {"status": "password_reset"}
