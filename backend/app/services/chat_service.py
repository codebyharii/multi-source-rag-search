"""Chat & RAG orchestration service: retrieval, streaming generation, and persistence."""

from __future__ import annotations

import re
import time
from collections.abc import AsyncIterator
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import Settings
from app.llm.citations import build_citation_payloads, strip_invalid_citations
from app.llm.client import LLMClient, get_llm_client
from app.llm.prompts import build_rag_messages
from app.llm.streaming import format_sse_event
from app.models.conversation import Conversation
from app.models.message import Message
from app.retrieval.hybrid import hybrid_retrieve
from app.retrieval.vector_store import VectorStore, get_vector_store
from app.schemas.chat import AskFilters


class ChatError(Exception):
    """Domain error for conversation/message access issues."""

    def __init__(self, message: str, status_code: int = 404) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


async def get_or_create_conversation(
    user_id: str,
    conversation_id: str | None,
    first_question: str,
    db: AsyncSession,
) -> Conversation:
    """Fetch an existing user-owned conversation or create a new one."""
    if conversation_id:
        result = await db.execute(
            select(Conversation).where(
                Conversation.id == conversation_id,
                Conversation.user_id == user_id,
            )
        )
        conv = result.scalar_one_or_none()
        if conv is None:
            raise ChatError("Conversation not found", status_code=404)
        return conv

    title = first_question.strip()[:80] or "New Conversation"
    conv = Conversation(user_id=user_id, title=title)
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return conv


_GREETING_RE = re.compile(
    r"^(hi+|hii+|hello+|hey+|helo+|namaste|good\s+(morning|afternoon|evening)|how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|help)[\s!?.]*$",
    re.IGNORECASE,
)
_THANKS_RE = re.compile(
    r"^(thanks|thank\s+you|thx|ty|ok|okay|cool|great|nice)[\s!?.]*$",
    re.IGNORECASE,
)


def _match_smalltalk_reply(question: str) -> str | None:
    """Return a friendly reply for greetings/thanks so they don't trigger a RAG refusal."""
    cleaned = question.strip()
    if _GREETING_RE.match(cleaned):
        return (
            "Hi! I'm **Recall**, your multi-source RAG assistant. How can I help you today?\n\n"
            "You can upload PDFs, Word, TXT, or CSV files—or connect your email—and ask me "
            "anything about them with cited answers."
        )
    if _THANKS_RE.match(cleaned):
        return "You're welcome! Let me know if you have any more questions about your documents."
    return None


