# LifeOS MCP Server

Model Context Protocol (MCP) server for LifeOS built with `@modelcontextprotocol/sdk` (TypeScript).

## Setup

```bash
cd mcp-server
npm install
npm run build
```

Set environment variables:
- `LIFEOS_API_URL` (default `http://localhost:5000`)
- `LIFEOS_API_TOKEN` (a `lifeos_...` token created in **LifeOS -> Settings -> API Tokens & MCP**)
- Optional HTTP transport: `MCP_TRANSPORT=http`, `MCP_HOST=127.0.0.1`, `MCP_PORT=3100` (requires `Authorization: Bearer lifeos_...` on each `/mcp` request)

## Run

```bash
# stdio transport (default, logs to stderr only)
LIFEOS_API_URL=http://localhost:5000 LIFEOS_API_TOKEN=lifeos_... npm start

# Streamable HTTP transport
MCP_TRANSPORT=http MCP_PORT=3100 LIFEOS_API_URL=http://localhost:5000 npm start
```

## Test

```bash
npm test
```

