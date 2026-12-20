"""DOCX parser using python-docx, extracting both paragraphs and table rows."""

from __future__ import annotations

from io import BytesIO

import docx

from app.ingestion.parsers.pdf_parser import ParsedPage


def parse_docx(file_bytes: bytes) -> list[ParsedPage]:
    """Extract paragraphs and tables from a DOCX file."""
    document = docx.Document(BytesIO(file_bytes))
    parts: list[str] = []

    for paragraph in document.paragraphs:
        text = paragraph.text.strip()
        if text:
            parts.append(text)

    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                parts.append(" | ".join(cells))

    combined = "\n\n".join(parts).strip()
    return [ParsedPage(page=1, text=combined)] if combined else []
