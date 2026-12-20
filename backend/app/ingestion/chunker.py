"""Recursive text chunker with configurable chunk size and overlap."""

from __future__ import annotations

from dataclasses import dataclass

from app.ingestion.parsers import ParsedPage

DEFAULT_SEPARATORS = ("\n\n", "\n", ". ", " ", "")


@dataclass(frozen=True)
class TextChunk:
    """A single chunk ready for embedding and persistence."""

    chunk_index: int
    page: int
    text: str
    token_count: int


def estimate_tokens(text: str) -> int:
    """Fast approximate token count (~4 chars per token for English prose)."""
    return max(1, len(text) // 4)


def _split_recursive(
    text: str,
    chunk_size: int,
    separators: tuple[str, ...],
) -> list[str]:
    """Split text recursively along natural boundaries until pieces fit chunk_size."""
    cleaned = text.strip()
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    sep = separators[0]
    remaining_seps = separators[1:]

    if sep == "":
        return [
            cleaned[i : i + chunk_size].strip()
            for i in range(0, len(cleaned), chunk_size)
            if cleaned[i : i + chunk_size].strip()
        ]

    parts = cleaned.split(sep)
    if len(parts) == 1 and remaining_seps:
        return _split_recursive(cleaned, chunk_size, remaining_seps)

    merged: list[str] = []
    current = ""
    for part in parts:
        candidate = f"{current}{sep}{part}" if current else part
        if len(candidate) <= chunk_size:
            current = candidate
        else:
            if current:
                merged.append(current.strip())
            if len(part) > chunk_size and remaining_seps:
                merged.extend(_split_recursive(part, chunk_size, remaining_seps))
                current = ""
            else:
                current = part

    if current.strip():
        merged.append(current.strip())

    return merged


def chunk_pages(
    pages: list[ParsedPage],
    chunk_size: int = 2000,
    overlap: int = 250,
) -> list[TextChunk]:
    """
    Split parsed pages into overlapping TextChunk objects while preserving page numbers.
    """
    chunks: list[TextChunk] = []
    chunk_index = 0

    for page_item in pages:
        pieces = _split_recursive(page_item.text, chunk_size, DEFAULT_SEPARATORS)
        prev_tail = ""

        for piece in pieces:
            if overlap > 0 and prev_tail:
                combined = f"{prev_tail}\n{piece}".strip()
            else:
                combined = piece

            chunks.append(
                TextChunk(
                    chunk_index=chunk_index,
                    page=page_item.page,
                    text=combined,
                    token_count=estimate_tokens(combined),
                )
            )
            chunk_index += 1
            prev_tail = piece[-overlap:] if overlap > 0 else ""

    return chunks
