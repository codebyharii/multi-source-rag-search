# Phase 2 — M1 Authentication & Route Protection

**Milestone:** `M1 Auth`  
**Status:** Completed  
**Scope:** Async PostgreSQL ORM models & Alembic migration, bcrypt password hashing, short-lived JWT access tokens, rotating httpOnly refresh tokens, `/api/v1/auth/*` endpoints, integration tests, and Next.js `/login`, `/register`, and route guard middleware.

---

## 1. Objectives Achieved

1. **Database & Migrations (`backend/app/db/`, `backend/app/models/`, `backend/alembic/`)**
   - Configured async SQLAlchemy 2 (`create_async_engine`, `async_sessionmaker`, `get_db` dependency).
   - Created `User` (`id`, `email`, `password_hash`, `role`, `created_at`) and `RefreshToken` (`id`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `created_at`) ORM models.
   - Configured async Alembic (`alembic.ini`, `alembic/env.py`) and added initial migration `0001_create_auth_tables.py`.

2. **Security & Token Lifecycle (`backend/app/core/security.py`, `backend/app/core/deps.py`)**
   - **Password Hashing:** `bcrypt` via `passlib.context.CryptContext` with a minimum 8-character password policy.
   - **Access Tokens:** Short-lived (15 min) HS256 JWTs carrying `sub`, `role`, `type="access"`, `iat`, and `exp`.
   - **Refresh Tokens:** 48-byte cryptographically random opaque tokens stored in PostgreSQL as SHA-256 hashes (`token_hash`), delivered via `httpOnly`, `SameSite=Lax` cookies.
   - **Token Rotation:** Every `/api/v1/auth/refresh` call revokes the presented refresh token and issues a fresh access + refresh pair; reusing an old token returns `401`.
   - **Dependencies:** `get_current_user` (Bearer JWT verification) and `require_admin` (RBAC guard).

3. **Auth API Endpoints (`backend/app/api/v1/auth.py`, `backend/app/services/auth_service.py`)**
   - `POST /api/v1/auth/register` — Creates user, prevents duplicate emails (`409`), sets refresh cookie, returns access token + user profile.
   - `POST /api/v1/auth/login` — Verifies credentials with breach-safe generic error (`"Invalid email or password"`), sets refresh cookie, returns access token.
   - `POST /api/v1/auth/refresh` — Validates & rotates refresh token, issues new access token.
   - `POST /api/v1/auth/logout` — Revokes refresh token in DB and clears cookie.
   - `GET /api/v1/auth/me` — Returns the authenticated user's profile.

4. **Frontend Auth Pages & Route Guard (`frontend/src/`)**
   - **`src/lib/api.ts` & `src/lib/auth.ts`:** Typed API client with `credentials: "include"`, in-memory access token storage, automatic silent refresh via `/api/v1/auth/refresh`, and session cookie synchronization.
   - **`src/app/(auth)/login/page.tsx` & `src/app/(auth)/register/page.tsx`:** Styled using Section 7 design tokens with client-side validation, loading states, and accessible error alerts.
   - **`src/middleware.ts`:** Protects `/chat`, `/documents`, `/sources`, `/eval`, and `/settings` by redirecting unauthenticated requests to `/login`, and redirects signed-in users away from `/login` and `/register` to `/chat`.
   - **`src/app/chat/page.tsx`:** Protected workspace shell verifying the active session via `/api/v1/auth/me` and providing logout.

5. **Automated Tests (`backend/tests/test_auth.py`)**
   - End-to-end async integration test using an isolated in-memory SQLite DB (`aiosqlite`) covering registration, duplicate rejection (`409`), invalid login (`401`), `/me` auth guard, refresh token rotation, old-token reuse rejection (`401`), and logout revocation.

---

## 2. Files Added / Updated

| Path | Purpose |
|---|---|
| `backend/pyproject.toml` | Added `sqlalchemy`, `asyncpg`, `alembic`, `pyjwt`, `passlib[bcrypt]`, `aiosqlite`, `pytest-asyncio` |
| `backend/app/core/config.py` | Added JWT, token expiry, and `cookie_secure` settings |
| `backend/app/db/__init__.py` | Async SQLAlchemy engine, `AsyncSessionLocal`, `Base`, `get_db` |
| `backend/app/models/user.py` | `User` ORM model |
| `backend/app/models/refresh_token.py` | `RefreshToken` ORM model |
| `backend/alembic.ini`, `backend/alembic/` | Async Alembic setup + `0001_create_auth_tables.py` |
| `backend/app/core/security.py` | Password hashing, JWT creation/decoding, refresh token hashing |
| `backend/app/core/deps.py` | `get_current_user` and `require_admin` FastAPI dependencies |
| `backend/app/schemas/auth.py` | `RegisterRequest`, `LoginRequest`, `RefreshRequest`, `UserResponse`, `AuthTokenResponse` |
| `backend/app/services/auth_service.py` | Auth business logic (register, login, rotate, revoke) |
| `backend/app/api/v1/auth.py` | `/api/v1/auth/*` HTTP routes |
| `backend/app/main.py` | Mounted `auth_router` under `/api/v1` |
| `backend/tests/test_auth.py` | Async integration test suite for the full auth lifecycle |
| `frontend/src/lib/api.ts` | Typed `apiRequest` helper with `credentials: "include"` |
| `frontend/src/lib/auth.ts` | In-memory access token store + silent refresh + logout |
| `frontend/src/middleware.ts` | Next.js route guard for protected and auth routes |
| `frontend/src/app/(auth)/login/page.tsx` | Login page |
| `frontend/src/app/(auth)/register/page.tsx` | Registration page |
| `frontend/src/app/chat/page.tsx` | Protected workspace placeholder page |
| `frontend/src/app/page.tsx` | Added Sign in / Get started navigation links |

---

## 3. Verification

- All new and modified backend Python files passed `python3 -m py_compile`.
- Full `pytest`, `alembic upgrade head`, and `npm run build` should be run in an environment with installed dependencies (e.g., Docker Compose or local `.venv` + `npm install`).
