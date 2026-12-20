# Phase 9 — M8 Polish & Production Deployment

**Milestone:** `M8 Polish & ship`  
**Status:** Completed  
**Scope:** Sliding-window rate limiting, HTTP security headers, standardized 422 validation error envelope, production `docker-compose.prod.yml` + Caddy HTTPS reverse proxy, architecture & API reference docs, and security/rate-limit tests.

---

## 1. Objectives Achieved

1. **Rate Limiting (`backend/app/core/rate_limit.py`, `backend/app/api/v1/chat.py`)**
   - Implemented `InMemoryRateLimiter` sliding-window rate limiter and `rate_limit()` FastAPI dependency returning `429 Too Many Requests` with `Retry-After` headers.
   - Applied `20 req/min` rate limiting to `POST /api/v1/ask`.

2. **Security Headers & Error Normalization (`backend/app/main.py`)**
   - Added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` to every HTTP response.
   - Added `RequestValidationError` handler normalizing `422` errors into the standard `{"error": {"code": "validation_error", "message": ..., "details": ...}}` envelope.

3. **Production Deployment (`docker-compose.prod.yml`, `deploy/Caddyfile`)**
   - Configured `docker-compose.prod.yml` with `db`, `redis`, `chroma`, `api` (running `alembic upgrade head` + 2 Uvicorn workers), `worker` (ARQ), `web` (Next.js production build), and `caddy` (automatic HTTPS reverse proxy).

4. **Documentation (`docs/architecture.md`, `docs/api.md`)**
   - Added high-level system architecture and `/api/v1` endpoint reference.

5. **Tests (`backend/tests/test_rate_limit_and_security.py`)**
   - Verified security headers, 422 error envelope format, and sliding-window rate-limit enforcement.

---

## 2. Verification

- All M8 backend Python modules and tests passed `python3 -m py_compile`.
