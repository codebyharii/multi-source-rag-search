"""CLI evaluation runner for ablation benchmarks (Vector only, +Hybrid, +Rerank)."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import json
from pathlib import Path

from app.core.config import Settings, get_settings
from app.db import AsyncSessionLocal
from app.retrieval.hybrid import hybrid_retrieve
from app.retrieval.vector_store import get_vector_store
from app.services.eval_metrics import (
    compute_faithfulness,
    compute_hit_at_k,
    compute_reciprocal_rank,
    load_qa_set,
)

QA_SET_PATH = Path(__file__).parent / "qa_set.jsonl"
RESULTS_DIR = Path(__file__).parent / "results"


async def evaluate_config(
    label: str,
    user_id: str,
    enable_hybrid: bool,
    enable_rerank: bool,
    top_k: int = 5,
) -> dict:
    """Run the QA set against a specific retrieval configuration."""
    base = get_settings()
    cfg = Settings(
        database_url=base.database_url,
        chroma_persist_dir=base.chroma_persist_dir,
        enable_hybrid_search=enable_hybrid,
        enable_rerank=enable_rerank,
        retrieval_top_k=top_k,
    )
    store = get_vector_store(cfg)
    qa_items = load_qa_set(QA_SET_PATH)

    hits: list[float] = []
    mrrs: list[float] = []
    faiths: list[float] = []

    async with AsyncSessionLocal() as db:
        for item in qa_items:
            retrieved = await hybrid_retrieve(
                user_id=user_id,
                query_text=item.question,
                db=db,
                vector_store=store,
                settings=cfg,
                top_k=top_k,
            )
            hits.append(compute_hit_at_k(retrieved, item.expected_doc, item.expected_page))
            mrrs.append(compute_reciprocal_rank(retrieved, item.expected_doc, item.expected_page))
            faiths.append(compute_faithfulness(item.reference_answer, retrieved))

    count = max(1, len(qa_items))
    return {
        "label": label,
        "enable_hybrid": enable_hybrid,
        "enable_rerank": enable_rerank,
        "hit_at_5": round(sum(hits) / count, 4),
        "mrr": round(sum(mrrs) / count, 4),
        "faithfulness": round(sum(faiths) / count, 4),
    }


async def main() -> None:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    ablation_configs = [
        ("Vector only", False, False),
        ("+ BM25 hybrid", True, False),
        ("+ Rerank", True, True),
    ]

    summary = []
    for label, hybrid, rerank in ablation_configs:
        res = await evaluate_config(
            label=label,
            user_id="eval-benchmark",
            enable_hybrid=hybrid,
            enable_rerank=rerank,
        )
        summary.append(res)
        print(
            f"{label:15s} | Hit@5: {res['hit_at_5']:.2%} | "
            f"MRR: {res['mrr']:.4f} | Faithfulness: {res['faithfulness']:.2%}"
        )

    out_file = RESULTS_DIR / f"eval_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.json"
    out_file.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Saved results to {out_file}")


if __name__ == "__main__":
    asyncio.run(main())
