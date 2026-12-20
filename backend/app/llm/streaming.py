"""SSE formatting helper matching the Section 8 /ask response contract."""

from __future__ import annotations

import json
from typing import Any


def format_sse_event(event: str, data: Any) -> str:
    """Serialize an event name and JSON payload into SSE wire format."""
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"
