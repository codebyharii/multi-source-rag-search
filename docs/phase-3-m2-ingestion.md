# Phase 3 — M2 Document Ingestion & Light-Mode Frontend

**Milestone:** `M2 Ingestion`  
**Status:** Completed  
**Scope:** Light-mode-only frontend cleanup, `documents` & `chunks` ORM models + Alembic migration, PDF/DOCX/TXT parsers, recursive chunker, swappable `VectorStore` (`ChromaVectorStore`), async ingestion pipeline + ARQ/Redis worker, `/api/v1/documents` endpoints with per-user isolation, and unit/integration tests.

---

## 1. Objectives Achieved

1. **Light-Mode-Only Frontend (`frontend/src/`)**
   - Removed the `.dark` CSS variable block from `globals.css` and the `dark` class from `layout.tsx`.
   - Locked `ThemeProvider` (`lib/theme.tsx`) to `"light"` and disabled `ThemeToggle` (`components/layout/theme-toggle.tsx`) so the entire Recall UI renders consistently in light mode.

2. **Database Schema & Migration (`backend/app/models/`, `backend/alembic/`)**
   - **`Document` (`documents`):** Tracks `user_id`, `source_type`, `filename`, `mime_type`, `size_bytes`, `content_hash` (unique per user), `storage_path`, `status` (`queued → processing → ready / failed`), `error`, `page_count`, and `chunk_count`.
   - **`Chunk` (`chunks`):** Stores `document_id`, `user_id`, `chunk_index`, `text`, `token_count`, `page`, `metadata_json`, `embedding_model`, and `vector_id`.
   - Added Alembic migration `0002_create_documents_chunks.py`.

3. **Document Parsing & Recursive Chunking (`backend/app/ingestion/`)**
   - **PDF (`parsers/pdf_parser.py`):** Page-by-page extraction via PyMuPDF (`fitz`), preserving exact page numbers for citations.
   - **DOCX (`parsers/docx_parser.py`):** Extracts both paragraphs and table rows via `python-docx`.
   - **TXT (`parsers/txt_parser.py`):** Decodes UTF-8 with Latin-1 fallback.
   - **Recursive Chunker (`chunker.py`):** Splits along `\n\n → \n → .  → space` with configurable `chunk_size_chars` (2000) and `chunk_overlap_chars` (250), recording approximate token counts.

4. **Swappable VectorStore & Ingestion Pipeline (`backend/app/retrieval/vector_store.py`, `backend/app/ingestion/pipeline.py`)**
   - Defined an abstract `VectorStore` interface (`upsert_chunks`, `delete_by_document`) and implemented `ChromaVectorStore` using `chromadb.PersistentClient` with `user_id` + `document_id` metadata isolation.
   - `run_ingestion_pipeline()` transitions documents through `queued → processing → ready` (or `failed` with error details), clears stale chunks/vectors on reprocess, and persists both Postgres `Chunk` rows and vector embeddings.

5. **Background Worker & `/api/v1/documents` Endpoints (`backend/app/workers/tasks.py`, `backend/app/api/v1/documents.py`)**
   - **ARQ + Redis Worker (`WorkerSettings`):** Enqueues `ingest_document_task` via Redis, with an automatic fallback to FastAPI `BackgroundTasks` when Redis is unavailable in local dev.
   - **Endpoints:**
     - `POST /api/v1/documents/upload` — Validates extension (`.pdf`, `.docx`, `.txt`) and size (≤ 25 MB), enforces SHA-256 content-hash idempotency per user, and queues ingestion (`202 Accepted`).
     - `GET /api/v1/documents` — Paginated, searchable, status-filterable list scoped to `current_user.id`.
     - `GET /api/v1/documents/{id}` — Document detail & status (enforcing ownership).
     - `DELETE /api/v1/documents/{id}` — Removes vectors from ChromaDB, file from disk, and DB rows (cascade).
     - `POST /api/v1/documents/{id}/reprocess` — Resets status to `queued` and re-runs ingestion.

6. **Tests (`backend/tests/test_ingestion.py`)**
   - Unit tests for TXT parsing and recursive chunking.
   - Async integration tests covering unsupported file rejection (`400`), upload (`202`), duplicate idempotency (`duplicate=True`), cross-user isolation (`404` for another user), listing, and deletion.

---

## 2. Verification

- All M2 backend Python modules, Alembic migration, and tests passed `python3 -m py_compile`.
- Full `pytest` and `npm run build` should be executed in an environment with installed Python/Node dependencies.