async def stream_ask_response(
    user_id: str,
    question: str,
    conversation_id: str | None,
    filters: AskFilters | None,
    db: AsyncSession,
    settings: Settings,
    vector_store: VectorStore | None = None,
    llm_client: LLMClient | None = None,
) -> AsyncIterator[str]:
    """
    Execute the full /ask RAG pipeline and yield SSE events:
    1. Persist user message
    2. Retrieve user-scoped chunks from VectorStore
    3. Emit `citations` event (or refuse if no context)
    4. Stream LLM `token` events
    5. Persist assistant message and emit `done` event
    """
    start_ms = time.perf_counter()
    conv = await get_or_create_conversation(user_id, conversation_id, question, db)

    user_msg = Message(conversation_id=conv.id, role="user", content=question)
    db.add(user_msg)
    await db.commit()

    smalltalk = _match_smalltalk_reply(question)
    if smalltalk is not None:
        yield format_sse_event("citations", [])
        yield format_sse_event("token", {"text": smalltalk})
        latency_ms = int((time.perf_counter() - start_ms) * 1000)
        assistant_msg = Message(
            conversation_id=conv.id,
            role="assistant",
            content=smalltalk,
            citations=[],
            usage={"input_tokens": 0, "output_tokens": len(smalltalk) // 4},
            latency_ms=latency_ms,
        )
        db.add(assistant_msg)
        await db.commit()
        await db.refresh(assistant_msg)
        yield format_sse_event(
            "done",
            {
                "message_id": assistant_msg.id,
                "conversation_id": conv.id,
                "usage": assistant_msg.usage,
                "latency_ms": latency_ms,
            },
        )
        return

    store = vector_store or get_vector_store(settings)
    filter_dict = filters.model_dump(exclude_none=True) if filters else None
    retrieval_start = time.perf_counter()
    chunks = await hybrid_retrieve(
        user_id=user_id,
        query_text=question,
        db=db,
        vector_store=store,
        settings=settings,
        filters=filter_dict,
        top_k=settings.retrieval_top_k,
    )
    retrieval_ms = int((time.perf_counter() - retrieval_start) * 1000)

    citations = build_citation_payloads(chunks)
    yield format_sse_event("citations", citations)

    if not chunks:
        no_data_text = (
            "I do not have enough information in your uploaded documents to answer this question."
        )
        yield format_sse_event("token", {"text": no_data_text})
        latency_ms = int((time.perf_counter() - start_ms) * 1000)
        assistant_msg = Message(
            conversation_id=conv.id,
            role="assistant",
            content=no_data_text,
            citations=[],
            usage={"input_tokens": 0, "output_tokens": len(no_data_text) // 4},
            latency_ms=latency_ms,
        )
        db.add(assistant_msg)
        await db.commit()
        await db.refresh(assistant_msg)
        yield format_sse_event(
            "done",
            {
                "message_id": assistant_msg.id,
                "conversation_id": conv.id,
                "usage": assistant_msg.usage,
                "latency_ms": latency_ms,
            },
        )
        return

    client = llm_client or get_llm_client(settings)
    messages = build_rag_messages(question, chunks)
    collected_tokens: list[str] = []

    try:
        async for token in client.stream(messages):
            # Some models (e.g. gpt-oss) write citations as 【1】; normalise to [1].
            token = token.replace("\u3010", "[").replace("\u3011", "]")
            collected_tokens.append(token)
            yield format_sse_event("token", {"text": token})
    except Exception as exc:
        yield format_sse_event(
            "error",
            {"code": "llm_stream_error", "message": str(exc)},
        )
        return

    raw_answer = "".join(collected_tokens)
    clean_answer = strip_invalid_citations(raw_answer, max_index=len(chunks))
    if not clean_answer.strip():
        yield format_sse_event(
            "error",
            {"code": "llm_empty_response", "message": "No answer was generated. Please try again."},
        )
        return
    latency_ms = int((time.perf_counter() - start_ms) * 1000)
    usage = {
        "input_tokens": sum(len(m["content"]) // 4 for m in messages),
        "output_tokens": max(1, len(clean_answer) // 4),
        "retrieval_ms": retrieval_ms,
    }

    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=clean_answer,
        citations=citations,
        usage=usage,
        latency_ms=latency_ms,
    )
    db.add(assistant_msg)
    await db.commit()
    await db.refresh(assistant_msg)

    yield format_sse_event(
        "done",
        {
            "message_id": assistant_msg.id,
            "conversation_id": conv.id,
            "usage": usage,
            "latency_ms": latency_ms,
        },
    )


async def list_user_conversations(user_id: str, db: AsyncSession) -> list[Conversation]:
    """Return all conversations owned by user_id ordered newest first."""
    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == user_id)
        .order_by(Conversation.created_at.desc())
    )
    return list(result.scalars().all())


async def get_user_conversation(
    conversation_id: str,
    user_id: str,
    db: AsyncSession,
) -> Conversation:
    """Fetch a conversation with its messages, enforcing ownership."""
    result = await db.execute(
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(Conversation.id == conversation_id, Conversation.user_id == user_id)
    )
    conv = result.scalar_one_or_none()
    if conv is None:
        raise ChatError("Conversation not found", status_code=404)
    return conv


async def delete_user_conversation(
    conversation_id: str,
    user_id: str,
    db: AsyncSession,
) -> None:
    """Delete a conversation (and its messages via cascade), enforcing ownership."""
    result = await db.execute(
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(Conversation.id == conversation_id, Conversation.user_id == user_id)
    )
    conv = result.scalar_one_or_none()
    if conv is None:
        raise ChatError("Conversation not found", status_code=404)
    await db.delete(conv)
    await db.commit()


async def set_message_feedback(
    message_id: str,
    user_id: str,
    feedback: int | None,
    db: AsyncSession,
) -> Message:
    """Update thumbs up/down feedback on a message owned by user_id."""
    result = await db.execute(
        select(Message)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .where(Message.id == message_id, Conversation.user_id == user_id)
    )
    msg = result.scalar_one_or_none()
    if msg is None:
        raise ChatError("Message not found", status_code=404)

    msg.feedback = feedback
    await db.commit()
    await db.refresh(msg)
    return msg


async def retrieve_for_local_llm(
    user_id: str,
    question: str,
    conversation_id: str | None,
    filters: AskFilters | None,
    db: AsyncSession,
    settings: Settings,
    vector_store: VectorStore | None = None,
) -> dict[str, Any]:
    """Save the user message and return retrieved citations + prompt messages for local LLM."""
    start_ms = time.perf_counter()
    conv = await get_or_create_conversation(user_id, conversation_id, question, db)
    user_msg = Message(conversation_id=conv.id, role="user", content=question)
    db.add(user_msg)
    await db.commit()

    smalltalk = _match_smalltalk_reply(question)
    if smalltalk is not None:
        latency_ms = int((time.perf_counter() - start_ms) * 1000)
        assistant_msg = Message(
            conversation_id=conv.id,
            role="assistant",
            content=smalltalk,
            citations=[],
            usage={"input_tokens": 0, "output_tokens": len(smalltalk) // 4},
            latency_ms=latency_ms,
        )
        db.add(assistant_msg)
        await db.commit()
        return {
            "conversation_id": conv.id,
            "citations": [],
            "prompt_messages": [],
            "direct_reply": smalltalk,
            "retrieval_ms": latency_ms,
        }

    store = vector_store or get_vector_store(settings)
    filter_dict = filters.model_dump(exclude_none=True) if filters else None
    retrieval_start = time.perf_counter()
    chunks = await hybrid_retrieve(
        user_id=user_id,
        query_text=question,
        db=db,
        vector_store=store,
        settings=settings,
        filters=filter_dict,
        top_k=settings.retrieval_top_k,
    )
    retrieval_ms = int((time.perf_counter() - retrieval_start) * 1000)
    citations = build_citation_payloads(chunks)

    if not chunks:
        no_data_text = (
            "I do not have enough information in your uploaded documents to answer this question."
        )
        assistant_msg = Message(
            conversation_id=conv.id,
            role="assistant",
            content=no_data_text,
            citations=[],
            usage={"input_tokens": 0, "output_tokens": len(no_data_text) // 4},
            latency_ms=retrieval_ms,
        )
        db.add(assistant_msg)
        await db.commit()
        return {
            "conversation_id": conv.id,
            "citations": [],
            "prompt_messages": [],
            "direct_reply": no_data_text,
            "retrieval_ms": retrieval_ms,
        }

    return {
        "conversation_id": conv.id,
        "citations": citations,
        "prompt_messages": build_rag_messages(question, chunks),
        "direct_reply": None,
        "retrieval_ms": retrieval_ms,
    }


async def complete_local_llm_ask(
    user_id: str,
    conversation_id: str,
    content: str,
    citations: list[dict[str, Any]],
    latency_ms: int,
    output_tokens: int,
    db: AsyncSession,
) -> dict[str, str]:
    """Persist an assistant message generated client-side by a local LLM."""
    conv = await get_user_conversation(conversation_id, user_id, db)
    clean_answer = strip_invalid_citations(content, max_index=len(citations))
    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=clean_answer,
        citations=citations,
        usage={"input_tokens": 0, "output_tokens": max(1, output_tokens)},
        latency_ms=max(0, latency_ms),
    )
    db.add(assistant_msg)
    await db.commit()
    await db.refresh(assistant_msg)
    return {"message_id": assistant_msg.id, "conversation_id": conv.id}
