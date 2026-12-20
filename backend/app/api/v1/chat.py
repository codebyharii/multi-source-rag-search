"""Chat, /ask SSE streaming, conversations, and feedback endpoints under /api/v1."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user
from app.core.rate_limit import rate_limit
from app.db import get_db
from app.models.user import User
from app.schemas.chat import (
    AskRequest,
    ConversationDetail,
    ConversationSummary,
    FeedbackRequest,
    MessageResponse,
)
from app.services.chat_service import (
    ChatError,
    delete_user_conversation,
    get_user_conversation,
    list_user_conversations,
    set_message_feedback,
    stream_ask_response,
)

router = APIRouter(tags=["chat"])


@router.post("/ask", dependencies=[Depends(rate_limit(max_requests=20, window_seconds=60))])
async def ask_question(
    payload: AskRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> StreamingResponse:
    """Stream a grounded, cited RAG response over Server-Sent Events (SSE)."""
    generator = stream_ask_response(
        user_id=current_user.id,
        question=payload.question.strip(),
        conversation_id=payload.conversation_id,
        filters=payload.filters,
        db=db,
        settings=settings,
    )
    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )


@router.get("/conversations", response_model=list[ConversationSummary])
async def list_conversations(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ConversationSummary]:
    """List saved conversations for the authenticated user."""
    items = await list_user_conversations(current_user.id, db)
    return [ConversationSummary.model_validate(item) for item in items]


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
async def get_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationDetail:
    """Retrieve a conversation and all of its messages with citations."""
    try:
        conv = await get_user_conversation(conversation_id, current_user.id, db)
    except ChatError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err
    return ConversationDetail.model_validate(conv)


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_200_OK)
async def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Delete a conversation and all of its messages."""
    try:
        await delete_user_conversation(conversation_id, current_user.id, db)
    except ChatError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err
    return {"status": "deleted", "conversation_id": conversation_id}


@router.post("/messages/{message_id}/feedback", response_model=MessageResponse)
async def update_feedback(
    message_id: str,
    payload: FeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Record thumbs-up (1) or thumbs-down (-1) feedback on an assistant message."""
    try:
        msg = await set_message_feedback(
            message_id=message_id,
            user_id=current_user.id,
            feedback=payload.feedback,
            db=db,
        )
    except ChatError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err
    return MessageResponse.model_validate(msg)
