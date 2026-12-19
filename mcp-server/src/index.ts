#!/usr/bin/env node
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { LifeOsApiError, LifeOsClient } from './client.js';
import { loadConfig, type McpConfig } from './config.js';
import { createLifeOsMcpServer } from './server.js';

export function assertSafeHttpBind(config: Pick<McpConfig, 'host' | 'allowRemoteBind'>): void {
  if (config.host !== '127.0.0.1') {
    if (!config.allowRemoteBind) {
      throw new Error(
        `Refusing to bind MCP HTTP server to "${config.host}". Only 127.0.0.1 is allowed by default. Set MCP_ALLOW_REMOTE_BIND=true to override.`
      );
    }
    console.warn(
      `[lifeos-mcp] WARNING: MCP_ALLOW_REMOTE_BIND=true is set. Binding HTTP server to non-localhost address "${config.host}" exposes your LifeOS MCP endpoint on the network!`
    );
  }
}

export async function runStdio(config: McpConfig = loadConfig()): Promise<void> {
  const client = new LifeOsClient(config.apiUrl, config.apiToken);
  const server = createLifeOsMcpServer(client, { readOnly: config.readOnly });
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[lifeos-mcp] Connected via stdio${config.readOnly ? ' (read-only mode)' : ''}`);
}

export async function startHttpServer(config: McpConfig = loadConfig()): Promise<{
  httpServer: http.Server;
  port: number;
  url: string;
}> {
  assertSafeHttpBind(config);
  const client = new LifeOsClient(config.apiUrl, config.apiToken);

  const httpServer = http.createServer(async (req, res) => {
    const auth = req.headers.authorization || '';
    const bearer = auth.startsWith('Bearer ') ? auth.slice('Bearer '.length).trim() : '';
    if (!bearer || !bearer.startsWith('lifeos_')) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Bearer lifeos_ API token required' }));
      return;
    }

    if (!req.url?.startsWith('/mcp')) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }

    // Verify token against LifeOS API before handling MCP protocol messages
    try {
      await client.request('GET', '/api/mcp/whoami', { token: bearer });
    } catch (err) {
      const status = err instanceof LifeOsApiError ? err.status : 401;
      const message = err instanceof Error ? err.message : 'Unauthorized';
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: message }));
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    let body: unknown = undefined;
    if (chunks.length > 0) {
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON body' }));
        return;
      }
    }

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    const server = createLifeOsMcpServer(client, {
      tokenOverride: bearer,
      readOnly: config.readOnly,
    });
    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(config.port, config.host, () => {
      httpServer.removeListener('error', reject);
      resolve();
    });
  });

  const addr = httpServer.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : config.port;
  const url = `http://${config.host}:${actualPort}/mcp`;
  console.error(
    `[lifeos-mcp] Streamable HTTP listening on ${url}${config.readOnly ? ' (read-only mode)' : ''}`
  );
  return { httpServer, port: actualPort, url };
}

const isEntrypoint =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const config = loadConfig();
  if (config.transport === 'http') {
    startHttpServer(config).catch((err) => {
      console.error('[lifeos-mcp] Fatal HTTP startup error:', err instanceof Error ? err.message : err);
      process.exit(1);
    });
  } else {
    runStdio(config).catch((err) => {
      console.error('[lifeos-mcp] Fatal stdio startup error:', err instanceof Error ? err.message : err);
      process.exit(1);
    });
  }
}
