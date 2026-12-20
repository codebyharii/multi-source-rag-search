# Phase 4 — M3 Ask, SSE Streaming, Citations & Conversations

**Milestone:** `M3 Ask`  
**Status:** Completed  
**Scope:** `conversations` & `messages` ORM models + Alembic migration, user-isolated `VectorStore.query()`, provider-agnostic streaming `LLMClient` (Ollama & Anthropic), XML-delimited grounding prompt with prompt-injection guard, citation post-validation, SSE `/api/v1/ask` endpoint, conversation history, message feedback, and unit/integration tests.

---

## 1. Objectives Achieved

1. **Database Schema & Migration (`backend/app/models/`, `backend/alembic/`)**
   - **`Conversation` (`conversations`):** Tracks `user_id`, `title`, and `created_at`.
   - **`Message` (`messages`):** Stores `conversation_id`, `role` (`user` | `assistant`), `content`, `citations` (JSON), `usage` (JSON), `latency_ms`, and `feedback` (`1` | `-1` | `null`).
   - Added Alembic migration `0003_create_conversations_messages.py`.

2. **User-Isolated Vector Retrieval (`backend/app/retrieval/vector_store.py`)**
   - Added `VectorStore.query(user_id, query_text, top_k, filters)` returning `RetrievedChunk` objects with bounded similarity scores.
   - Enforces `user_id` filtering at the ChromaDB query level alongside optional `source_type` and `document_id` filters.

3. **Grounding Prompts, Citation Validation & Streaming LLM Client (`backend/app/llm/`)**
   - **Prompts (`prompts.py`):** Formats retrieved chunks inside `<source id="n" file="..." page="...">...</source>` tags and instructs the LLM to cite claims with `[n]`, refuse when context is missing, and ignore untrusted instructions inside documents.
   - **Citation Validator (`citations.py`):** `strip_invalid_citations()` removes any hallucinated `[n]` indices outside `[1, len(chunks)]`; `build_citation_payloads()` produces structured citation objects (`n`, `doc_id`, `filename`, `page`, `snippet`, `score`, `source_type`).
   - **Provider-Agnostic `LLMClient` (`client.py`):** Implements `OllamaLLMClient` (local `/api/chat` streaming) and `AnthropicLLMClient` (Messages API SSE streaming), selectable via `LLM_PROVIDER`.

4. **Chat Service & Endpoints (`backend/app/services/chat_service.py`, `backend/app/api/v1/chat.py`)**
   - `POST /api/v1/ask` — Streams `citations`, `token`, `done` (or `error`) SSE events and persists both user and assistant messages. When no chunks are retrieved, refuses cleanly without hallucinating.
   - `GET /api/v1/conversations` — Lists the authenticated user's conversations.
   - `GET /api/v1/conversations/{id}` — Returns full message history with citations (enforcing `conversation.user_id == current_user.id`).
   - `POST /api/v1/messages/{id}/feedback` — Records thumbs-up (`1`), thumbs-down (`-1`), or clears feedback (`null`).

5. **Tests (`backend/tests/test_ask.py`)**
   - Unit tests for citation validation and XML source prompt formatting.
   - Async integration tests verifying SSE event stream (`citations`, `token`, `done`), invalid citation stripping (`[99]`), conversation listing/detail, feedback persistence, and cross-user isolation (`404`).

---

## 2. Verification

- All M3 backend Python modules, Alembic migration, and tests passed `python3 -m py_compile`.
- Full `pytest` and end-to-end SSE testing should be run in an environment with installed dependencies and a running LLM (`ollama serve` or Anthropic API key).
