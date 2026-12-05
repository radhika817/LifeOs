import test from 'node:test';
import assert from 'node:assert/strict';
import {
  currentStreak,
  longestStreak,
  successRate,
  weeklyConsistency,
} from '../src/services/habitStats.js';

const TODAY = '2026-12-06';

test('currentStreak counts consecutive days ending today', () => {
  const logs = [
    { log_date: '2026-12-04', completed: true },
    { log_date: '2026-12-05', completed: true },
    { log_date: '2026-12-06', completed: true },
  ];
  assert.equal(currentStreak(logs, TODAY), 3);
});

test('currentStreak preserves yesterday streak when today is not logged yet', () => {
  const logs = [
    { log_date: '2026-12-03', completed: false },
    { log_date: '2026-12-04', completed: true },
    { log_date: '2026-12-05', completed: true },
  ];
  assert.equal(currentStreak(logs, TODAY), 2);
});

test('longestStreak finds the longest consecutive run', () => {
  const logs = [
    { log_date: '2026-11-20', completed: true },
    { log_date: '2026-11-21', completed: true },
    { log_date: '2026-11-22', completed: true },
    { log_date: '2026-11-23', completed: true },
    { log_date: '2026-11-24', completed: false },
    { log_date: '2026-11-25', completed: true },
    { log_date: '2026-11-26', completed: true },
  ];
  assert.equal(longestStreak(logs), 4);
});

test('successRate respects target_per_week over 14 days', () => {
  // target 4/week over 14 days => expected = 8. 6 completed => 75%
  const logs = [
    { log_date: '2026-12-01', completed: true },
    { log_date: '2026-12-02', completed: true },
    { log_date: '2026-12-03', completed: true },
    { log_date: '2026-12-04', completed: true },
    { log_date: '2026-12-05', completed: true },
    { log_date: '2026-12-06', completed: true },
  ];
  assert.equal(successRate(logs, 14, 4, TODAY), 75);
});

test('weeklyConsistency returns 7 days ending today with weekday labels', () => {
  const logs = [{ log_date: '2026-12-06', completed: true }];
  const week = weeklyConsistency(logs, TODAY);
  assert.equal(week.length, 7);
  assert.equal(week[6].log_date, '2026-12-06');
  assert.equal(week[6].weekday, 'Sun');
  assert.equal(week[6].completed, true);
  assert.equal(week[0].logged, false);
});

