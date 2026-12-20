"""Post-validation of inline [n] citations against retrieved sources."""

from __future__ import annotations

import re
from typing import Any

from app.retrieval.vector_store import RetrievedChunk

CITATION_PATTERN = re.compile(r"\[(\d+)\]")


def extract_valid_citation_numbers(answer_text: str, max_index: int) -> list[int]:
    """Return sorted unique [n] citation numbers that exist within [1, max_index]."""
    found = {
        int(match)
        for match in CITATION_PATTERN.findall(answer_text)
        if 1 <= int(match) <= max_index
    }
    return sorted(found)


def strip_invalid_citations(answer_text: str, max_index: int) -> str:
    """Remove hallucinated [n] markers where n > max_index or n < 1."""

    def _replace(match: re.Match[str]) -> str:
        num = int(match.group(1))
        return match.group(0) if 1 <= num <= max_index else ""

    return CITATION_PATTERN.sub(_replace, answer_text).strip()


def build_citation_payloads(chunks: list[RetrievedChunk]) -> list[dict[str, Any]]:
    """Convert retrieved chunks into Section 8 citation objects."""
    citations: list[dict[str, Any]] = []
    for idx, chunk in enumerate(chunks, start=1):
        citations.append(
            {
                "n": idx,
                "doc_id": chunk.metadata.get("document_id", ""),
                "filename": chunk.metadata.get("filename", "unknown"),
                "page": int(chunk.metadata.get("page", 1)),
                "snippet": chunk.text[:350],
                "score": chunk.score,
                "source_type": chunk.metadata.get("source_type", "file"),
            }
        )
    return citations
