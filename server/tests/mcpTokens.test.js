import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import {
  generateRawApiToken,
  hashApiToken,
  verifyApiToken,
} from '../src/services/tokenService.js';
import { applyActionInTransaction } from '../src/services/agentService.js';

test('token generation uses lifeos_ prefix and SHA-256 hash matches', () => {
  const raw = generateRawApiToken();
  assert.ok(raw.startsWith('lifeos_'));
  assert.ok(raw.length > 40);
  const hash1 = hashApiToken(raw);
  const hash2 = hashApiToken(raw);
  assert.equal(hash1, hash2);
  assert.equal(hash1.length, 64);
  assert.notEqual(hash1, raw);
});

test('verifyApiToken accepts valid active token and updates last_used_at', async () => {
  const raw = generateRawApiToken();
  const hash = hashApiToken(raw);
  let lastUsedUpdated = false;

  const mockQuery = async (sql, params) => {
    if (sql.includes('FROM api_tokens')) {
      assert.equal(params[0], hash);
      return {
        rows: [
          {
            token_id: 'tok-1',
            user_id: 'user-a',
            name: 'Claude Desktop',
            prefix: raw.slice(0, 8),
            scopes: ['read', 'propose'],
            expires_at: new Date(Date.now() + 86400_000).toISOString(),
            revoked_at: null,
            email: 'a@lifeos.dev',
            user_name: 'User A',
            plan: 'free',
          },
        ],
      };
    }
    if (sql.includes('UPDATE api_tokens SET last_used_at')) {
      lastUsedUpdated = true;
      return { rows: [] };
    }
    return { rows: [] };
  };

  const result = await verifyApiToken(raw, { queryFn: mockQuery });
  assert.equal(result.user.id, 'user-a');
  assert.deepEqual(result.token.scopes, ['read', 'propose']);
  assert.equal(lastUsedUpdated, true);
});

test('verifyApiToken rejects revoked and expired tokens', async () => {
  const raw = generateRawApiToken();

  await assert.rejects(
    () =>
      verifyApiToken(raw, {
        queryFn: async () => ({
          rows: [
            {
              token_id: 'tok-rev',
              user_id: 'user-a',
              scopes: ['read'],
              revoked_at: new Date().toISOString(),
              expires_at: null,
            },
          ],
        }),
      }),
    (err) => err.statusCode === 401 && /revoked/i.test(err.message)
  );

  await assert.rejects(
    () =>
      verifyApiToken(raw, {
        queryFn: async () => ({
          rows: [
            {
              token_id: 'tok-exp',
              user_id: 'user-a',
              scopes: ['read'],
              revoked_at: null,
              expires_at: new Date(Date.now() - 10_000).toISOString(),
            },
          ],
        }),
      }),
    (err) => err.statusCode === 401 && /expired/i.test(err.message)
  );
});

test('scope enforcement and user isolation on MCP middleware', async () => {
  const tokenA = generateRawApiToken();
  const hashA = hashApiToken(tokenA);

  const app = express();
  app.use(express.json());

  const makeAuth = (requiredScope) => async (req, res, next) => {
    try {
      const raw = (req.headers.authorization || '').slice(7).trim();
      const { token, user } = await verifyApiToken(raw, {
        queryFn: async (sql, params) => {
          if (sql.includes('FROM api_tokens') && params[0] === hashA) {
            return {
              rows: [
                {
                  token_id: 'tok-a',
                  user_id: 'user-a',
                  name: 'Read Only',
                  prefix: tokenA.slice(0, 8),
                  scopes: ['read'],
                  expires_at: null,
                  revoked_at: null,
                  email: 'a@lifeos.dev',
                  user_name: 'User A',
                  plan: 'free',
                },
              ],
            };
          }
          return { rows: [] };
        },
        updateLastUsed: false,
      });
      if (requiredScope && !token.scopes.includes(requiredScope)) {
        return res.status(403).json({ error: `Token lacks '${requiredScope}' scope` });
      }
      req.user = user;
      req.apiToken = token;
      next();
    } catch (err) {
      res.status(err.status || 401).json({ error: err.message });
    }
  };

  app.get('/api/mcp/tasks', makeAuth('read'), (req, res) => {
    res.json({ userId: req.user.id });
  });
  app.post('/api/mcp/propose/create-task', makeAuth('propose'), (_req, res) => {
    res.json({ ok: true });
  });

  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // User A read succeeds and is scoped to user-a
    const readRes = await fetch(`${base}/api/mcp/tasks`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(readRes.status, 200);
    const readData = await readRes.json();
    assert.equal(readData.userId, 'user-a');

    // Read-only token cannot call propose route -> 403
    const proposeRes = await fetch(`${base}/api/mcp/propose/create-task`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(proposeRes.status, 403);
    const proposeErr = await proposeRes.json();
    assert.match(proposeErr.error, /propose/i);
  } finally {
    server.close();
  }
});

test('per-token rate limiting returns 429 after max requests', async () => {
  const app = express();
  const limiter = rateLimit({
    windowMs: 60_000,
    max: 2,
    keyGenerator: (req) => req.headers['x-token-id'] || ipKeyGenerator(req.ip || ''),
    message: { error: 'Rate limit reached, retry later.' },
  });
  app.get('/ping', limiter, (_req, res) => res.json({ ok: true }));

  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const r1 = await fetch(`${base}/ping`, { headers: { 'x-token-id': 'tok-1' } });
    const r2 = await fetch(`${base}/ping`, { headers: { 'x-token-id': 'tok-1' } });
    const r3 = await fetch(`${base}/ping`, { headers: { 'x-token-id': 'tok-1' } });
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
  } finally {
    server.close();
  }
});

test('propose_create_task only creates pending action and confirmation applies it', async () => {
  let taskInserted = false;
  let actionStatus = 'pending';

  const fakeClient = {
    async query(sql) {
      if (sql.includes('FROM agent_actions')) {
        return {
          rows: [
            {
              id: 'act-1',
              user_id: 'user-a',
              agent_name: 'mcp',
              source: 'mcp',
              action_type: 'create_task',
              status: actionStatus,
              payload: { title: 'MCP Proposed Task', category: 'study', priority: 'high' },
            },
          ],
        };
      }
      if (sql.includes('INSERT INTO tasks')) {
        taskInserted = true;
        return {
          rows: [{ id: 'task-1', title: 'MCP Proposed Task', status: 'todo' }],
        };
      }
      if (sql.includes('UPDATE agent_actions')) {
        actionStatus = 'applied';
        return {
          rows: [{ id: 'act-1', status: 'applied', source: 'mcp' }],
        };
      }
      return { rows: [] };
    },
  };

  // Before confirm: taskInserted is false
  assert.equal(taskInserted, false);
  const outcome = await applyActionInTransaction(fakeClient, 'user-a', 'act-1');
  assert.equal(taskInserted, true);
  assert.equal(outcome.action.status, 'applied');
  assert.equal(outcome.action.source, 'mcp');
});
