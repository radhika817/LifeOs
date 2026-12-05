import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import { generateEmbedding, toPgVector } from './embeddingService.js';

function embedMemoryInBackground(userId, memoryId, content) {
  if (!content) return;
  generateEmbedding(content)
    .then(async (vec) => {
      if (!vec) return;
      await query(
        'UPDATE memories SET embedding = $1::vector, updated_at = NOW() WHERE id = $2 AND user_id = $3',
        [toPgVector(vec), memoryId, userId]
      );
    })
    .catch((err) => {
      console.error('Background memory embedding error:', err.message);
    });
}

export async function listMemories(userId) {
  const { rows } = await query(
    `SELECT id, user_id, content, kind, source_note_id,
            (embedding IS NOT NULL) AS has_embedding,
            created_at, updated_at
     FROM memories
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

export async function createMemory(userId, data) {
  const {
    rows: [memory],
  } = await query(
    `INSERT INTO memories (user_id, content, kind, source_note_id)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, content, kind, source_note_id,
               (embedding IS NOT NULL) AS has_embedding,
               created_at, updated_at`,
    [userId, data.content, data.kind ?? 'fact', data.source_note_id ?? null]
  );

  embedMemoryInBackground(userId, memory.id, memory.content);
  return memory;
}

export async function deleteMemory(userId, memoryId) {
  const { rowCount } = await query(
    'DELETE FROM memories WHERE id = $1 AND user_id = $2',
    [memoryId, userId]
  );
  if (rowCount === 0) {
    throw new AppError('Memory not found', 404);
  }
}

