"""Email source endpoints under /api/v1/sources/email."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user
from app.db import get_db
from app.models.user import User
from app.schemas.source import EmailSourceConnectRequest, SourceResponse, SyncResponse
from app.services.source_service import (
    SourceError,
    connect_email_source,
    disconnect_and_purge_source,
    list_email_sources,
    trigger_email_sync,
)

router = APIRouter(prefix="/sources/email", tags=["email"])


@router.post("", response_model=SourceResponse, status_code=status.HTTP_201_CREATED)
async def connect_email(
    payload: EmailSourceConnectRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> SourceResponse:
    """Connect an IMAP email inbox with Fernet-encrypted credentials."""
    source = await connect_email_source(
        user_id=current_user.id,
        host=payload.host,
        port=payload.port,
        username=payload.username,
        app_password=payload.app_password,
        label=payload.label,
        db=db,
        settings=settings,
    )
    return SourceResponse.model_validate(source)


@router.get("", response_model=list[SourceResponse])
async def list_emails(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[SourceResponse]:
    """List connected email sources for the authenticated user."""
    sources = await list_email_sources(current_user.id, db)
    return [SourceResponse.model_validate(s) for s in sources]


@router.post("/{source_id}/sync", response_model=SyncResponse)
async def sync_email(
    source_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> SyncResponse:
    """Trigger incremental IMAP sync for a connected email source."""
    try:
        newly_indexed = await trigger_email_sync(
            source_id=source_id,
            user_id=current_user.id,
            db=db,
            settings=settings,
        )
    except SourceError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err

    return SyncResponse(
        source_id=source_id,
        status="connected",
        newly_indexed=newly_indexed,
    )


@router.delete("/{source_id}", status_code=status.HTTP_200_OK)
async def disconnect_email(
    source_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    """Disconnect an email source and purge its indexed emails and vectors."""
    try:
        await disconnect_and_purge_source(
            source_id=source_id,
            user_id=current_user.id,
            db=db,
            settings=settings,
        )
    except SourceError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err

    return {"status": "disconnected", "source_id": source_id}
