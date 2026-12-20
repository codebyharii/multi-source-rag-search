# Phase 1 — M0 Foundation

**Milestone:** `M0 Foundation`  
**Status:** Completed  
**Scope:** Repository scaffolding, containerized local infrastructure, centralized configuration, layered FastAPI backend with health/readiness probes, Next.js 15 frontend shell with design tokens, and CI pipeline.

---

## 1. Objectives Achieved

Phase 1 establishes the production-grade foundation for **Multi-Source RAG Search** before implementing authentication (M1) and document ingestion (M2):

1. **Repository & Environment Scaffolding**
   - Added `.env.example` with all required environment variables for PostgreSQL, Redis, ChromaDB, JWT/encryption, LLM/embedding providers, and CORS.
   - Added `.gitignore` to prevent committing secrets (`.env`), virtual environments, `node_modules`, build artifacts, and local vector/database files.
   - Added `Makefile` with standardized commands (`up`, `down`, `logs`, `ps`, `build`, `test`, `lint`, `eval`).

2. **Containerized Infrastructure (`docker-compose.yml`)**
   - `db`: PostgreSQL 16 (`postgres:16-alpine`) with persistent volume and `pg_isready` healthcheck.
   - `redis`: Redis 7 (`redis:7-alpine`) with persistent volume and `redis-cli ping` healthcheck.
   - `chroma`: ChromaDB (`chromadb/chroma:latest`) with persistent volume exposed on host port `8001`.
   - `api`: FastAPI service built from `backend/Dockerfile`, hot-reloading on port `8000` and waiting on healthy `db` and `redis`.
   - `web`: Next.js 15 service built from `frontend/Dockerfile`, running on port `3000`.

3. **Backend Foundation (`backend/`)**
   - **Layered Architecture:** Enforced separation between `api/` (HTTP transport), `services/` (business logic with zero FastAPI imports), `schemas/` (Pydantic v2 response models), and `core/` (config & logging).
   - **Configuration (`app/core/config.py`):** Centralized `pydantic-settings` `Settings` class with cached `get_settings()` dependency and parsed CORS origins.
   - **Structured Logging & Request Tracing (`app/core/logging.py`, `app/main.py`):** Configured `structlog` JSON logging with per-request `X-Request-ID` propagation in both log context and HTTP response headers.
   - **Consistent Error Contract (`app/main.py`):** Global `HTTPException` handler returning `{"error": {"code": ..., "message": ..., "details": {}}}`.
   - **Health & Readiness Endpoints (`app/api/v1/health.py`):**
     - `GET /api/v1/health` — Liveness probe returning service name, version, environment, and `"status": "ok"`.
     - `GET /api/v1/ready` — Readiness probe validating core configuration (`database_url`, `redis_url`, `vector_store`).
   - **Unit Tests (`tests/test_health.py`):** Pytest suite using `TestClient` verifying status codes, payload fields, and `X-Request-ID` headers.

4. **Frontend Shell (`frontend/`)**
   - **Stack:** Next.js 15 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS v4, and `lucide-react`.
   - **Design System (`src/app/globals.css`, `src/app/layout.tsx`):** Implemented the exact color tokens (`#2563eb` primary, `#0a0e1a` dark background, `#111827` dark surface, `#f8fafc` light background) and typography (`Manrope` headings, `Inter` body, `JetBrains Mono` code/badges) with dark mode default and light mode toggle.
   - **API Integration (`src/lib/api.ts`, `src/app/page.tsx`):** Typed `fetchHealthStatus()` client querying `GET /api/v1/health` and displaying live backend status alongside an overview of upcoming milestones.

5. **CI Pipeline (`.github/workflows/ci.yml`)**
   - **Backend job:** Runs `ruff check .`, `mypy app`, and `pytest` on Python 3.12.
   - **Frontend job:** Runs `tsc --noEmit`, `npm run lint`, and `npm run build` on Node 22.

---

## 2. Files Created

| Path | Purpose |
|---|---|
| `.env.example` | Template environment variables |
| `.gitignore` | Git ignore rules for Python, Node, and secrets |
| `Makefile` | Developer workflow shortcuts |
| `docker-compose.yml` | Multi-service local stack (`db`, `redis`, `chroma`, `api`, `web`) |
| `.github/workflows/ci.yml` | GitHub Actions CI workflow |
| `backend/Dockerfile` | Python 3.12 container definition |
| `backend/pyproject.toml` | Dependencies, Ruff, Mypy, and Pytest configuration |
| `backend/app/main.py` | FastAPI app, CORS, request-ID middleware, error handler |
| `backend/app/core/config.py` | `pydantic-settings` configuration |
| `backend/app/core/logging.py` | `structlog` JSON logger setup |
| `backend/app/schemas/health.py` | `HealthResponse` and `ReadinessResponse` schemas |
| `backend/app/services/health_service.py` | Liveness and readiness business logic |
| `backend/app/api/v1/health.py` | `/api/v1/health` and `/api/v1/ready` routes |
| `backend/tests/test_health.py` | Health endpoint tests |
| `frontend/Dockerfile` | Node 22 container definition |
| `frontend/package.json` | Next.js 15 & Tailwind v4 dependencies |
| `frontend/tsconfig.json` | Strict TypeScript configuration |
| `frontend/next.config.ts` | Next.js configuration |
| `frontend/postcss.config.mjs` | Tailwind v4 PostCSS plugin |
| `frontend/src/app/globals.css` | Design system CSS variables and font bindings |
| `frontend/src/app/layout.tsx` | Root layout with Google Fonts and dark theme |
| `frontend/src/lib/api.ts` | Typed backend API client |
| `frontend/src/app/page.tsx` | Foundation landing page & live API health card |

---

## 3. How to Run Locally

### Option A — Docker Compose (Full Stack)
```bash
cp .env.example .env
make up
```
- **Frontend:** http://localhost:3000
- **Backend API Docs:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/api/v1/health

### Option B — Local Dev Without Docker
1. **Backend:**
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -e ".[dev]"
   uvicorn app.main:app --reload
   ```
2. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## 4. Verification & Next Steps

- **Verified in this environment:** All backend Python modules (`app/` and `tests/`) passed `python3 -m py_compile` syntax checks. Full `pytest`, `ruff`, `mypy`, `npm run build`, and `docker compose up` require installing dependencies/Docker in an environment with network access (or running via CI).
- **Next Milestone (M1 — Auth):** Implement user registration, login, rotating JWT refresh tokens, password hashing, and frontend `/login` + `/register` pages with route guards.
