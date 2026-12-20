# Phase 5 — M4 Email Ingestion & Encrypted IMAP Sources

**Milestone:** `M4 Email`  
**Status:** Completed  
**Scope:** `sources` ORM model + `documents.source_id` link + Alembic migration, Fernet credential encryption at rest, RFC822 MIME/HTML email parser with quote/signature stripping, incremental UID-based IMAP sync, `/api/v1/sources/email` endpoints with purge-on-disconnect, and unit/integration tests.

---

## 1. Objectives Achieved

1. **Database Schema & Encryption (`backend/app/models/`, `backend/app/core/security.py`, `backend/alembic/`)**
   - **`Source` (`sources`):** Stores `user_id`, `type`, `label`, `config_encrypted`, `last_synced_at`, `last_uid`, `status` (`connected | syncing | error`), and `error`.
   - Linked `documents.source_id` to `sources.id` with `ON DELETE CASCADE`.
   - Added `encrypt_secret()` and `decrypt_secret()` using `cryptography.fernet.Fernet` (`ENCRYPTION_KEY` in production).
   - Added Alembic migration `0004_create_sources_table.py`.

2. **Email Parsing & Incremental IMAP Sync (`backend/app/ingestion/parsers/email_parser.py`, `backend/app/ingestion/email_ingest.py`)**
   - **Parser (`parse_raw_email`):** Extracts `Subject`, `From`, `To`, `Date`, and `Message-ID`; prefers `text/plain` with stdlib HTML-to-text fallback; strips quoted replies (`>`, `On ... wrote:`) and `-- ` signatures.
   - **Incremental Sync (`fetch_imap_messages_sync`, `sync_email_source`):** Connects via `imaplib.IMAP4_SSL`, fetches only messages with `UID > last_uid`, deduplicates by `Message-ID` / `content_hash`, chunks & embeds with `source_type="email"`, `sender`, `date`, and `subject` metadata, and updates `last_uid` + `last_synced_at`.

3. **Email Source Endpoints (`backend/app/api/v1/email.py`, `backend/app/services/source_service.py`)**
   - `POST /api/v1/sources/email` — Connects an IMAP account with encrypted credentials (`201 Created`).
   - `GET /api/v1/sources/email` — Lists connected email sources without exposing credentials.
   - `POST /api/v1/sources/email/{id}/sync` — Triggers incremental IMAP sync.
   - `DELETE /api/v1/sources/email/{id}` — Disconnects the source and purges all indexed email documents, chunks, and vectors from ChromaDB.

4. **Tests (`backend/tests/test_email.py`)**
   - Unit tests for MIME email parsing (quote/signature stripping) and Fernet encryption roundtrip.
   - Async integration tests covering connect, sync (mocked IMAP + VectorStore), cross-user isolation (`404`), and disconnect + vector purge.

---

## 2. Verification

- All M4 backend Python modules, Alembic migration, and tests passed `python3 -m py_compile`.
