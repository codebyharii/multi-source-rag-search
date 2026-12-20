"""CSV and XLSX parsers that keep column headers attached to every row.

Plain "a | b | c" rows lose meaning once chunked, so each row is rendered as
"Header: value | Header: value". A question like "roll number of Hari Om Singh"
then matches a chunk that contains both the name and the labelled roll number.
"""

from __future__ import annotations

import csv
from io import BytesIO, StringIO

from app.ingestion.parsers.pdf_parser import ParsedPage

# Rows per logical "page" so citations point to a small, readable region.
ROWS_PER_PAGE = 40


def _decode(file_bytes: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-16", "latin-1"):
        try:
            return file_bytes.decode(encoding)
        except UnicodeDecodeError:
            continue
    return file_bytes.decode("utf-8", errors="ignore")


def _clean(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def _rows_to_pages(
    rows: list[list[str]],
    sheet_label: str | None,
    start_page: int,
) -> list[ParsedPage]:
    """Turn raw rows into header-labelled text pages."""
    rows = [r for r in rows if any(c for c in r)]
    if not rows:
        return []

    header = rows[0]
    has_header = all(c for c in header) and len(set(header)) == len(header)
    data = rows[1:] if has_header else rows
    if not has_header:
        header = [f"Column {i + 1}" for i in range(max(len(r) for r in rows))]

    prefix = f"[Sheet: {sheet_label}] " if sheet_label else ""
    lines: list[str] = []
    for row in data:
        cells = [
            f"{header[i] if i < len(header) else f'Column {i + 1}'}: {value}"
            for i, value in enumerate(row)
            if value
        ]
        if cells:
            lines.append(prefix + " | ".join(cells))

    pages: list[ParsedPage] = []
    for offset in range(0, len(lines), ROWS_PER_PAGE):
        block = lines[offset : offset + ROWS_PER_PAGE]
        pages.append(
            ParsedPage(page=start_page + offset // ROWS_PER_PAGE, text="\n".join(block))
        )
    return pages


def parse_csv(file_bytes: bytes) -> list[ParsedPage]:
    """Parse a CSV/TSV file into header-labelled row pages."""
    text = _decode(file_bytes)
    if not text.strip():
        return []
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    reader = csv.reader(StringIO(text), dialect)
    rows = [[_clean(c) for c in row] for row in reader]
    return _rows_to_pages(rows, sheet_label=None, start_page=1)


def parse_xlsx(file_bytes: bytes) -> list[ParsedPage]:
    """Parse every worksheet of an .xlsx workbook into header-labelled row pages."""
    from openpyxl import load_workbook

    workbook = load_workbook(BytesIO(file_bytes), read_only=True, data_only=True)
    pages: list[ParsedPage] = []
    try:
        for sheet in workbook.worksheets:
            rows = [[_clean(c) for c in row] for row in sheet.iter_rows(values_only=True)]
            label = sheet.title if len(workbook.worksheets) > 1 else None
            pages.extend(
                _rows_to_pages(rows, sheet_label=label, start_page=len(pages) + 1)
            )
    finally:
        workbook.close()
    return pages
