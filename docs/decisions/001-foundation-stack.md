# ADR-001: Phase 1 Foundation Stack & Layering

**Status:** Accepted  
**Date:** 2026-12-20

## Context
The Multi-Source RAG Search platform requires a clean, maintainable foundation that supports asynchronous ingestion workers, hybrid retrieval, streaming responses, and strict per-user data isolation as subsequent milestones are built.

## Decisions
1. **Backend Layering (`api → services → models`):**
   - `app/api/v1/` handles only HTTP routing, request parsing, and response serialization.
   - `app/services/` contains business logic with no FastAPI imports, enabling clean unit testing and reuse from background workers.
2. **Structured JSON Logging (`structlog`):**
   - Every HTTP request is assigned a `request_id` (`X-Request-ID`) bound to `structlog.contextvars`, making logs traceable across services.
3. **Containerized Local Services (`docker-compose.yml`):**
   - PostgreSQL 16, Redis 7, and ChromaDB are orchestrated alongside `api` and `web` so local development mirrors production dependencies from day one.
4. **Frontend Design System:**
   - Implemented CSS custom properties (`--primary`, `--background`, `--surface`, etc.) and `Manrope` / `Inter` / `JetBrains Mono` in `globals.css` and `layout.tsx` so all future pages inherit consistent dark/light theming.
