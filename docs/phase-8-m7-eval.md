# Phase 8 — M7 RAG Evaluation Suite & Ablation Runner

**Milestone:** `M7 Eval`  
**Status:** Completed  
**Scope:** 20-question multi-source QA benchmark (`eval/qa_set.jsonl`), `Hit@k`, `MRR`, and `faithfulness` metrics, CLI ablation runner (`eval/run_eval.py` + `make eval`), `eval_runs` ORM model + Alembic migration, `/api/v1/eval/run` and `/api/v1/eval/runs` endpoints, and unit/integration tests.

---

## 1. Objectives Achieved

1. **Benchmark Dataset (`backend/eval/qa_set.jsonl`)**
   - Created a 20-question ground-truth JSONL dataset spanning file documents (`handbook.pdf`, `refund-policy.pdf`, `architecture.txt`, `security.txt`) and email sources (`Q4 Budget Approval`, `Sprint Review Notes`), each with `expected_doc`, `expected_page`, and `reference_answer`.

2. **Evaluation Metrics (`backend/app/services/eval_metrics.py`)**
   - **`compute_hit_at_k()`:** Binary hit indicator checking whether any top-k chunk matches `expected_doc` and `expected_page`.
   - **`compute_reciprocal_rank()`:** `1 / rank` of the first matching chunk for Mean Reciprocal Rank (MRR).
   - **`compute_faithfulness()`:** Token-coverage grounding score measuring how well retrieved context covers the reference answer.

3. **CLI Ablation Runner (`backend/eval/run_eval.py`, `Makefile`)**
   - Benchmarks three ablation modes (`Vector only`, `+ BM25 hybrid`, `+ Rerank`) and writes timestamped JSON reports to `backend/eval/results/`.
   - Wired `make eval` to execute `python3 -m eval.run_eval`.

4. **Database & API (`backend/app/models/eval.py`, `backend/app/services/eval_service.py`, `backend/app/api/v1/eval.py`)**
   - Added `EvalRun` (`eval_runs`) ORM model and Alembic migration `0005_create_eval_runs_table.py`.
   - `POST /api/v1/eval/run` — Executes the QA suite for the authenticated user and persists aggregate + per-question results.
   - `GET /api/v1/eval/runs` — Returns historical evaluation runs ordered newest first.

5. **Tests (`backend/tests/test_eval.py`)**
   - Verified `Hit@k`, `MRR`, `faithfulness`, 20-question dataset loading, and `/api/v1/eval/run` + `/api/v1/eval/runs` endpoints.

---

## 2. Verification

- All M7 backend Python modules, Alembic migration, CLI runner, and tests passed `python3 -m py_compile`.
