#!/usr/bin/env node
import http from 'node:http';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { LifeOsClient } from './client.js';
import { loadConfig } from './config.js';
import { createLifeOsMcpServer } from './server.js';

async function runStdio() {
  const config = loadConfig();
  const client = new LifeOsClient(config.apiUrl, config.apiToken);
  const server = createLifeOsMcpServer(client);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[lifeos-mcp] Connected via stdio');
}

async function runHttp() {
  const config = loadConfig();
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
    const server = createLifeOsMcpServer(client, bearer);
    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  });

  httpServer.listen(config.port, config.host, () => {
    console.error(`[lifeos-mcp] Streamable HTTP listening on http://${config.host}:${config.port}/mcp`);
  });
}

const config = loadConfig();
if (config.transport === 'http') {
  runHttp().catch((err) => {
    console.error('[lifeos-mcp] Fatal HTTP startup error:', err);
    process.exit(1);
  });
} else {
  runStdio().catch((err) => {
    console.error('[lifeos-mcp] Fatal stdio startup error:', err);
    process.exit(1);
  });
}

