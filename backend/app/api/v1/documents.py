"""Document management endpoints under /api/v1/documents."""

from __future__ import annotations

from typing import Optional

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user
from app.db import get_db
from app.models.user import User
from app.schemas.document import DocumentListResponse, DocumentResponse, UploadResponse
from app.services.document_service import (
    DocumentError,
    create_document_from_upload,
    delete_user_document,
    get_user_document,
    list_user_documents,
    mark_document_for_reprocess,
)
from app.workers.tasks import run_ingestion_in_process, try_enqueue_arq

router = APIRouter(prefix="/documents", tags=["documents"])


async def _dispatch_ingestion(
    document_id: str,
    background_tasks: BackgroundTasks,
    settings: Settings,
) -> None:
    """Run ingestion on an ARQ worker when configured, else in FastAPI BackgroundTasks."""
    if settings.ingestion_backend == "arq" and await try_enqueue_arq(document_id):
        return
    background_tasks.add_task(run_ingestion_in_process, document_id)


@router.post(
    "/upload",
    response_model=UploadResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> UploadResponse:
    """Upload a PDF, DOCX, or TXT file and queue it for background ingestion."""
    file_bytes = await file.read()
    try:
        doc, is_duplicate = await create_document_from_upload(
            user_id=current_user.id,
            filename=file.filename or "untitled",
            mime_type=file.content_type or "application/octet-stream",
            file_bytes=file_bytes,
            db=db,
            settings=settings,
        )
    except DocumentError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err

    if not is_duplicate:
        await _dispatch_ingestion(doc.id, background_tasks, settings)

    return UploadResponse(
        document_id=doc.id,
        filename=doc.filename,
        status=doc.status,
        duplicate=is_duplicate,
    )


@router.get("", response_model=DocumentListResponse)
async def list_documents(
    status_filter:Optional[ str ] = Query(default=None, alias="status"),
    search:Optional[ str ] = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentListResponse:
    """List documents owned by the authenticated user."""
    items, total = await list_user_documents(
        user_id=current_user.id,
        db=db,
        status_filter=status_filter,
        search=search,
        limit=limit,
        offset=offset,
    )
    return DocumentListResponse(
        items=[DocumentResponse.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentResponse:
    """Retrieve metadata and ingestion status for a single document."""
    try:
        doc = await get_user_document(document_id, current_user.id, db)
    except DocumentError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err
    return DocumentResponse.model_validate(doc)


@router.delete("/{document_id}", status_code=status.HTTP_200_OK)
async def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    """Delete a document along with its chunks, vectors, and stored file."""
    try:
        await delete_user_document(document_id, current_user.id, db, settings)
    except DocumentError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err
    return {"status": "deleted", "document_id": document_id}


@router.post("/{document_id}/reprocess", response_model=DocumentResponse)
async def reprocess_document(
    document_id: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> DocumentResponse:
    """Re-queue an existing document for parsing, chunking, and embedding."""
    try:
        doc = await mark_document_for_reprocess(document_id, current_user.id, db)
    except DocumentError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err

    await _dispatch_ingestion(doc.id, background_tasks, settings)
    return DocumentResponse.model_validate(doc)
