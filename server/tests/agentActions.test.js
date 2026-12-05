import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { applyActionInTransaction } from '../src/services/agentService.js';
import { mintInternalToken, verifyInternalJwt } from '../src/middleware/auth.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';

function makeMockClient(rowsToReturn, onInsert) {
  return {
    async query(sql, params) {
      if (sql.includes('FROM agent_actions') && sql.includes('FOR UPDATE')) {
        return { rows: rowsToReturn };
      }
      if (sql.includes('INSERT INTO tasks')) {
        if (onInsert) onInsert(params);
        return {
          rows: [
            {
              id: 'task-created-1',
              title: params[1],
              category: params[3],
              due_date: params[4],
              priority: params[7],
              status: 'todo',
            },
          ],
        };
      }
      if (sql.includes('UPDATE agent_actions')) {
        return {
          rows: [{ id: params[0], status: 'applied', action_type: 'create_task' }],
        };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

test('applyActionInTransaction applies a pending create_task action', async () => {
  const inserted = [];
  const client = makeMockClient(
    [
      {
        id: 'act-1',
        user_id: 'user-1',
        action_type: 'create_task',
        status: 'pending',
        payload: { title: 'Study CN', category: 'study', priority: 'high' },
      },
    ],
    (params) => inserted.push(params)
  );

  const outcome = await applyActionInTransaction(client, 'user-1', 'act-1');
  assert.equal(outcome.action.status, 'applied');
  assert.equal(outcome.result.task.title, 'Study CN');
  assert.equal(inserted.length, 1);
});

test('applyActionInTransaction refuses double-apply with 409', async () => {
  const client = makeMockClient([
    {
      id: 'act-1',
      user_id: 'user-1',
      action_type: 'create_task',
      status: 'applied',
      payload: { title: 'Study CN' },
    },
  ]);

  await assert.rejects(
    () => applyActionInTransaction(client, 'user-1', 'act-1'),
    (err) => err.statusCode === 409 && /already been applied/.test(err.message)
  );
});

test('applyActionInTransaction refuses another user action with 404', async () => {
  // Query filters WHERE id = $1 AND user_id = $2, so empty rows -> 404
  const client = makeMockClient([]);

  await assert.rejects(
    () => applyActionInTransaction(client, 'user-2', 'act-1'),
    (err) => err.statusCode === 404
  );
});

test('verifyInternalJwt accepts valid internal token and rejects expired or wrong-scope tokens', () => {
  const valid = mintInternalToken('user-1');
  const decoded = verifyInternalJwt(valid);
  assert.equal(decoded.sub, 'user-1');
  assert.equal(decoded.scope, 'agent:internal');

  const wrongScope = jwt.sign(
    { sub: 'user-1', scope: 'user:access' },
    process.env.INTERNAL_JWT_SECRET || `${process.env.JWT_SECRET}_internal`,
    { expiresIn: '5m' }
  );
  assert.throws(() => verifyInternalJwt(wrongScope));

  const expired = jwt.sign(
    { sub: 'user-1', scope: 'agent:internal' },
    process.env.INTERNAL_JWT_SECRET || `${process.env.JWT_SECRET}_internal`,
    { expiresIn: '-10s' }
  );
  assert.throws(() => verifyInternalJwt(expired));
});

