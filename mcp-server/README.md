# Recall MCP server

Ask your indexed files and email from Claude Desktop or another app that supports the
Model Context Protocol. It offers two read-only tools: `search_sources` and `list_documents`.

No installation is needed: it is one Python file using the standard library.

## Claude Desktop

Open Settings, Developer, Edit Config, and add:

```json
{
  "mcpServers": {
    "recall": {
      "command": "python3",
      "args": ["/absolute/path/to/multi-source-rag-search/mcp-server/recall_mcp.py"],
      "env": {
        "RECALL_API_URL": "http://localhost:8000",
        "RECALL_EMAIL": "you@example.com",
        "RECALL_PASSWORD": "your Recall password"
      }
    }
  }
}
```

Restart Claude Desktop, then ask: "Search my Recall sources for the refund policy."
For a hosted copy, set `RECALL_API_URL` to the address of your API.

## Know before you use it

- The password is stored as plain text in that config file. Use an account and a password
  you use nowhere else.
- Passages returned by the search are sent to the app's model provider.
- Google-only accounts need a password first: use "Forgot password".
