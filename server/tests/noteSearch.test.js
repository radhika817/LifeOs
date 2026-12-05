import test from 'node:test';
import assert from 'node:assert/strict';
import { searchNotes } from '../src/services/noteService.js';

test('searchNotes uses semantic mode when embedding succeeds and rows exist', async () => {
  const fakeRows = [
    { id: 'n1', title: 'TCP Congestion Control', content: 'AIMD and BBR', similarity: 0.91 },
  ];

  const result = await searchNotes('user-1', 'networking', {
    embedFn: async () => [0.1, 0.2, 0.3],
    queryFn: async () => ({ rows: fakeRows }),
  });

  assert.equal(result.mode, 'semantic');
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].similarity, 0.91);
});

test('searchNotes falls back to keyword mode when embedding service is unavailable', async () => {
  const calls = [];
  const fakeFtsRows = [
    { id: 'n2', title: 'Half Marathon', content: 'Running plan', similarity: 0.6 },
  ];

  const result = await searchNotes('user-1', 'marathon', {
    embedFn: async () => null,
    queryFn: async (sql) => {
      calls.push(sql);
      return { rows: fakeFtsRows };
    },
  });

  assert.equal(result.mode, 'keyword');
  assert.equal(result.results[0].id, 'n2');
  assert.ok(calls[0].includes('search_tsv'));
});

