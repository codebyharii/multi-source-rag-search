"""RFC822 email parser: extracts headers, converts HTML to text, strips quotes/signatures."""

from __future__ import annotations

import re
from dataclasses import dataclass
from email import policy
from email.parser import BytesParser
from html.parser import HTMLParser


class _HTMLTextExtractor(HTMLParser):
    """Minimal stdlib HTML-to-text converter."""

    def __init__(self) -> None:
        super().__init__()
        self._parts: list[str] = []
        self._skip = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() in {"script", "style"}:
            self._skip = True
        elif tag.lower() in {"br", "p", "div", "li", "tr"}:
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() in {"script", "style"}:
            self._skip = False

    def handle_data(self, data: str) -> None:
        if not self._skip:
            self._parts.append(data)

    def get_text(self) -> str:
        return "".join(self._parts)


@dataclass(frozen=True)
class ParsedEmail:
    """Normalized email message ready for chunking and indexing."""

    message_id: str
    subject: str
    sender: str
    recipient: str
    date: str
    body: str


def _html_to_text(html_content: str) -> str:
    extractor = _HTMLTextExtractor()
    extractor.feed(html_content)
    return extractor.get_text()


def strip_quoted_and_signature(text: str) -> str:
    """Remove quoted reply lines ('> ...'), 'On ... wrote:' blocks, and '-- ' signatures."""
    lines: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if stripped == "--":
            break
        if stripped.startswith(">"):
            continue
        if re.match(r"^On .+ wrote:$", stripped):
            break
        lines.append(line)
    cleaned = "\n".join(lines)
    return re.sub(r"\n{3,}", "\n\n", cleaned).strip()


def parse_raw_email(raw_bytes: bytes) -> ParsedEmail:
    """Parse raw RFC822 bytes into a clean ParsedEmail."""
    msg = BytesParser(policy=policy.default).parsebytes(raw_bytes)

    subject = str(msg.get("Subject", "(No Subject)")).strip()
    sender = str(msg.get("From", "")).strip()
    recipient = str(msg.get("To", "")).strip()
    date_str = str(msg.get("Date", "")).strip()
    message_id = str(msg.get("Message-ID", "")).strip()

    plain_parts: list[str] = []
    html_parts: list[str] = []

    if msg.is_multipart():
        for part in msg.walk():
            disposition = str(part.get_content_disposition() or "")
            if disposition == "attachment":
                continue
            ctype = part.get_content_type()
            try:
                content = part.get_content()
            except Exception:
                continue
            if not isinstance(content, str):
                continue
            if ctype == "text/plain":
                plain_parts.append(content)
            elif ctype == "text/html":
                html_parts.append(content)
    else:
        ctype = msg.get_content_type()
        content = msg.get_content()
        if isinstance(content, str):
            if ctype == "text/html":
                html_parts.append(content)
            else:
                plain_parts.append(content)

    raw_body = "\n".join(plain_parts) if plain_parts else _html_to_text("\n".join(html_parts))
    clean_body = strip_quoted_and_signature(raw_body)

    return ParsedEmail(
        message_id=message_id,
        subject=subject,
        sender=sender,
        recipient=recipient,
        date=date_str,
        body=clean_body,
    )
