"""PDF parser using PyMuPDF (fitz), preserving per-page text and page numbers."""

from __future__ import annotations

from dataclasses import dataclass

import fitz


@dataclass(frozen=True)
class ParsedPage:
    """Extracted text for a single logical page."""

    page: int
    text: str


def parse_pdf(file_bytes: bytes) -> list[ParsedPage]:
    """Extract text page-by-page from a PDF byte stream."""
    pages: list[ParsedPage] = []
    with fitz.open(stream=file_bytes, filetype="pdf") as pdf:
        for page_num, page in enumerate(pdf, start=1):
            text = page.get_text("text").strip()
            if text:
                pages.append(ParsedPage(page=page_num, text=text))
    return pages
