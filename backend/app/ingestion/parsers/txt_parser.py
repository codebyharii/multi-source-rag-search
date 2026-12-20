"""Plain-text parser with UTF-8 and fallback encoding support."""

from __future__ import annotations

from app.ingestion.parsers.pdf_parser import ParsedPage


def parse_txt(file_bytes: bytes) -> list[ParsedPage]:
    """Decode plain-text bytes with UTF-8 primary and Latin-1 fallback."""
    try:
        text = file_bytes.decode("utf-8").strip()
    except UnicodeDecodeError:
        text = file_bytes.decode("latin-1", errors="ignore").strip()
    return [ParsedPage(page=1, text=text)] if text else []
