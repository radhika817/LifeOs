import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGoalProgressAndStatus } from '../src/services/goalStatus.js';

const NOW = new Date('2026-12-06T00:00:00Z');

test('marks goal completed when all milestones are done', () => {
  const result = computeGoalProgressAndStatus({
    dueDate: '2026-12-08',
    milestones: [{ completed: true }, { completed: true }, { completed: true }],
    now: NOW,
  });

  assert.deepEqual(result, { progress: 100, status: 'completed' });
});

test('marks goal at_risk when due in under 7 days and progress is under 50%', () => {
  const result = computeGoalProgressAndStatus({
    dueDate: '2026-12-10', // 4 days from NOW
    milestones: [{ completed: true }, { completed: false }, { completed: false }], // 33%
    now: NOW,
  });

  assert.deepEqual(result, { progress: 33, status: 'at_risk' });
});

test('keeps goal active when due in under 7 days but progress is 50% or higher', () => {
  const result = computeGoalProgressAndStatus({
    dueDate: '2026-12-10',
    milestones: [{ completed: true }, { completed: false }], // 50%
    now: NOW,
  });

  assert.deepEqual(result, { progress: 50, status: 'active' });
});

test('keeps goal active when due in 7 or more days even if progress is under 50%', () => {
  const result = computeGoalProgressAndStatus({
    dueDate: '2026-12-20', // 14 days from NOW
    milestones: [{ completed: false }, { completed: false }],
    now: NOW,
  });

  assert.deepEqual(result, { progress: 0, status: 'active' });
});

test('computes at_risk from currentProgress when there are no milestones', () => {
  const result = computeGoalProgressAndStatus({
    dueDate: '2026-12-09',
    milestones: [],
    currentProgress: 25,
    now: NOW,
  });

  assert.deepEqual(result, { progress: 25, status: 'at_risk' });
});

