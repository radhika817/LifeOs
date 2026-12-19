# LifeOS MCP Server

Model Context Protocol (MCP) server for **LifeOS** (`lifeos-mcp`). Exposes read tools, proposal-only write tools, resources, and prompts over `stdio` or Streamable HTTP.

## Install & Build

From the repository root:

```bash
npm install --prefix mcp-server
npm run build --prefix mcp-server
```

Verify your setup at any time with:

```bash
LIFEOS_API_TOKEN="lifeos_..." npm run mcp:doctor
```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `LIFEOS_API_URL` | `http://localhost:5000` | Base URL of the running LifeOS backend API |
| `LIFEOS_API_TOKEN` | _(required for stdio)_ | Scoped API token (`lifeos_...`) created in **Settings → API Tokens & MCP** |
| `MCP_TRANSPORT` | `stdio` | Transport mode: `stdio` or `http` |
| `MCP_HOST` | `127.0.0.1` | Bind host for HTTP transport. Must be `127.0.0.1` unless `MCP_ALLOW_REMOTE_BIND=true` |
| `MCP_PORT` | `3100` | Port for HTTP transport (`0` binds an ephemeral localhost port) |
| `MCP_ALLOW_REMOTE_BIND` | `false` | Set to `true` only if you intentionally expose HTTP transport beyond `127.0.0.1` (logs a warning) |
| `MCP_READ_ONLY` | `false` | Set to `true` to hide all `propose_*` tools from `tools/list` |

## Client Configuration

### Claude Code CLI

```bash
claude mcp add lifeos \
  -e LIFEOS_API_URL=http://localhost:5000 \
  -e LIFEOS_API_TOKEN=lifeos_paste_your_token_here \
  -- node /absolute/path/to/lifeos/mcp-server/dist/src/index.js
```

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "lifeos": {
      "command": "node",
      "args": ["/absolute/path/to/lifeos/mcp-server/dist/src/index.js"],
      "env": {
        "LIFEOS_API_URL": "http://localhost:5000",
        "LIFEOS_API_TOKEN": "lifeos_paste_your_token_here"
      }
    }
  }
}
```

### Generic MCP JSON Config (Stdio)

```json
{
  "mcpServers": {
    "lifeos": {
      "command": "node",
      "args": ["/absolute/path/to/lifeos/mcp-server/dist/src/index.js"],
      "env": {
        "LIFEOS_API_URL": "http://localhost:5000",
        "LIFEOS_API_TOKEN": "lifeos_paste_your_token_here",
        "MCP_READ_ONLY": "false"
      }
    }
  }
}
```

### MCP Inspector

```bash
LIFEOS_API_TOKEN="lifeos_..." npm run mcp:inspector
```

## Security Model

1. **Proposal-only writes**: No MCP tool mutates user data directly. Every `propose_*` tool creates a pending `agent_actions` entry (`source = 'mcp'`) that the user must explicitly confirm or reject in LifeOS. There are no delete or bulk-delete tools.
2. **Scoped, revocable tokens**: Tokens use a `lifeos_` prefix, are stored as SHA-256 hashes, support `read` and `propose` scopes, optional expiry, and instant revocation.
3. **Master kill switch**: Turning off **MCP enabled** in **Settings → API Tokens & MCP** immediately rejects all tokens with HTTP `403`.
4. **Rate limits & caps**:
   - Reads: 60 requests/minute per token.
   - Proposals: 20 requests/hour per token, and a cap of 50 pending MCP proposals per user.
   - Response sizes: lists capped at <= 50 items, note content capped at 4000 chars (`truncated: true`), total tool output capped at 20 KB.
5. **Prompt-injection defense**: Untrusted user data (notes, tasks, goals, habits, memories) is wrapped in `<lifeos_data>...</lifeos_data>` delimiters with any embedded delimiter tags escaped (`&lt;/lifeos_data&gt;`).
6. **Audit logging**: Every `/api/mcp/*` request is logged in `mcp_audit_log` with redacted input summaries (never storing raw note content, task notes, or tokens).
7. **Localhost-only HTTP binding**: `MCP_TRANSPORT=http` refuses to bind to any host other than `127.0.0.1` unless `MCP_ALLOW_REMOTE_BIND=true` is explicitly set.

## Troubleshooting

| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| `401 Bearer lifeos_ API token required` | Missing or malformed token | Set `LIFEOS_API_TOKEN` (stdio) or `Authorization: Bearer lifeos_...` header (HTTP) |
| `401 API token has been revoked` / `expired` | Token was revoked or expired | Create a new token in **Settings → API Tokens & MCP** |
| `403 Token lacks 'propose' scope` | Read-only token called a `propose_*` tool | Create a token with `propose` scope or run with `MCP_READ_ONLY=true` |
| `403 MCP access is disabled in LifeOS Settings.` | Master switch is off | Enable **MCP enabled** in **Settings → API Tokens & MCP** |
| `429 Hourly proposal limit (20/hour) reached` | >20 proposals in 1 hour | Wait for the hourly window or batch tasks with `propose_reschedule_tasks` |
| `429 Pending MCP proposal limit (50) reached` | 50 unconfirmed MCP proposals | Confirm or reject pending actions in LifeOS |
| `503 Cannot reach LifeOS API server` | Backend server not running or wrong URL | Start LifeOS server (`npm run dev:server`) and verify `LIFEOS_API_URL` |
| `Refusing to bind MCP HTTP server to ...` | `MCP_HOST` is not `127.0.0.1` | Keep `MCP_HOST=127.0.0.1` or set `MCP_ALLOW_REMOTE_BIND=true` intentionally |
