# Architecture Overview

## System Components

1. **Frontend (`frontend/`):** Next.js 15 (App Router, TypeScript, Tailwind CSS v4) communicating with FastAPI over REST + Server-Sent Events (SSE) using JWT Bearer access tokens and httpOnly refresh cookies.
2. **Backend API (`backend/app/`):** FastAPI layered as `api/v1 → services → (ingestion | retrieval | llm) → models`.
3. **Database (`PostgreSQL 16`):** Stores `users`, `refresh_tokens`, `sources`, `documents`, `chunks`, `conversations`, `messages`, and `eval_runs`.
4. **Vector Store (`ChromaDB`):** Behind the swappable `VectorStore` interface with strict `user_id` metadata isolation.
5. **Async Worker (`Redis + ARQ`):** Processes file parsing (`PyMuPDF`, `python-docx`, TXT), recursive chunking, and embedding generation asynchronously.
6. **Retrieval Pipeline:**
   - Mandatory `user_id` filter + optional `source_type`, `document_id`, `sender`, `filename`, and date range filters.
   - Vector top-20 + BM25 top-20 → Reciprocal Rank Fusion (RRF, `k=60`) → Cross-Encoder / Cohere Reranker → top-5 context.
7. **Generation:** Provider-agnostic streaming `LLMClient` (Ollama or Anthropic) with XML `<source>` delimiters, prompt-injection guards, and post-validated `[n]` inline citations.
8. **Reverse Proxy (`Caddy`):** Terminates HTTPS and routes `/api/*` and `/docs` to FastAPI and `/*` to Next.js.
