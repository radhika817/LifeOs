#!/usr/bin/env node
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { LifeOsApiError, LifeOsClient } from './client.js';
import { loadConfig } from './config.js';
import { createLifeOsMcpServer } from './server.js';

interface WhoAmIResponse {
  user: { id: string; email: string; name: string; timezone: string };
  token: { id: string; name: string; prefix: string; scopes: string[] };
  mcp_enabled: boolean;
}

async function runDoctor() {
  const config = loadConfig();
  let passed = true;

  const pass = (label: string, detail: string) => {
    console.log(`[PASS] ${label}: ${detail}`);
  };
  const fail = (label: string, detail: string) => {
    passed = false;
    console.log(`[FAIL] ${label}: ${detail}`);
  };

  console.log(`LifeOS MCP Doctor (API: ${config.apiUrl})`);

  // 1. API reachable
  try {
    const res = await fetch(`${config.apiUrl}/api/health`, {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      pass('API reachable', `${config.apiUrl}/api/health returned ${res.status}`);
    } else {
      fail('API reachable', `${config.apiUrl}/api/health returned ${res.status}`);
    }
  } catch (err) {
    fail('API reachable', err instanceof Error ? err.message : 'Connection failed');
  }

  // 2. Token present & valid + scopes
  const client = new LifeOsClient(config.apiUrl, config.apiToken);
  if (!config.apiToken) {
    fail('Token valid', 'LIFEOS_API_TOKEN is not set');
  } else {
    try {
      const whoami = await client.request<WhoAmIResponse>('GET', '/api/mcp/whoami');
      pass(
        'Token valid',
        `prefix=${whoami.token.prefix}... user=${whoami.user.email} timezone=${whoami.user.timezone}`
      );
      pass('Token scopes', whoami.token.scopes.join(', ') || '(none)');
    } catch (err) {
      const msg = err instanceof LifeOsApiError ? `${err.message} (HTTP ${err.status})` : String(err);
      fail('Token valid', msg);
    }
  }

  // 3. Tool count
  try {
    const mcpServer = createLifeOsMcpServer(client, { readOnly: config.readOnly });
    const mcpClient = new Client({ name: 'lifeos-mcp-doctor', version: '1.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([mcpServer.connect(serverTransport), mcpClient.connect(clientTransport)]);
    const toolsRes = await mcpClient.listTools();
    await mcpClient.close();
    await mcpServer.close();
    pass(
      'MCP tools',
      `${toolsRes.tools.length} tools registered${config.readOnly ? ' (read-only mode)' : ''}`
    );
  } catch (err) {
    fail('MCP tools', err instanceof Error ? err.message : 'Failed to list tools');
  }

  if (!passed) {
    process.exit(1);
  }
}

runDoctor().catch((err) => {
  console.error('[FAIL] Unexpected doctor error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
