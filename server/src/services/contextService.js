import { query } from '../db/pool.js';
import { generateEmbedding, toPgVector } from './embeddingService.js';
import { searchNotes } from './noteService.js';

/**
 * Retrieve top 6 context snippets across the user's notes and memories.
 * Uses pgvector semantic similarity when available, falling back to keyword search.
 * @param {string} userId
 * @param {string} searchQuery
 */
export async function retrieveCombinedContext(userId, searchQuery) {
  const q = (searchQuery || '').trim();
  if (!q) return { mode: 'keyword', results: [] };

  const noteSearch = await searchNotes(userId, q);
  const vec = await generateEmbedding(q);

  let memoryRows = [];
  if (vec) {
    const { rows } = await query(
      `SELECT id, content, kind,
              GREATEST(0, ROUND((1 - (embedding <=> $2::vector))::numeric, 4))::float AS score
       FROM memories
       WHERE user_id = $1 AND embedding IS NOT NULL
       ORDER BY embedding <=> $2::vector ASC
       LIMIT 4`,
      [userId, toPgVector(vec)]
    );
    memoryRows = rows;
  }

  if (memoryRows.length === 0) {
    const { rows } = await query(
      `SELECT id, content, kind, 0.5::float AS score
       FROM memories
       WHERE user_id = $1 AND content ILIKE $2
       ORDER BY created_at DESC
       LIMIT 4`,
      [userId, `%${q}%`]
    );
    memoryRows = rows;
  }

  const combined = [
    ...noteSearch.results.map((n) => ({
      source_type: 'note',
      id: n.id,
      title: n.title,
      snippet: (n.content || '').slice(0, 350),
      source_url: n.source_url ?? null,
      score: typeof n.similarity === 'number' ? n.similarity : 0.5,
    })),
    ...memoryRows.map((m) => ({
      source_type: 'memory',
      id: m.id,
      title: `Memory (${m.kind})`,
      snippet: m.content.slice(0, 350),
      source_url: null,
      score: typeof m.score === 'number' ? m.score : 0.5,
    })),
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return {
    mode: noteSearch.mode,
    results: combined,
  };
}

