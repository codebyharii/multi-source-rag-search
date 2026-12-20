"""Unified document parser router for PDF, DOCX, TXT, CSV, and XLSX."""

from __future__ import annotations

from pathlib import Path

from app.ingestion.parsers.docx_parser import parse_docx
from app.ingestion.parsers.pdf_parser import ParsedPage, parse_pdf
from app.ingestion.parsers.tabular_parser import parse_csv, parse_xlsx
from app.ingestion.parsers.txt_parser import parse_txt

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".csv", ".xlsx"}


def parse_document(file_bytes: bytes, filename: str) -> list[ParsedPage]:
    """Dispatch parsing based on file extension."""
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        return parse_pdf(file_bytes)
    if ext == ".docx":
        return parse_docx(file_bytes)
    if ext == ".txt":
        return parse_txt(file_bytes)
    if ext == ".csv":
        return parse_csv(file_bytes)
    if ext == ".xlsx":
        return parse_xlsx(file_bytes)
    raise ValueError(f"Unsupported file type '{ext}'. Allowed: .pdf, .docx, .txt, .csv, .xlsx")


__all__ = ["ALLOWED_EXTENSIONS", "ParsedPage", "parse_document"]
