"""Evaluation endpoints under /api/v1/eval."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user
from app.db import get_db
from app.models.user import User
from app.schemas.eval import EvalRunRequest, EvalRunResponse
from app.services.eval_service import (
    list_user_eval_runs,
    run_user_evaluation,
    seed_sample_eval_docs,
)

router = APIRouter(prefix="/eval", tags=["eval"])


@router.post("/seed-sample-docs")
async def seed_sample_benchmark_docs(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, int]:
    """Index the 6 sample benchmark documents for the current user (idempotent)."""
    return await seed_sample_eval_docs(
        user_id=current_user.id,
        db=db,
        settings=settings,
    )


@router.post("/run", response_model=EvalRunResponse)
async def trigger_eval_run(
    payload: EvalRunRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> EvalRunResponse:
    """Run the QA evaluation set and persist Hit@k, MRR, and faithfulness metrics."""
    eval_run = await run_user_evaluation(
        user_id=current_user.id,
        enable_hybrid=payload.enable_hybrid,
        enable_rerank=payload.enable_rerank,
        top_k=payload.top_k,
        db=db,
        settings=settings,
        document_id=payload.document_id,
        questions=payload.questions,
    )
    return EvalRunResponse.model_validate(eval_run)


@router.get("/runs", response_model=list[EvalRunResponse])
async def get_eval_runs(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[EvalRunResponse]:
    """Return historical evaluation runs for the authenticated user."""
    runs = await list_user_eval_runs(current_user.id, db)
    return [EvalRunResponse.model_validate(r) for r in runs]
