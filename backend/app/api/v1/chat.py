"""Chat, /ask SSE streaming, conversations, and feedback endpoints under /api/v1."""

from __future__ import annotations

from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user
from app.core.rate_limit import rate_limit
from app.db import get_db
from app.models.user import User
from app.retrieval.hybrid import hybrid_retrieve
from app.retrieval.vector_store import get_vector_store
from app.schemas.chat import (
    AskFilters,
    AskRequest,
    CompleteLocalAskRequest,
    ConversationDetail,
    ConversationSummary,
    FeedbackRequest,
    MessageResponse,
    RetrieveResponse,
    SearchHit,
    SearchRequest,
    SearchResponse,
    SuggestionsRequest,
    SuggestionsResponse,
    UsageResponse,
)
from app.services.chat_service import (
    ChatError,
    canned_reply,
    complete_local_llm_ask,
    delete_user_conversation,
    generate_question_suggestions,
    get_user_conversation,
    list_user_conversations,
    retrieve_for_local_llm,
    set_message_feedback,
    stream_ask_response,
)
from app.services.usage_service import (
    LimitReached,
    consume_question,
    is_unlimited,
    refund_question,
    used_questions,
)

router = APIRouter(tags=["chat"])


async def _count_question(
    question: str,
    filters: AskFilters | None,
    user: User,
    db: AsyncSession,
    settings: Settings,
) -> str | None:
    """A question that only gets a fixed reply uses no model, so it is free."""
    if canned_reply(question, filters) is not None:
        return None
    try:
        return await consume_question(user, db, settings)
    except LimitReached as err:
        raise HTTPException(status_code=429, detail=str(err)) from err


@router.get("/usage", response_model=UsageResponse)
async def question_usage(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> UsageResponse:
    if is_unlimited(current_user, settings):
        return UsageResponse()
    used = await used_questions(current_user.id, db, settings)
    limit = settings.question_limit
    return UsageResponse(limit=limit, remaining=max(0, limit - used))


@router.post("/ask", dependencies=[Depends(rate_limit(max_requests=20, window_seconds=60))])
async def ask_question(
    payload: AskRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> StreamingResponse:
    """Stream a grounded, cited RAG response over Server-Sent Events (SSE)."""
    question = payload.question.strip()
    usage_id = await _count_question(question, payload.filters, current_user, db, settings)
    events = stream_ask_response(
        user_id=current_user.id,
        question=question,
        conversation_id=payload.conversation_id,
        filters=payload.filters,
        db=db,
        settings=settings,
        agentic=payload.agentic,
    )

    async def generator() -> AsyncIterator[str]:
        async for event in events:
            if event.startswith("event: error"):
                await refund_question(usage_id, db)
            yield event

    return StreamingResponse(
        generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )


@router.post(
    "/search",
    response_model=SearchResponse,
    dependencies=[Depends(rate_limit(max_requests=30, window_seconds=60))],
)
async def search_sources(
    payload: SearchRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> SearchResponse:
    """Return the best passages for a query. Saves nothing and calls no language model."""
    chunks = await hybrid_retrieve(
        user_id=current_user.id,
        query_text=payload.query.strip(),
        db=db,
        vector_store=get_vector_store(settings),
        settings=settings,
        top_k=payload.top_k,
    )
    return SearchResponse(
        results=[
            SearchHit(
                document_id=str(c.metadata.get("document_id", "")),
                filename=str(c.metadata.get("filename", "")),
                page=int(c.metadata.get("page", 1) or 1),
                source_type=str(c.metadata.get("source_type", "file")),
                text=c.text,
            )
            for c in chunks
        ]
    )


@router.post("/ask/retrieve", response_model=RetrieveResponse)
async def retrieve_context(
    payload: AskRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> RetrieveResponse:
    """Retrieve chunks and prompt messages for browser-side local LLM streaming."""
    question = payload.question.strip()
    usage_id = await _count_question(question, payload.filters, current_user, db, settings)
    try:
        data = await retrieve_for_local_llm(
            user_id=current_user.id,
            question=question,
            conversation_id=payload.conversation_id,
            filters=payload.filters,
            db=db,
            settings=settings,
        )
    except Exception:
        await refund_question(usage_id, db)
        raise
    return RetrieveResponse.model_validate(data)


@router.post("/ask/complete")
async def complete_local_ask(
    payload: CompleteLocalAskRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Save an assistant answer generated by a local browser-connected LLM."""
    try:
        return await complete_local_llm_ask(
            user_id=current_user.id,
            conversation_id=payload.conversation_id,
            content=payload.content,
            citations=payload.citations,
            latency_ms=payload.latency_ms,
            output_tokens=payload.output_tokens,
            db=db,
        )
    except ChatError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message) from err


@router.post(
    "/ask/suggestions",
    response_model=SuggestionsResponse,
    dependencies=[Depends(rate_limit(max_requests=10, window_seconds=60))],
)
async def suggest_questions(
    payload: SuggestionsRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> SuggestionsResponse:
    """Return 3 relevant question suggestions grounded in the user's documents."""
    limited = not is_unlimited(current_user, settings)
    if limited and await used_questions(current_user.id, db, settings) >= settings.question_limit:
        return SuggestionsResponse(suggestions=[])  # no model call for someone who cannot ask
    items = await generate_question_suggestions(
        user_id=current_user.id,
        document_ids=payload.document_ids,
        last_question=payload.last_question,
        last_answer=payload.last_answer,
        db=db,
        settings=settings,
    )
    return SuggestionsResponse(suggestions=items)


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
