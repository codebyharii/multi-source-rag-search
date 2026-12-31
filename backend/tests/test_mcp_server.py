"""The MCP server's protocol handling, without a running API."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Any
from unittest.mock import patch

PATH = Path(__file__).resolve().parents[2] / "mcp-server" / "recall_mcp.py"
spec = importlib.util.spec_from_file_location("recall_mcp", PATH)
assert spec and spec.loader
mcp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mcp)


def rpc(method: str, params: dict[str, Any] | None = None) -> Any:
    return mcp.handle({"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}})


def test_handshake_and_tool_list() -> None:
    assert rpc("initialize")["result"]["capabilities"] == {"tools": {}}
    assert [t["name"] for t in rpc("tools/list")["result"]["tools"]] == [
        "search_sources",
        "list_documents",
    ]
    assert mcp.handle({"jsonrpc": "2.0", "method": "notifications/initialized"}) is None
    assert rpc("nope")["error"]["code"] == -32601


def test_search_tool_formats_passages_and_reports_errors() -> None:
    hit = {"filename": "a.pdf", "page": 2, "text": "Refunds take 30 days."}
    with patch.object(mcp, "_api", return_value={"results": [hit]}):
        result = rpc("tools/call", {"name": "search_sources", "arguments": {"query": "refund"}})
    assert result["result"]["content"][0]["text"] == "[1] a.pdf (page 2)\nRefunds take 30 days."
    assert rpc("tools/call", {"name": "delete_everything"})["result"]["isError"] is True
