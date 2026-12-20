# API Reference (`/api/v1`)

Interactive OpenAPI docs are available at `/docs` when the backend is running.

## Health
- `GET /api/v1/health` — Liveness probe
- `GET /api/v1/ready` — Readiness probe

## Auth
- `POST /api/v1/auth/register` — Create user, issue access token + httpOnly refresh cookie
- `POST /api/v1/auth/login` — Authenticate user
- `POST /api/v1/auth/refresh` — Rotate refresh token and issue new access token
- `POST /api/v1/auth/logout` — Revoke refresh token
- `GET /api/v1/auth/me` — Current user profile

## Documents
- `POST /api/v1/documents/upload` — Upload `.pdf`, `.docx`, or `.txt` (≤ 25 MB)
- `GET /api/v1/documents` — Paginated list with `?status=&search=&limit=&offset=`
- `GET /api/v1/documents/{id}` — Document status & metadata
- `DELETE /api/v1/documents/{id}` — Delete document, chunks, vectors, and stored file
- `POST /api/v1/documents/{id}/reprocess` — Re-run ingestion pipeline

## Email Sources
- `POST /api/v1/sources/email` — Connect IMAP account (Fernet-encrypted credentials)
- `GET /api/v1/sources/email` — List connected email accounts
- `POST /api/v1/sources/email/{id}/sync` — Trigger incremental UID sync
- `DELETE /api/v1/sources/email/{id}` — Disconnect and purge indexed emails

## Chat & Ask (SSE)
- `POST /api/v1/ask` — Stream `citations`, `token`, `done` (or `error`) SSE events (rate-limited: 20 req/min)
- `GET /api/v1/conversations` — List saved conversations
- `GET /api/v1/conversations/{id}` — Get messages with citations
- `POST /api/v1/messages/{id}/feedback` — Submit 👍 (`1`) / 👎 (`-1`) feedback

## Evaluation
- `POST /api/v1/eval/run` — Run 20-question QA benchmark (`Hit@k`, `MRR`, `faithfulness`)
- `GET /api/v1/eval/runs` — List historical evaluation runs
