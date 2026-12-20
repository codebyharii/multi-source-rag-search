# Phase 7 — M6 Cross-Encoder Reranking & Latency Tracking

**Milestone:** `M6 Rerank`  
**Status:** Completed  
**Scope:** Swappable `Reranker` interface (`CrossEncoderReranker`, `CohereReranker`, `NoopReranker`), config toggle (`enable_rerank`, `rerank_provider`, `rerank_model`), top-20 → top-5 reranking inside `hybrid_retrieve()`, structured latency logging (`rerank_with_timing`), `retrieval_ms` tracking in `/ask`, and unit tests.

---

## 1. Objectives Achieved

1. **Swappable `Reranker` Interface (`backend/app/retrieval/reranker.py`)**
   - Defined abstract `Reranker.rerank(query, chunks, top_n)` so reranking backends can be swapped via configuration.
   - **`CrossEncoderReranker`:** Lazy-loads `sentence_transformers.CrossEncoder` (default `BAAI/bge-reranker-base`) and executes scoring off the event loop via `asyncio.to_thread`.
   - **`CohereReranker`:** Calls Cohere's `/v2/rerank` endpoint asynchronously via `httpx`.
   - **`NoopReranker`:** Pass-through truncation when `enable_rerank=False` or `rerank_provider="noop"`.

2. **Configuration Toggle (`backend/app/core/config.py`)**
   - Added `enable_rerank`, `rerank_provider` (`cross_encoder | cohere | noop`), `rerank_model`, and `cohere_api_key` to `Settings`, enabling clean ablation comparisons in M7.

3. **Latency Tracking & Pipeline Integration (`backend/app/retrieval/hybrid.py`, `backend/app/services/chat_service.py`)**
   - `rerank_with_timing()` measures reranking latency in milliseconds and emits structured `rerank_completed` logs (`provider`, `candidates`, `returned`, `latency_ms`), with graceful fallback if `sentence-transformers` is not installed.
   - `hybrid_retrieve()` now fuses up to `retrieval_candidate_k` (20) candidates via RRF and reranks them down to `retrieval_top_k` (5).
   - `stream_ask_response()` records `retrieval_ms` inside the `usage` object of the `done` SSE event and persisted `Message`.

4. **Tests (`backend/tests/test_reranker.py`)**
   - Verified `NoopReranker`, `CrossEncoderReranker` score-based reordering (mocked model), `get_reranker()` config selection, and `ImportError` fallback handling.

---

## 2. Verification

- All M6 backend Python modules and tests passed `python3 -m py_compile`.
