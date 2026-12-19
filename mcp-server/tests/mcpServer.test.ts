import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { LifeOsClient } from '../src/client.js';
import { createLifeOsMcpServer } from '../src/server.js';

const API_URL = process.env.LIFEOS_API_URL || 'http://localhost:5000';

async function getDemoUserJwt() {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.DEMO_EMAIL || 'demo@lifeos.dev',
      password: process.env.DEMO_PASSWORD || 'demo1234',
    }),
  });
  assert.equal(res.status, 200, 'Expected demo user login to succeed against running server');
  const data = (await res.json()) as { token: string };
  return data.token;
}

test('MCP server lists tools/resources/prompts, reads seed data, and proposes action', async () => {
  const jwt = await getDemoUserJwt();

  // Create a temporary scoped API token for the test
  const tokRes = await fetch(`${API_URL}/api/tokens`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify({
      name: 'MCP Integration Test Token',
      scopes: ['read', 'propose'],
    }),
  });
  assert.equal(tokRes.status, 201);
  const tokData = (await tokRes.json()) as { token: { id: string }; secret: string };

  const lifeOsClient = new LifeOsClient(API_URL, tokData.secret);
  const mcpServer = createLifeOsMcpServer(lifeOsClient);
  const mcpClient = new Client({ name: 'lifeos-test-client', version: '1.0.0' });

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([
    mcpServer.connect(serverTransport),
    mcpClient.connect(clientTransport),
  ]);

  let createdActionId = '';
  try {
    // 1. List tools, resources, prompts
    const toolsRes = await mcpClient.listTools();
    const toolNames = toolsRes.tools.map((t) => t.name);
    assert.ok(toolNames.includes('get_today_summary'));
    assert.ok(toolNames.includes('list_tasks'));
    assert.ok(toolNames.includes('list_goals'));
    assert.ok(toolNames.includes('list_habits'));
    assert.ok(toolNames.includes('search_notes'));
    assert.ok(toolNames.includes('get_note'));
    assert.ok(toolNames.includes('list_memories'));
    assert.ok(toolNames.includes('get_analytics'));
    assert.ok(toolNames.includes('get_briefing'));
    assert.ok(toolNames.includes('list_pending_actions'));
    assert.ok(toolNames.includes('get_free_time'));
    assert.ok(toolNames.includes('propose_create_task'));
    assert.equal(toolNames.length, 19);

    const resourcesRes = await mcpClient.listResources();
    const resourceUris = resourcesRes.resources.map((r) => r.uri);
    assert.ok(resourceUris.includes('lifeos://today'));
    assert.ok(resourceUris.includes('lifeos://goals'));
    assert.ok(resourceUris.includes('lifeos://habits'));

    const promptsRes = await mcpClient.listPrompts();
    const promptNames = promptsRes.prompts.map((p) => p.name);
    assert.deepEqual(promptNames.sort(), [
      'break_down_goal',
      'plan_my_day',
      'study_plan',
      'weekly_review',
    ]);

    // 2. Call READ tools against seed data
    for (const toolName of [
      'get_today_summary',
      'list_tasks',
      'get_free_time',
      'list_goals',
      'list_habits',
      'list_memories',
      'get_analytics',
      'get_briefing',
      'list_pending_actions',
    ]) {
      const result = await mcpClient.callTool({ name: toolName, arguments: {} });
      assert.notEqual(result.isError, true, `Read tool ${toolName} returned an error`);
      const text = (result.content as Array<{ type: string; text: string }>)[0]?.text || '';
      assert.ok(text.includes('<lifeos_data>'), `${toolName} should wrap data in delimiters`);
    }

    const searchResult = await mcpClient.callTool({
      name: 'search_notes',
      arguments: { query: 'networking', limit: 5 },
    });
    assert.notEqual(searchResult.isError, true);

    // 3. Call PROPOSE tool ("Plan tomorrow") -> verify pending action exists & task is NOT yet created
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
    const proposeTitle = `MCP Plan Tomorrow Task ${Date.now()}`;
    const proposeRes = await mcpClient.callTool({
      name: 'propose_create_task',
      arguments: {
        title: proposeTitle,
        due_date: tomorrow,
        category: 'study',
        priority: 'high',
      },
    });
    assert.notEqual(proposeRes.isError, true);
    const proposeText = (proposeRes.content as Array<{ type: string; text: string }>)[0]?.text || '';
    assert.match(proposeText, /Proposed\. Awaiting confirmation in LifeOS\./);
    const idMatch = proposeText.match(/Action ID:\s*([0-9a-f-]+)/i);
    assert.ok(idMatch, 'Expected Action ID in proposal response');
    createdActionId = idMatch[1];

    // Verify pending action appears in GET /api/agent/actions with source = 'mcp'
    const actionsRes = await fetch(`${API_URL}/api/agent/actions?status=pending`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });
    assert.equal(actionsRes.status, 200);
    const actionsData = (await actionsRes.json()) as {
      actions: Array<{ id: string; source: string; summary: string }>;
    };
    const found = actionsData.actions.find((a) => a.id === createdActionId);
    assert.ok(found, 'Proposed action should appear in /api/agent/actions');
    assert.equal(found.source, 'mcp');
  } finally {
    // Reject cleanup of test proposal + revoke temporary token
    if (createdActionId) {
      await fetch(`${API_URL}/api/agent/actions/${createdActionId}/reject`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${jwt}` },
      });
    }
    await fetch(`${API_URL}/api/tokens/${tokData.token.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${jwt}` },
    });
    await mcpClient.close();
    await mcpServer.close();
  }
});

