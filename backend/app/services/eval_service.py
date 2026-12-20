"""Evaluation service executing QA runs and persisting EvalRun records."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.models.eval import EvalRun
from app.retrieval.hybrid import hybrid_retrieve
from app.retrieval.vector_store import VectorStore, get_vector_store
from app.services.eval_metrics import (
    compute_faithfulness,
    compute_hit_at_k,
    compute_reciprocal_rank,
    load_qa_set,
)

DEFAULT_QA_PATH = Path(__file__).resolve().parents[2] / "eval" / "qa_set.jsonl"


async def run_user_evaluation(
    user_id: str,
    enable_hybrid: bool,
    enable_rerank: bool,
    top_k: int,
    db: AsyncSession,
    settings: Settings,
    vector_store: VectorStore | None = None,
    qa_path: Path = DEFAULT_QA_PATH,
) -> EvalRun:
    """Run the QA benchmark against user_id's indexed data and save an EvalRun."""
    eval_settings = Settings(
        database_url=settings.database_url,
        chroma_persist_dir=settings.chroma_persist_dir,
        enable_hybrid_search=enable_hybrid,
        enable_rerank=enable_rerank,
        rerank_provider=settings.rerank_provider,
        rerank_model=settings.rerank_model,
        retrieval_top_k=top_k,
        retrieval_candidate_k=settings.retrieval_candidate_k,
    )
    store = vector_store or get_vector_store(eval_settings)
    qa_items = load_qa_set(qa_path)

    per_question: list[dict[str, Any]] = []
    hits: list[float] = []
    mrrs: list[float] = []
    faiths: list[float] = []

    for item in qa_items:
        retrieved = await hybrid_retrieve(
            user_id=user_id,
            query_text=item.question,
            db=db,
            vector_store=store,
            settings=eval_settings,
            top_k=top_k,
        )
        hit = compute_hit_at_k(retrieved, item.expected_doc, item.expected_page)
        rr = compute_reciprocal_rank(retrieved, item.expected_doc, item.expected_page)
        faith = compute_faithfulness(item.reference_answer, retrieved)

        hits.append(hit)
        mrrs.append(rr)
        faiths.append(faith)

        per_question.append(
            {
                "question": item.question,
                "expected_doc": item.expected_doc,
                "expected_page": item.expected_page,
                "hit": hit,
                "reciprocal_rank": round(rr, 4),
                "faithfulness": faith,
            }
        )

    count = max(1, len(qa_items))
    eval_run = EvalRun(
        user_id=user_id,
        config={
            "enable_hybrid": enable_hybrid,
            "enable_rerank": enable_rerank,
            "top_k": top_k,
        },
        hit_rate=round(sum(hits) / count, 4),
        mrr=round(sum(mrrs) / count, 4),
        faithfulness=round(sum(faiths) / count, 4),
        results=per_question,
    )
    db.add(eval_run)
    await db.commit()
    await db.refresh(eval_run)
    return eval_run


async def list_user_eval_runs(user_id: str, db: AsyncSession) -> list[EvalRun]:
    """List past evaluation runs for user_id ordered newest first."""
    result = await db.execute(
        select(EvalRun)
        .where(EvalRun.user_id == user_id)
        .order_by(EvalRun.created_at.desc())
    )
    return list(result.scalars().all())
