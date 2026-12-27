# Recall — Multi-source RAG search

Ask a question across your files and email, and get an answer with the file and page it came from.

**Live app:** https://recall.xatom.in
**How it works, step by step:** https://recall.xatom.in/docs (interactive flow, reasons behind each choice, database tables and videos)

## What it does

- Upload PDF, DOCX, TXT, CSV or XLSX files (up to 25 MB each).
- Connect a mailbox over IMAP (read-only) and search it with your files.
- Answers stream in with numbered citations. If the answer is not in your sources, it says so.
- Filter by source, date or specific documents.
- Use cloud models (Groq → Gemini → OpenRouter, with fallback) or your own Ollama model.
- Accounts with email/password or Google, password reset, and rotating sessions.
- An evaluation page to measure retrieval quality.

## How a question is answered

```
question
  → check the user and rate limit
  → vector search (ChromaDB)  +  keyword search (BM25 over Postgres)
  → combine both rankings (reciprocal rank fusion)
  → add the first piece of each matched document
  → build a prompt where every source is numbered
  → language model, streamed back over Server-Sent Events
  → remove invalid citations and save the exchange
```

Files are indexed earlier: **upload → parse → chunk (about 2,000 characters, 250 overlap) → store in Postgres and ChromaDB**.

## Stack

| Part | Used here |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS (Vercel) |
| Backend | FastAPI, SQLAlchemy, Alembic (Docker on Azure App Service) |
| Database | PostgreSQL (Supabase in production) |
| Search | ChromaDB with all-MiniLM-L6-v2, plus BM25 |
| Models | Groq, Google Gemini, OpenRouter, Ollama |

## Where to look

| Path | Contents |
|---|---|
| `backend/app/api/v1/` | HTTP endpoints |
| `backend/app/ingestion/` | Parsers, chunking, email sync |
| `backend/app/retrieval/` | Vector search, BM25, fusion, reranker |
| `backend/app/llm/` | Prompts, providers, streaming, citations |
| `backend/app/services/` | Business logic |
| `backend/tests/` | Backend tests |
| `frontend/src/app/` | Pages |
| `frontend/src/components/` | UI components |
| `docs/` | Notes written while building each phase |

## Run it locally

You need Docker.

```bash
git clone https://github.com/codebyharii/multi-source-rag-search.git
cd multi-source-rag-search
cp .env.example .env
```

In `.env`, set your own `JWT_SECRET` and `ENCRYPTION_KEY`, and add at least one model key (`GROQ_API_KEY`, `GEMINI_API_KEY` or `OPENROUTER_API_KEY`). Never commit this file.

```bash
docker compose up --build -d
docker compose exec api alembic upgrade head
```

- App: http://localhost:3000
- API reference: http://localhost:8000/docs

Checks (these run on your machine, not in Docker):

```bash
pip install -e "./backend[dev]"
npm --prefix frontend install
make lint
make test
```

## Known limits

- Scanned PDFs are not supported (no OCR).
- The cross-encoder reranker is in the code but its library is an optional extra, not installed in the production image.
- Uploaded files are kept on the server's own disk and may not survive a restart. Their text stays in Postgres.
- Some free model plans may use submitted text to improve their services. Use a local model for sensitive documents.

## Upcoming

Ideas, not built yet:

- Agentic RAG: the model decides when and what to search
- Query rewriting and multi-query
- Cost, latency and token dashboard
- MCP server
- Feedback loop that grows the evaluation set
- Google Drive and Notion connectors
- Observability traces
- Citation highlight in a PDF viewer
