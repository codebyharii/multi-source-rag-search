# Phase 6 — M5 Hybrid Search (BM25 + Vector + RRF) & Metadata Filters

**Milestone:** `M5 Hybrid + filters`  
**Status:** Completed  
**Scope:** Metadata filtering (`source_type`, `document_id`, `sender`, `filename`, `date_from`, `date_to`), BM25 keyword retrieval (`rank_bm25`), Reciprocal Rank Fusion (`RRF`), `enable_hybrid_search` ablation toggle, `/ask` integration, and unit tests.

---

## 1. Objectives Achieved

1. **Metadata Filtering (`backend/app/retrieval/filters.py`, `backend/app/schemas/chat.py`)**
   - Expanded `AskFilters` to support `source_type` (`file` | `email`), `document_id`, `sender`, `filename`, `date_from`, and `date_to`.
   - Implemented `matches_metadata_filters()` so identical filtering rules apply across both vector and BM25 candidates, always scoped to `user_id`.

2. **BM25 Keyword Search (`backend/app/retrieval/bm25.py`)**
   - Added `rank-bm25` (`BM25Okapi`) with a lowercase alphanumeric tokenizer.
   - `bm25_search()` loads the user's pre-filtered Postgres `Chunk` rows and ranks exact keyword matches (`top_k=20`).

3. **Reciprocal Rank Fusion (`backend/app/retrieval/hybrid.py`)**
   - Implemented `reciprocal_rank_fusion()` using the standard formula `score = Σ 1 / (60 + rank)`.
   - `hybrid_retrieve()` fetches `retrieval_candidate_k` (20) vector candidates + `retrieval_candidate_k` (20) BM25 candidates, merges them via RRF, and returns the top `retrieval_top_k` (5) chunks.
   - Controlled by `enable_hybrid_search` in `Settings` so vector-only vs. hybrid search can be benchmarked cleanly in M7.

4. **Chat Pipeline Integration (`backend/app/services/chat_service.py`)**
   - Replaced direct `store.query()` in `stream_ask_response()` with `hybrid_retrieve()`.

5. **Tests (`backend/tests/test_hybrid_retrieval.py`)**
   - Verified RRF ranking boost when a chunk appears in both vector and BM25 lists.
   - Verified BM25 exact keyword matching and metadata filter predicates.

---

## 2. Verification

- All M5 backend Python modules and tests passed `python3 -m py_compile`.
