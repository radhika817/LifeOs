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

test('applyActionInTransaction applies add_milestones and recomputes goal progress', async () => {
  const insertedMilestones = [];
  const client = {
    async query(sql, params) {
      if (sql.includes('FROM agent_actions') && sql.includes('FOR UPDATE')) {
        return {
          rows: [
            {
              id: 'act-ms',
              user_id: 'user-1',
              action_type: 'add_milestones',
              status: 'pending',
              payload: {
                goal_id: '11111111-1111-4111-8111-111111111111',
                milestones: [{ title: 'Step 1' }, { title: 'Step 2' }],
              },
            },
          ],
        };
      }
      if (sql.includes('SELECT id FROM goals')) {
        return { rows: [{ id: params[0] }] };
      }
      if (sql.includes('INSERT INTO milestones')) {
        insertedMilestones.push(params[2]);
        return { rows: [{ id: `ms-${insertedMilestones.length}`, title: params[2], completed: false }] };
      }
      if (sql.includes('FROM goals WHERE id')) {
        return { rows: [{ due_date: '2026-12-30', progress: 0 }] };
      }
      if (sql.includes('SELECT completed FROM milestones')) {
        return { rows: [{ completed: false }, { completed: false }] };
      }
      if (sql.includes('UPDATE agent_actions')) {
        return { rows: [{ id: params[0], status: 'applied', action_type: 'add_milestones' }] };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  const outcome = await applyActionInTransaction(client, 'user-1', 'act-ms');
  assert.equal(outcome.action.status, 'applied');
  assert.equal(outcome.result.milestones.length, 2);
  assert.deepEqual(insertedMilestones, ['Step 1', 'Step 2']);
});

test('applyActionInTransaction applies save_memory action', async () => {
  const client = {
    async query(sql, params) {
      if (sql.includes('FROM agent_actions') && sql.includes('FOR UPDATE')) {
        return {
          rows: [
            {
              id: 'act-mem',
              user_id: 'user-1',
              action_type: 'save_memory',
              status: 'pending',
              payload: { content: 'I study best at night', kind: 'preference' },
            },
          ],
        };
      }
      if (sql.includes('INSERT INTO memories')) {
        return { rows: [{ id: 'mem-1', content: params[1], kind: params[2] }] };
      }
      if (sql.includes('UPDATE agent_actions')) {
        return { rows: [{ id: params[0], status: 'applied', action_type: 'save_memory' }] };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  const outcome = await applyActionInTransaction(client, 'user-1', 'act-mem');
  assert.equal(outcome.action.status, 'applied');
  assert.equal(outcome.result.memory.content, 'I study best at night');
});

