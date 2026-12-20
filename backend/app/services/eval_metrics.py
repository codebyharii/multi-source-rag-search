"""Pure RAG evaluation metrics: Hit@k, MRR, and faithfulness/grounding overlap."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

from app.retrieval.vector_store import RetrievedChunk

TOKEN_RE = re.compile(r"[a-z0-9]+")


@dataclass(frozen=True)
class QAItem:
    """Single ground-truth evaluation example."""

    question: str
    expected_doc: str
    expected_page: int
    reference_answer: str


def load_qa_set(path: Path) -> list[QAItem]:
    """Load JSONL evaluation dataset."""
    items: list[QAItem] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        data = json.loads(stripped)
        items.append(
            QAItem(
                question=str(data["question"]),
                expected_doc=str(data["expected_doc"]),
                expected_page=int(data.get("expected_page", 1)),
                reference_answer=str(data.get("reference_answer", "")),
            )
        )
    return items


def _is_match(chunk: RetrievedChunk, expected_doc: str, expected_page: int) -> bool:
    filename = str(chunk.metadata.get("filename", "")).lower()
    page = int(chunk.metadata.get("page", 1))
    return expected_doc.lower() in filename and page == expected_page


def compute_hit_at_k(
    retrieved: list[RetrievedChunk],
    expected_doc: str,
    expected_page: int,
) -> float:
    """Return 1.0 if any retrieved chunk matches expected_doc and expected_page, else 0.0."""
    return (
        1.0
        if any(_is_match(c, expected_doc, expected_page) for c in retrieved)
        else 0.0
    )


def compute_reciprocal_rank(
    retrieved: list[RetrievedChunk],
    expected_doc: str,
    expected_page: int,
) -> float:
    """Return 1 / rank of the first matching chunk (1-indexed), or 0.0 if none match."""
    for rank, chunk in enumerate(retrieved, start=1):
        if _is_match(chunk, expected_doc, expected_page):
            return 1.0 / rank
    return 0.0


def compute_faithfulness(
    reference_answer: str,
    retrieved: list[RetrievedChunk],
) -> float:
    """
    Token-recall proxy for answer faithfulness/context coverage:
    fraction of reference answer content tokens present in the retrieved context.
    """
    ref_tokens = set(TOKEN_RE.findall(reference_answer.lower()))
    if not ref_tokens:
        return 1.0 if retrieved else 0.0
    ctx_tokens = set()
    for chunk in retrieved:
        ctx_tokens.update(TOKEN_RE.findall(chunk.text.lower()))
    overlap = ref_tokens.intersection(ctx_tokens)
    return round(len(overlap) / len(ref_tokens), 4)
